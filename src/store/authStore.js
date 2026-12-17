import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { firebaseAuthService } from '../services/authService.js'

/**
 * @typedef {object} AuthState
 * @property {object | null} user Публичные сведения о пользователе Firebase, без токенов.
 * @property {boolean} authReady Завершено ли восстановление сессии Firebase.
 * @property {'google' | 'logout' | null} pendingAction Текущее действие авторизации.
 * @property {string | null} error Понятное пользователю описание ошибки.
 * @property {boolean} demoRegistered Завершена ли демонстрационная регистрация.
 * @property {() => (() => void)} initializeAuth Подписывается на сессию и возвращает отписку.
 * @property {() => Promise<boolean>} signInWithGoogle Запускает настоящий вход через Google.
 * @property {() => Promise<boolean>} logout Завершает настоящую или демонстрационную сессию.
 * @property {() => void} clearError Убирает сообщение о предыдущей ошибке.
 * @property {() => void} completeDemoRegistration Завершает деморегистрацию без передачи данных.
 */

const AUTH_STORAGE_KEY = 'basket-template-demo-auth'
const AUTH_STORAGE_VERSION = 1
const INITIAL_AUTH_STATE = Object.freeze({
  user: null,
  authReady: false,
  pendingAction: null,
  error: null,
  demoRegistered: false,
})

const ERROR_MESSAGES = {
  'auth/popup-closed-by-user': 'Вход через Google отменён. Чтобы войти, попробуйте ещё раз.',
  'auth/cancelled-popup-request': 'Вход через Google отменён. Попробуйте ещё раз.',
  'auth/popup-blocked': 'Браузер заблокировал окно Google. Разрешите всплывающие окна для этого сайта и повторите вход.',
  'auth/unauthorized-domain': 'Вход через Google недоступен на этом адресе сайта. Откройте основной сайт или обратитесь в поддержку.',
  'auth/operation-not-allowed': 'Вход через Google сейчас недоступен. Попробуйте позже или обратитесь в поддержку.',
  'auth/network-request-failed': 'Не удалось связаться с Firebase. Проверьте подключение к интернету и попробуйте ещё раз.',
  'auth/account-exists-with-different-credential': 'Эта почта уже связана с другим способом входа. Используйте первоначальный способ входа.',
  'auth/too-many-requests': 'Слишком много попыток. Подождите немного и повторите вход.',
  'auth/web-storage-unsupported': 'Браузер запрещает хранение сессии. Разрешите данные сайта и повторите вход.',
}

// В лог попадает только код SDK. Сам объект ошибки может содержать персональные данные.
function getErrorCode(error) {
  return typeof error?.code === 'string' && /^auth\/[a-z-]+$/.test(error.code)
    ? error.code
    : 'auth/unknown'
}

function getErrorMessage(error, fallback) {
  return ERROR_MESSAGES[getErrorCode(error)] ?? fallback
}

// Не переносим в Zustand объект User целиком: в нём есть методы и служебные данные SDK.
function getUserProfile(user) {
  if (!user) return null
  return {
    uid: user.uid,
    displayName: user.displayName ?? null,
    email: user.email ?? null,
    photoURL: user.photoURL ?? null,
  }
}

/**
 * Создаёт независимое хранилище авторизации.
 * Сервис и хранилище можно заменить в тестах без запросов к настоящему Firebase.
 * @param {object} [options] Зависимости хранилища.
 * @param {typeof firebaseAuthService} [options.service] Операции Firebase Authentication.
 * @param {import('zustand/middleware').PersistStorage<object>} [options.storage] Хранилище демостатуса.
 * @param {Pick<Console, 'info' | 'warn'>} [options.logger] Безопасные отладочные сообщения.
 * @returns {import('zustand').UseBoundStore<import('zustand').StoreApi<AuthState>>} React-хук и API хранилища.
 */
