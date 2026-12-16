import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

/**
 * @typedef {object} AuthState
 * @property {boolean} demoRegistered Завершена ли демонстрационная регистрация.
 * @property {() => void} completeDemoRegistration Завершает деморегистрацию без передачи данных.
 * @property {() => void} logout Возвращает демонстрационный интерфейс в гостевой режим.
 */

const AUTH_STORAGE_KEY = 'basket-template-demo-auth'
const AUTH_STORAGE_VERSION = 1
const INITIAL_AUTH_STATE = Object.freeze({ demoRegistered: false })
const REGISTRATION_SUCCESS_MESSAGE = '[auth:demo] Демонстрационная регистрация прошла успешно. Данные в Firebase не отправлялись.'
const LOGOUT_SUCCESS_MESSAGE = '[auth:demo] Выход из демонстрационного режима выполнен.'

/**
 * Создаёт состояние и действия демонстрационного сценария.
 * Имя, почта, телефон и пароли не передаются в store и не сохраняются здесь.
 * @param {(partial: Partial<AuthState>) => void} set Обновляет состояние.
 * @param {() => AuthState} get Возвращает текущее состояние.
 * @returns {AuthState} Начальное состояние и действия демонстрационной сессии.
 */
function createAuthState(set, get) {
  return {
    ...INITIAL_AUTH_STATE,

    /** Завершает деморегистрацию; повторный вызов не дублирует запись и лог. */
    completeDemoRegistration: () => {
      if (get().demoRegistered === true) return

      set({ demoRegistered: true })
      console.info(REGISTRATION_SUCCESS_MESSAGE)
    },

    /** Завершает демосессию; повторный выход не меняет хранилище и не дублирует лог. */
    logout: () => {
      if (get().demoRegistered !== true) return

      // Обычное объединение сбрасывает флаг и сохраняет методы store.
      // Меняется только этот store: корзина и другие ключи localStorage не затрагиваются.
      set(INITIAL_AUTH_STATE)
      console.info(LOGOUT_SUCCESS_MESSAGE)
    },
  }
}

const persistenceOptions = {
  name: AUTH_STORAGE_KEY,
  version: AUTH_STORAGE_VERSION,
  storage: createJSONStorage(() => localStorage),

  // Сохраняем только boolean-флаг, даже если в состоянии появятся другие поля.
  partialize: state => ({ demoRegistered: state.demoRegistered === true }),

  // localStorage можно редактировать: принимаем только точное boolean true.
  // Действия и остальные поля восстанавливаем из кода, а не из хранилища.
  merge: (persistedState, currentState) => ({
    ...currentState,
    demoRegistered: persistedState?.demoRegistered === true,
  }),
}

/**
 * Общее хранилище демонстрационного состояния шапки с восстановлением после обновления.
 * Этот флаг не подтверждает личность и не предоставляет прав доступа.
 * Создание аккаунта и настоящая авторизация Firebase пока не выполняются.
 */
export const useAuthStore = create(persist(createAuthState, persistenceOptions))
