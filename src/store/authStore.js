import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { firebaseAuthService } from '../services/authService.js'

/**
 * @typedef {object} AuthState
 * @property {object | null} user Публичные сведения о пользователе Firebase, без токенов.
 * @property {boolean} authReady Завершено ли восстановление сессии Firebase.
 * @property {'google' | 'github' | 'link-github' | 'logout' | null} pendingAction Текущее действие авторизации.
 * @property {string | null} error Понятное пользователю описание ошибки.
 * @property {boolean} demoRegistered Завершена ли демонстрационная регистрация.
 * @property {boolean} githubLinkRequired Нужно ли предложить явное связывание после конфликта входа GitHub.
 * @property {boolean} githubLinkConfirmed Подтверждён ли Google для текущего UID в сценарии связывания.
 * @property {() => (() => void)} initializeAuth Подписывается на сессию и возвращает отписку.
 * @property {() => Promise<boolean>} signInWithGoogle Запускает настоящий вход через Google.
 * @property {() => Promise<boolean>} signInWithGitHub Запускает настоящий вход через GitHub.
 * @property {() => Promise<boolean>} linkGitHub Связывает GitHub после подтверждения Google отдельным действием.
 * @property {() => void} clearGitHubLink Закрывает сценарий связывания без изменения аккаунтов.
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
  githubLinkRequired: false,
  githubLinkConfirmed: false,
})

const SIGN_IN_PROVIDERS = {
  google: { name: 'Google', method: 'signInWithGoogle' },
  github: { name: 'GitHub', method: 'signInWithGitHub' },
}

const ERROR_MESSAGES = {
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

function getErrorMessage(error, fallback, providerName) {
  const code = getErrorCode(error)
  if (ERROR_MESSAGES[code]) return ERROR_MESSAGES[code]
  if (!providerName) return fallback

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled':
      return `Вход через ${providerName} отменён. Чтобы войти, попробуйте ещё раз.`
    case 'auth/popup-blocked':
      return `Браузер заблокировал окно ${providerName}. Разрешите всплывающие окна для этого сайта и повторите вход.`
    case 'auth/unauthorized-domain':
      return `Вход через ${providerName} недоступен на этом адресе сайта. Откройте основной сайт или обратитесь в поддержку.`
    case 'auth/operation-not-allowed':
      return `Вход через ${providerName} сейчас недоступен. Попробуйте позже или обратитесь в поддержку.`
    default:
      return fallback
  }
}

function getGitHubLinkErrorMessage(error) {
  switch (getErrorCode(error)) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled':
      return 'Связывание с GitHub отменено. Вы остались в системе и можете повторить попытку.'
    case 'auth/credential-already-in-use':
      return 'Этот аккаунт GitHub уже связан с другим пользователем. Используйте другой аккаунт GitHub.'
    case 'auth/provider-already-linked':
      return 'GitHub уже связан с этим аккаунтом. После выхода вы можете войти через GitHub.'
    case 'auth/user-signed-out':
    case 'auth/requires-recent-login':
      return 'Для связывания GitHub подтвердите вход через Google ещё раз.'
    default:
      return getErrorMessage(error, 'Не удалось связать GitHub. Вы остались в системе. Попробуйте ещё раз.', 'GitHub')
  }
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
  // Подтверждение действует только в текущем сценарии. Почта и OAuth credentials здесь не хранятся.
  let confirmedGoogleUid = null

  function createAuthState(set, get) {
    /** Общий сценарий провайдеров: один запрос, единая обработка ошибок и безопасные логи. */
    async function signIn(provider) {
      if (get().pendingAction !== null) return false
      const { name, method } = SIGN_IN_PROVIDERS[provider]
      if (provider === 'google' && get().githubLinkRequired) confirmedGoogleUid = null
      set({
        pendingAction: provider,
        error: null,
        ...(provider === 'google' && get().githubLinkRequired ? { githubLinkConfirmed: false } : {}),
      })
      try {
        // Popup начинается непосредственно по клику, до первого await.
        // Профиль поступит отдельно через observer, а не из ответа popup.
        const result = await service[method]()
        if (provider === 'google' && get().githubLinkRequired) {
          // Это подтверждает только выбранный UID. Профиль по-прежнему получаем от observer.
          confirmedGoogleUid = result?.user?.uid ?? null
        }
        if (provider === 'github') confirmedGoogleUid = null
        set({
          demoRegistered: false,
          ...(provider === 'github' ? { githubLinkRequired: false, githubLinkConfirmed: false } : {}),
          ...(provider === 'google' && get().githubLinkRequired ? {
            githubLinkConfirmed: confirmedGoogleUid !== null && get().user?.uid === confirmedGoogleUid,
          } : {}),
        })
        logger.info(`[auth:${provider}] Вход через ${name} выполнен успешно.`)
        return true
      } catch (error) {
        const githubConflict = provider === 'github'
          && getErrorCode(error) === 'auth/account-exists-with-different-credential'
        if (githubConflict) confirmedGoogleUid = null
        // Конфликт только предлагает сценарий. Аккаунты автоматически не связываются.
        set({
          error: getErrorMessage(error, `Не удалось войти через ${name}. Попробуйте ещё раз.`, name),
          ...(githubConflict ? { githubLinkRequired: true, githubLinkConfirmed: false } : {}),
        })
        logger.warn(`[auth:${provider}] Вход не завершён.`, getErrorCode(error))
        return false
      } finally {
        set({ pendingAction: null })
      }
    }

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
              if (confirmedGoogleUid && user?.uid !== confirmedGoogleUid) confirmedGoogleUid = null
              set({
                user: getUserProfile(user),
                authReady: true,
                error: null,
                githubLinkConfirmed: get().githubLinkRequired
                  && confirmedGoogleUid !== null && user?.uid === confirmedGoogleUid,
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

      signInWithGoogle: () => signIn('google'),
      signInWithGitHub: () => signIn('github'),

      clearGitHubLink: () => {
        confirmedGoogleUid = null
        if (get().githubLinkRequired || get().githubLinkConfirmed || get().error !== null) {
          set({ githubLinkRequired: false, githubLinkConfirmed: false, error: null })
        }
      },

      linkGitHub: async () => {
        const { pendingAction, githubLinkRequired, user } = get()
        if (pendingAction !== null || !githubLinkRequired) return false
        if (!user || user.uid !== confirmedGoogleUid) {
          set({ error: 'Сначала подтвердите вход через Google, затем свяжите GitHub.' })
          return false
        }
        set({ pendingAction: 'link-github', error: null })
        try {
          // Отдельный клик запускает новый popup. После Google popup не открывается автоматически.
          await service.linkGitHub()
          confirmedGoogleUid = null
          set({ githubLinkRequired: false, githubLinkConfirmed: false, error: null })
          logger.info('[auth:github] GitHub успешно связан с подтверждённым аккаунтом.')
          return true
        } catch (error) {
          // Ошибка и отмена сохраняют подтверждённую сессию и возможность повторить связывание.
          const needsConfirmation = ['auth/requires-recent-login', 'auth/user-signed-out'].includes(getErrorCode(error))
          if (needsConfirmation) confirmedGoogleUid = null
          set({
            error: getGitHubLinkErrorMessage(error),
            ...(needsConfirmation ? { githubLinkConfirmed: false } : {}),
          })
          logger.warn('[auth:github] Связывание не завершено.', getErrorCode(error))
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
        if (!user && !demoRegistered) {
          get().clearGitHubLink()
          return true
        }

        set({ pendingAction: 'logout', error: null })
        try {
          // Сначала завершаем сессию SDK; при ошибке пользователь остаётся в системе.
          if (user) await service.signOut()
          confirmedGoogleUid = null
          set({ user: null, demoRegistered: false, githubLinkRequired: false, githubLinkConfirmed: false })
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