export function createAuthStore({
  service = firebaseAuthService,
  storage = createJSONStorage(() => window.localStorage),
  logger = console,
} = {}) {
  // Несколько потребителей используют одну подписку. Счётчик также поддерживает StrictMode.
  let subscriberCount = 0
  let unsubscribe = null
  let subscriptionVersion = 0

  function createAuthState(set, get) {
    return {
      ...INITIAL_AUTH_STATE,

      initializeAuth: () => {
        subscriberCount += 1
        if (!unsubscribe) {
          const version = ++subscriptionVersion
          set({ authReady: false, error: null })

          const handleError = error => {
            if (version !== subscriptionVersion) return
            set({
              authReady: true,
              error: getErrorMessage(error, 'Не удалось восстановить сессию. Попробуйте войти снова.'),
            })
            logger.warn('[auth:firebase] Не удалось восстановить сессию.', getErrorCode(error))
          }

          try {
            unsubscribe = service.observe(user => {
              if (version !== subscriptionVersion) return
              // SDK подтверждает настоящую сессию, включая вход в другой вкладке и обновление страницы.
              set({
                user: getUserProfile(user),
                authReady: true,
                error: null,
                ...(user ? { demoRegistered: false } : {}),
              })
            }, handleError)
          } catch (error) {
            handleError(error)
          }
        }

        let active = true
        return () => {
          if (!active) return
          active = false
          subscriberCount -= 1
          if (subscriberCount === 0) {
            // Игнорируем уже поставленные в очередь события снятой подписки.
            subscriptionVersion += 1
            unsubscribe?.()
            unsubscribe = null
          }
        }
      },

      clearError: () => {
        if (get().error !== null) set({ error: null })
      },

      signInWithGoogle: async () => {
        if (get().pendingAction !== null) return false
        set({ pendingAction: 'google', error: null })
        try {
          // Вызов popup начинается непосредственно по клику, до первого await.
          await service.signInWithGoogle()
          set({ demoRegistered: false })
          logger.info('[auth:google] Вход через Google выполнен успешно.')
          return true
        } catch (error) {
          set({ error: getErrorMessage(error, 'Не удалось войти через Google. Попробуйте ещё раз.') })
          logger.warn('[auth:google] Вход не завершён.', getErrorCode(error))
          return false
        } finally {
          set({ pendingAction: null })
        }
      },

      completeDemoRegistration: () => {
        if (get().demoRegistered === true || get().user || get().pendingAction !== null) return
        // Форма не передаёт сюда имя, телефон, почту и пароль.
        set({ demoRegistered: true, error: null })
        logger.info('[auth:demo] Демонстрационная регистрация прошла успешно. Данные в Firebase не отправлялись.')
      },

      logout: async () => {
        if (get().pendingAction !== null) return false
        const { user, demoRegistered } = get()
        if (!user && !demoRegistered) return true

        set({ pendingAction: 'logout', error: null })
        try {
          // Сначала завершаем сессию SDK; при ошибке пользователь остаётся в системе.
          if (user) await service.signOut()
          set({ user: null, demoRegistered: false })
          logger.info(user
            ? '[auth:firebase] Выход из системы выполнен.'
            : '[auth:demo] Выход из демонстрационного режима выполнен.')
          return true
        } catch (error) {
          set({ error: getErrorMessage(error, 'Не удалось выйти из системы. Попробуйте ещё раз.') })
          logger.warn('[auth:firebase] Выход не завершён.', getErrorCode(error))
          return false
        } finally {
          set({ pendingAction: null })
        }
      },
    }
  }

  return create(persist(createAuthState, {
    name: AUTH_STORAGE_KEY,
    version: AUTH_STORAGE_VERSION,
    storage,
    // Сессию и токены сохраняет Firebase SDK. Здесь остаётся только старый демофлаг.
    partialize: state => ({ demoRegistered: state.demoRegistered === true }),
    // localStorage можно редактировать: принимаем только точное boolean true.
    merge: (persistedState, currentState) => ({
      ...currentState,
      demoRegistered: persistedState?.demoRegistered === true,
    }),
  }))
}

export const useAuthStore = createAuthStore()
