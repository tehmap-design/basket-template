import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { createJSONStorage } from 'zustand/middleware'

const storageKey = 'basket-template-demo-auth'
const demoSuccessMessage = '[auth:demo] Демонстрационная регистрация прошла успешно. Данные в Firebase не отправлялись.'
const demoLogoutMessage = '[auth:demo] Выход из демонстрационного режима выполнен.'
const googleSuccessMessage = '[auth:google] Вход через Google выполнен успешно.'
const githubSuccessMessage = '[auth:github] Вход через GitHub выполнен успешно.'
const githubLinkMessage = '[auth:github] GitHub успешно связан с подтверждённым аккаунтом.'
const firebaseLogoutMessage = '[auth:firebase] Выход из системы выполнен.'
const firebaseUser = {
  uid: 'google-user-1', displayName: 'Анна', email: 'demo@example.com', photoURL: null,
  refreshToken: 'не копировать токен',
}
const expectedProfile = {
  uid: 'google-user-1', displayName: 'Анна', email: 'demo@example.com', photoURL: null,
}

function memoryStorage(initialValue = null) {
  const items = new Map(initialValue === null ? [] : [[storageKey, initialValue]])
  let writes = 0
  return {
    getItem: key => items.get(key) ?? null,
    setItem: (key, value) => {
      writes += 1
      items.set(key, String(value))
    },
    removeItem: key => items.delete(key),
    get writes() { return writes },
  }
}

function fakeAuthService() {
  const subscriptions = []
  return {
    subscriptions,
    googleCalls: 0,
    githubCalls: 0,
    githubLinkCalls: 0,
    signOutCalls: 0,
    unsubscribeCalls: 0,
    googleResult: () => Promise.resolve({ user: firebaseUser }),
    githubResult: () => Promise.resolve({ user: firebaseUser }),
    githubLinkResult: () => Promise.resolve({ user: firebaseUser }),
    signOutResult: () => Promise.resolve(),
    observe(onUser, onError) {
      const subscription = { onUser, onError, active: true }
      subscriptions.push(subscription)
      return () => {
        subscription.active = false
        this.unsubscribeCalls += 1
      }
    },
    emit(user) {
      for (const subscription of subscriptions) {
        if (subscription.active) subscription.onUser(user)
      }
    },
    signInWithGoogle() {
      this.googleCalls += 1
      return this.googleResult()
    },
    signInWithGitHub() {
      this.githubCalls += 1
      return this.githubResult()
    },
    linkGitHub() {
      this.githubLinkCalls += 1
      return this.githubLinkResult()
    },
    signOut() {
      this.signOutCalls += 1
      return this.signOutResult()
    },
  }
}

function fixture({ storage = memoryStorage(), service = fakeAuthService() } = {}) {
  const messages = []
  const warnings = []
  const store = createAuthStore({
    service,
    storage: createJSONStorage(() => storage),
    logger: {
      info: (...args) => messages.push(args),
      warn: (...args) => warnings.push(args),
    },
  })
  return { store, storage, service, messages, warnings }
}

function deferred() {
  let resolve
  let reject
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

// Zustand проверяет браузерное localStorage даже при переданном storage.
// Изолируем тесты от экспериментального хранилища Node и восстанавливаем окружение после них.
const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: memoryStorage() })
const { createAuthStore } = await import('./authStore.js')
after(() => {
  if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage)
  else delete globalThis.localStorage
})

test('до восстановления сессии пользователь неизвестен, демостатус выключен, записей нет', () => {
  const { store, storage, messages } = fixture()
  assert.equal(store.getState().user, null)
  assert.equal(store.getState().authReady, false)
  assert.equal(store.getState().pendingAction, null)
  assert.equal(store.getState().error, null)
  assert.equal(store.getState().demoRegistered, false)
  assert.equal(store.getState().githubLinkRequired, false)
  assert.equal(store.getState().githubLinkConfirmed, false)
  assert.equal(storage.writes, 0)
  assert.deepEqual(messages, [])
})

test('деморегистрация сохраняет только один boolean-флаг версии 1 и не повторяет действие', () => {
  const { store, storage, messages } = fixture()
  store.getState().completeDemoRegistration()
  assert.equal(store.getState().demoRegistered, true)
  assert.deepEqual(JSON.parse(storage.getItem(storageKey)), {
    state: { demoRegistered: true }, version: 1,
  })
  assert.deepEqual(messages, [[demoSuccessMessage]])
  const writes = storage.writes
  store.getState().completeDemoRegistration()
  assert.equal(storage.writes, writes)
  assert.deepEqual(messages, [[demoSuccessMessage]])

  store.setState({ demoRegistered: 'false', password: 'не сохранять', user: firebaseUser })
  assert.deepEqual(JSON.parse(storage.getItem(storageKey)), {
    state: { demoRegistered: false }, version: 1,
  })
})

test('демосессия восстанавливается после обновления без повторной регистрации и лога', () => {
  const storage = memoryStorage()
  fixture({ storage }).store.getState().completeDemoRegistration()
  const { store: restored, messages } = fixture({ storage })
  assert.equal(restored.getState().demoRegistered, true)
  restored.getState().completeDemoRegistration()
  assert.deepEqual(messages, [])
  assert.equal(storage.writes, 1)
})

test('недоверенное хранилище не подменяет Firebase-пользователя, готовность и действия', async () => {
  const storage = memoryStorage(JSON.stringify({
    state: {
      demoRegistered: true, user: firebaseUser, authReady: true, pendingAction: 'logout',
      role: 'admin', logout: 'подмена', completeDemoRegistration: null, initializeAuth: null,
      signInWithGitHub: 'подмена', githubLinkRequired: true, githubLinkConfirmed: true,
      linkGitHub: 'подмена', clearGitHubLink: 'подмена',
    },
    version: 1,
  }))
  const { store, messages } = fixture({ storage })
  const state = store.getState()
  assert.equal(state.demoRegistered, true)
  assert.equal(state.user, null)
  assert.equal(state.authReady, false)
  assert.equal(state.pendingAction, null)
  assert.equal(state.role, undefined)
  assert.equal(state.githubLinkRequired, false)
  assert.equal(state.githubLinkConfirmed, false)
  for (const name of ['logout', 'completeDemoRegistration', 'initializeAuth', 'signInWithGoogle', 'signInWithGitHub', 'linkGitHub', 'clearGitHubLink']) {
    assert.equal(typeof state[name], 'function')
  }
  assert.equal(storage.writes, 0)
  assert.equal(await state.logout(), true)
  assert.equal(store.getState().demoRegistered, false)
  assert.deepEqual(messages, [[demoLogoutMessage]])
})

test('строковые и другие truthy значения демофлага не считаются регистрацией', () => {
  for (const demoRegistered of ['false', 'true', 1, {}, [], null, false]) {
    const storage = memoryStorage(JSON.stringify({ state: { demoRegistered }, version: 1 }))
    const { store, messages } = fixture({ storage })
    assert.equal(store.getState().demoRegistered, false)
    assert.deepEqual(messages, [])
    store.getState().completeDemoRegistration()
    assert.equal(store.getState().demoRegistered, true)
    assert.deepEqual(JSON.parse(storage.getItem(storageKey)).state, { demoRegistered: true })
  }
})

test('повреждённый JSON не ломает store и заменяется корректным состоянием после действия', () => {
  const storage = memoryStorage('{"state":')
  const { store, messages } = fixture({ storage })
  assert.equal(store.getState().demoRegistered, false)
  assert.deepEqual(messages, [])
  store.getState().completeDemoRegistration()
  assert.equal(fixture({ storage }).store.getState().demoRegistered, true)
  assert.deepEqual(messages, [[demoSuccessMessage]])
})

test('демовыход сохраняет гостевой режим, не вызывает Firebase и не затрагивает корзину', async () => {
  const { store, storage, service, messages } = fixture()
  const cartValue = JSON.stringify({ state: { cart: { mug: 2 } }, version: 0 })
  storage.setItem('basket-template-cart', cartValue)
  storage.setItem('catalog-preference', 'не изменять')
  const { completeDemoRegistration, logout } = store.getState()
  completeDemoRegistration()
  assert.equal(await logout(), true)
  assert.equal(store.getState().demoRegistered, false)
  assert.equal(store.getState().completeDemoRegistration, completeDemoRegistration)
  assert.equal(store.getState().logout, logout)
  assert.equal(service.signOutCalls, 0)
  assert.deepEqual(JSON.parse(storage.getItem(storageKey)), {
    state: { demoRegistered: false }, version: 1,
  })
  assert.equal(storage.getItem('basket-template-cart'), cartValue)
  assert.equal(storage.getItem('catalog-preference'), 'не изменять')
  assert.equal(fixture({ storage }).store.getState().demoRegistered, false)
  assert.deepEqual(messages, [[demoSuccessMessage], [demoLogoutMessage]])
})

test('повторный выход ничего не пишет, повторная деморегистрация остаётся доступной', async () => {
  const { store, storage, messages } = fixture()
  assert.equal(await store.getState().logout(), true)
  assert.equal(storage.writes, 0)
  store.getState().completeDemoRegistration()
  await store.getState().logout()
  const writes = storage.writes
  await store.getState().logout()
  assert.equal(storage.writes, writes)
  assert.deepEqual(messages, [[demoSuccessMessage], [demoLogoutMessage]])
  store.getState().completeDemoRegistration()
  store.getState().completeDemoRegistration()
  assert.equal(storage.writes, writes + 1)
  assert.deepEqual(messages, [[demoSuccessMessage], [demoLogoutMessage], [demoSuccessMessage]])
})

test('Firebase observer восстанавливает профиль без токенов, затем отражает внешний выход', () => {
  const { store, storage, service, messages } = fixture()
  store.getState().completeDemoRegistration()
  messages.length = 0
  const cleanup = store.getState().initializeAuth()
  assert.equal(store.getState().authReady, false)
  service.emit(firebaseUser)
  assert.deepEqual(store.getState().user, expectedProfile)
  assert.notEqual(store.getState().user, firebaseUser)
  assert.equal(store.getState().authReady, true)
  assert.equal(store.getState().demoRegistered, false)
  assert.deepEqual(JSON.parse(storage.getItem(storageKey)).state, { demoRegistered: false })
  assert.deepEqual(messages, [])
  service.emit(null)
  assert.equal(store.getState().user, null)
  assert.equal(store.getState().authReady, true)
  assert.deepEqual(messages, [])
  cleanup()
})

test('после обновления настоящая сессия восстанавливается только ответом Firebase', () => {
  const storage = memoryStorage()
  const first = fixture({ storage })
  const cleanup = first.store.getState().initializeAuth()
  first.service.emit(firebaseUser)
  const restored = fixture({ storage })
  assert.equal(restored.store.getState().user, null)
  assert.equal(restored.store.getState().authReady, false)
  const restoredCleanup = restored.store.getState().initializeAuth()
  restored.service.emit(firebaseUser)
  assert.deepEqual(restored.store.getState().user, expectedProfile)
  assert.deepEqual(restored.messages, [])
  cleanup()
  restoredCleanup()
})

test('подписка общая для потребителей, cleanup идемпотентен, старые события игнорируются', () => {
  const { store, service } = fixture()
  const firstCleanup = store.getState().initializeAuth()
  const secondCleanup = store.getState().initializeAuth()
  assert.equal(service.subscriptions.length, 1)
  service.emit(null)
  firstCleanup()
  firstCleanup()
  assert.equal(service.unsubscribeCalls, 0)
  service.emit(firebaseUser)
  assert.deepEqual(store.getState().user, expectedProfile)
  secondCleanup()
  secondCleanup()
  assert.equal(service.unsubscribeCalls, 1)
  service.subscriptions[0].onUser(null)
  assert.deepEqual(store.getState().user, expectedProfile)

  const nextCleanup = store.getState().initializeAuth()
  assert.equal(service.subscriptions.length, 2)
  assert.equal(store.getState().authReady, false)
  service.subscriptions[0].onUser(null)
  assert.equal(store.getState().authReady, false)
  service.emit(null)
  assert.equal(store.getState().authReady, true)
  assert.equal(store.getState().user, null)
  nextCleanup()
  assert.equal(service.unsubscribeCalls, 2)
})

test('ошибка наблюдателя и синхронная ошибка SDK заканчивают ожидание с понятной ошибкой', () => {
  for (const synchronous of [false, true]) {
    const service = fakeAuthService()
    const error = { code: 'auth/network-request-failed', message: 'не логировать личные данные' }
    if (synchronous) service.observe = () => { throw error }
    const { store, warnings } = fixture({ service })
    const cleanup = store.getState().initializeAuth()
    if (!synchronous) service.subscriptions[0].onError(error)
    assert.equal(store.getState().authReady, true)
    assert.equal(store.getState().user, null)
    assert.equal(store.getState().githubLinkRequired, false)
    assert.match(store.getState().error, /подключение к интернету/)
    assert.deepEqual(warnings, [[
      '[auth:firebase] Не удалось восстановить сессию.', 'auth/network-request-failed',
    ]])
    cleanup()
  }
})

test('Google popup запускается сразу, повторные действия блокируются, пользователь приходит из observer', async () => {
  const { store, service, messages, storage } = fixture()
  const cleanup = store.getState().initializeAuth()
  service.emit(null)
  const google = deferred()
  service.googleResult = () => google.promise
  const signIn = store.getState().signInWithGoogle()
  assert.equal(service.googleCalls, 1)
  assert.equal(store.getState().pendingAction, 'google')
  assert.equal(await store.getState().signInWithGoogle(), false)
  assert.equal(await store.getState().signInWithGitHub(), false)
  assert.equal(await store.getState().logout(), false)
  store.getState().completeDemoRegistration()
  assert.equal(store.getState().demoRegistered, false)
  assert.equal(service.googleCalls, 1)
  assert.equal(service.githubCalls, 0)

  google.resolve({ user: firebaseUser, credential: 'не сохранять' })
  assert.equal(await signIn, true)
  assert.equal(store.getState().user, null)
  assert.equal(store.getState().pendingAction, null)
  service.emit(firebaseUser)
  assert.deepEqual(store.getState().user, expectedProfile)
  assert.deepEqual(messages, [[googleSuccessMessage]])
  assert.deepEqual(JSON.parse(storage.getItem(storageKey)).state, { demoRegistered: false })
  cleanup()
})

test('отмена Google сохраняет демосессию, успешный Google заменяет её настоящей', async () => {
  const { store, service, messages } = fixture()
  const cleanup = store.getState().initializeAuth()
  service.emit(null)
  store.getState().completeDemoRegistration()
  messages.length = 0
  service.googleResult = () => Promise.reject({ code: 'auth/popup-closed-by-user' })
  assert.equal(await store.getState().signInWithGoogle(), false)
  assert.equal(store.getState().demoRegistered, true)
  assert.equal(store.getState().user, null)
  assert.deepEqual(messages, [])
  service.googleResult = () => Promise.resolve()
  assert.equal(await store.getState().signInWithGoogle(), true)
  service.emit(firebaseUser)
  assert.equal(store.getState().demoRegistered, false)
  assert.equal(store.getState().error, null)
  assert.deepEqual(messages, [[googleSuccessMessage]])
  cleanup()
})

test('ошибки Google возвращают false, освобождают кнопку и не логируют объект ошибки', async () => {
  const cases = [
    ['auth/popup-closed-by-user', /отменён/],
    ['auth/cancelled-popup-request', /отменён/],
    ['auth/popup-blocked', /заблокировал окно/],
    ['auth/unauthorized-domain', /на этом адресе сайта/],
    ['auth/operation-not-allowed', /сейчас недоступен/],
    ['auth/network-request-failed', /подключение к интернету/],
    ['auth/account-exists-with-different-credential', /другим способом входа/],
    ['auth/too-many-requests', /Слишком много попыток/],
    ['auth/web-storage-unsupported', /хранение сессии/],
    ['auth/unknown-error', /Не удалось войти/],
  ]
  for (const [code, message] of cases) {
    const { store, service, messages, warnings } = fixture()
    service.googleResult = () => Promise.reject({ code, email: 'private@example.com', credential: 'secret' })
    assert.equal(await store.getState().signInWithGoogle(), false)
    assert.equal(store.getState().pendingAction, null)
    assert.equal(store.getState().user, null)
    assert.match(store.getState().error, message)
    assert.deepEqual(messages, [])
    assert.deepEqual(warnings, [['[auth:google] Вход не завершён.', code]])
  }
})

test('синхронная ошибка popup перехватывается, неизвестный код не попадает в лог', async () => {
  const { store, service, warnings } = fixture()
  service.googleResult = () => { throw { code: 'private@example.com', message: 'secret' } }
  assert.equal(await store.getState().signInWithGoogle(), false)
  assert.equal(store.getState().pendingAction, null)
  assert.deepEqual(warnings, [['[auth:google] Вход не завершён.', 'auth/unknown']])
})

test('настоящий выход ждёт SDK, защищён от повторных кликов и сбрасывает сессию после успеха', async () => {
  const { store, service, messages } = fixture()
  const cleanup = store.getState().initializeAuth()
  service.emit(firebaseUser)
  const signOut = deferred()
  service.signOutResult = () => signOut.promise
  const logout = store.getState().logout()
  assert.equal(service.signOutCalls, 1)
  assert.equal(store.getState().pendingAction, 'logout')
  assert.deepEqual(store.getState().user, expectedProfile)
  assert.equal(await store.getState().logout(), false)
  assert.equal(await store.getState().signInWithGoogle(), false)
  assert.equal(await store.getState().signInWithGitHub(), false)
  assert.equal(service.signOutCalls, 1)
  assert.equal(service.githubCalls, 0)
  signOut.resolve()
  assert.equal(await logout, true)
  assert.equal(store.getState().pendingAction, null)
  assert.equal(store.getState().user, null)
  assert.equal(store.getState().demoRegistered, false)
  assert.deepEqual(messages, [[firebaseLogoutMessage]])
  cleanup()
})

test('ошибка выхода сохраняет настоящую сессию и позволяет повторить действие', async () => {
  const { store, service, messages, warnings } = fixture()
  const cleanup = store.getState().initializeAuth()
  service.emit(firebaseUser)
  service.signOutResult = () => Promise.reject({ code: 'auth/network-request-failed', credential: 'secret' })
  assert.equal(await store.getState().logout(), false)
  assert.deepEqual(store.getState().user, expectedProfile)
  assert.equal(store.getState().pendingAction, null)
  assert.match(store.getState().error, /подключение к интернету/)
  assert.deepEqual(messages, [])
  assert.deepEqual(warnings, [['[auth:firebase] Выход не завершён.', 'auth/network-request-failed']])
  service.signOutResult = () => Promise.resolve()
  assert.equal(await store.getState().logout(), true)
  assert.equal(store.getState().error, null)
  assert.equal(store.getState().user, null)
  assert.deepEqual(messages, [[firebaseLogoutMessage]])
  cleanup()
})

test('деморегистрация не подменяет настоящую сессию, clearError не пишет повторно', async () => {
  const { store, service, storage, messages } = fixture()
  const cleanup = store.getState().initializeAuth()
  service.emit(firebaseUser)
  const writes = storage.writes
  store.getState().completeDemoRegistration()
  store.getState().clearError()
  assert.equal(storage.writes, writes)
  assert.equal(store.getState().demoRegistered, false)
  assert.deepEqual(messages, [])
  service.googleResult = () => Promise.reject({ code: 'auth/popup-blocked' })
  await store.getState().signInWithGoogle()
  assert.notEqual(store.getState().error, null)
  store.getState().clearError()
  assert.equal(store.getState().error, null)
  const writesAfterClear = storage.writes
  store.getState().clearError()
  assert.equal(storage.writes, writesAfterClear)
  cleanup()
})

test('GitHub запускается сразу, блокирует Google и выход, а профиль поступает только от observer', async () => {
  const { store, service, messages, storage } = fixture()
  const cleanup = store.getState().initializeAuth()
  service.emit(null)
  const github = deferred()
  service.githubResult = () => github.promise
  const signIn = store.getState().signInWithGitHub()
  assert.equal(service.githubCalls, 1)
  assert.equal(store.getState().pendingAction, 'github')
  assert.equal(await store.getState().signInWithGoogle(), false)
  assert.equal(await store.getState().signInWithGitHub(), false)
  assert.equal(await store.getState().logout(), false)
  store.getState().completeDemoRegistration()
  assert.equal(service.googleCalls, 0)
  assert.equal(service.signOutCalls, 0)
  assert.equal(service.githubCalls, 1)
  assert.equal(store.getState().demoRegistered, false)

  github.resolve({ user: firebaseUser, credential: { accessToken: 'не сохранять токен GitHub' } })
  assert.equal(await signIn, true)
  assert.equal(store.getState().user, null)
  assert.equal(store.getState().pendingAction, null)
  service.emit(firebaseUser)
  assert.deepEqual(store.getState().user, expectedProfile)
  assert.deepEqual(messages, [[githubSuccessMessage]])
  assert.deepEqual(JSON.parse(storage.getItem(storageKey)), {
    state: { demoRegistered: false }, version: 1,
  })

  assert.equal(await store.getState().logout(), true)
  assert.equal(service.signOutCalls, 1)
  assert.equal(store.getState().user, null)
  assert.deepEqual(messages, [[githubSuccessMessage], [firebaseLogoutMessage]])
  cleanup()
})

test('отмена GitHub сохраняет демосессию, повторный успешный вход заменяет её настоящей', async () => {
  const { store, service, messages, warnings } = fixture()
  const cleanup = store.getState().initializeAuth()
  service.emit(null)
  store.getState().completeDemoRegistration()
  messages.length = 0
  service.githubResult = () => Promise.reject({
    code: 'auth/popup-closed-by-user', email: 'private@example.com', accessToken: 'secret',
  })
  assert.equal(await store.getState().signInWithGitHub(), false)
  assert.equal(store.getState().demoRegistered, true)
  assert.equal(store.getState().user, null)
  assert.equal(store.getState().pendingAction, null)
  assert.match(store.getState().error, /Вход через GitHub отменён/)
  assert.deepEqual(messages, [])
  assert.deepEqual(warnings, [['[auth:github] Вход не завершён.', 'auth/popup-closed-by-user']])

  service.githubResult = () => Promise.resolve()
  assert.equal(await store.getState().signInWithGitHub(), true)
  service.emit(firebaseUser)
  assert.equal(store.getState().demoRegistered, false)
  assert.deepEqual(store.getState().user, expectedProfile)
  assert.equal(store.getState().error, null)
  assert.deepEqual(messages, [[githubSuccessMessage]])
  cleanup()
})

test('ошибки GitHub называют верного провайдера, сохраняют демосессию и не связывают аккаунты', async () => {
  const cases = [
    ['auth/popup-closed-by-user', /Вход через GitHub отменён/],
    ['auth/cancelled-popup-request', /Вход через GitHub отменён/],
    ['auth/user-cancelled', /Вход через GitHub отменён/],
    ['auth/popup-blocked', /заблокировал окно GitHub/],
    ['auth/unauthorized-domain', /Вход через GitHub недоступен/],
    ['auth/operation-not-allowed', /Вход через GitHub сейчас недоступен/],
    ['auth/network-request-failed', /подключение к интернету/],
    ['auth/account-exists-with-different-credential', /Используйте первоначальный способ входа/],
    ['auth/unknown-error', /Не удалось войти через GitHub/],
  ]
  for (const [code, message] of cases) {
    const { store, service, messages, warnings, storage } = fixture()
    store.getState().completeDemoRegistration()
    messages.length = 0
    service.githubResult = () => Promise.reject({
      code, email: 'private@example.com', credential: { accessToken: 'secret' },
    })
    assert.equal(await store.getState().signInWithGitHub(), false)
    assert.equal(store.getState().pendingAction, null)
    assert.equal(store.getState().user, null)
    assert.equal(store.getState().demoRegistered, true)
    assert.match(store.getState().error, message)
    assert.doesNotMatch(store.getState().error, /Google/)
    assert.equal(service.githubCalls, 1)
    assert.equal(service.googleCalls, 0)
    assert.equal(service.signOutCalls, 0)
    assert.equal(service.githubLinkCalls, 0)
    assert.equal(store.getState().githubLinkRequired, code === 'auth/account-exists-with-different-credential')
    assert.deepEqual(messages, [])
    assert.deepEqual(warnings, [['[auth:github] Вход не завершён.', code]])
    assert.deepEqual(JSON.parse(storage.getItem(storageKey)).state, { demoRegistered: true })
  }
})

test('GitHub-профиль с закрытой почтой восстанавливается после обновления через SDK без токенов', async () => {
  const storage = memoryStorage()
  const githubUser = {
    uid: 'github-user-1', displayName: 'Анна', email: null,
    photoURL: 'https://avatars.githubusercontent.com/u/1',
    refreshToken: 'не сохранять', providerData: [{ providerId: 'github.com' }],
  }
  const expectedGitHubProfile = {
    uid: githubUser.uid, displayName: githubUser.displayName,
    email: null, photoURL: githubUser.photoURL,
  }
  const first = fixture({ storage })
  const firstCleanup = first.store.getState().initializeAuth()
  first.service.emit(null)
  assert.equal(await first.store.getState().signInWithGitHub(), true)
  first.service.emit(githubUser)
  assert.deepEqual(first.store.getState().user, expectedGitHubProfile)
  const restored = fixture({ storage })
  assert.equal(restored.store.getState().user, null)
  assert.equal(restored.store.getState().authReady, false)
  const restoredCleanup = restored.store.getState().initializeAuth()
  restored.service.emit(githubUser)
  assert.equal(restored.store.getState().authReady, true)
  assert.deepEqual(restored.store.getState().user, expectedGitHubProfile)
  assert.deepEqual(restored.messages, [])
  assert.deepEqual(JSON.parse(storage.getItem(storageKey)).state, { demoRegistered: false })
  firstCleanup()
  restoredCleanup()
})

async function requestGitHubLink({ store, service }) {
  service.githubResult = () => Promise.reject({
    code: 'auth/account-exists-with-different-credential',
    email: 'private@example.com', credential: { accessToken: 'не сохранять' },
  })
  assert.equal(await store.getState().signInWithGitHub(), false)
  assert.equal(store.getState().githubLinkRequired, true)
}

test('конфликт GitHub только предлагает связывание, Google и observer не запускают второй popup', async () => {
  const context = fixture()
  const { store, service, storage } = context
  const cleanup = store.getState().initializeAuth()
  service.emit(null)
  await requestGitHubLink(context)
  assert.equal(service.githubLinkCalls, 0)
  assert.equal(await store.getState().linkGitHub(), false)
  assert.match(store.getState().error, /Сначала подтвердите вход через Google/)
  assert.equal(await store.getState().signInWithGoogle(), true)
  assert.equal(store.getState().githubLinkRequired, true)
  assert.equal(store.getState().user, null)
  assert.equal(await store.getState().linkGitHub(), false)
  assert.equal(store.getState().githubLinkConfirmed, false)
  service.emit(firebaseUser)
  assert.equal(store.getState().githubLinkConfirmed, true)
  assert.equal(service.githubLinkCalls, 0)
  assert.deepEqual(store.getState().user, expectedProfile)
  assert.deepEqual(JSON.parse(storage.getItem(storageKey)), {
    state: { demoRegistered: false }, version: 1,
  })
  cleanup()
})

test('восстановленная сессия и совпадение почты не заменяют явное подтверждение Google', async () => {
  const context = fixture()
  const { store, service } = context
  const cleanup = store.getState().initializeAuth()
  service.emit(firebaseUser)
  assert.equal(await store.getState().linkGitHub(), false)
  await requestGitHubLink(context)
  assert.equal(await store.getState().linkGitHub(), false)
  assert.equal(service.githubLinkCalls, 0)
  service.googleResult = () => Promise.reject({ code: 'auth/popup-closed-by-user' })
  assert.equal(await store.getState().signInWithGoogle(), false)
  assert.equal(await store.getState().linkGitHub(), false)
  assert.equal(store.getState().githubLinkRequired, true)
  assert.deepEqual(store.getState().user, expectedProfile)
  assert.equal(service.githubLinkCalls, 0)
  cleanup()
})

test('только явный linkGitHub связывает аккаунт, блокирует параллельные действия и не подменяет профиль', async () => {
  const context = fixture()
  const { store, service, messages, storage } = context
  const cleanup = store.getState().initializeAuth()
  service.emit(null)
  await requestGitHubLink(context)
  assert.equal(await store.getState().signInWithGoogle(), true)
  service.emit(firebaseUser)
  const confirmedProfile = store.getState().user
  assert.equal(store.getState().githubLinkConfirmed, true)
  const linking = deferred()
  service.githubLinkResult = () => linking.promise
  const link = store.getState().linkGitHub()
  assert.equal(service.githubLinkCalls, 1)
  assert.equal(store.getState().pendingAction, 'link-github')
  assert.equal(await store.getState().linkGitHub(), false)
  assert.equal(await store.getState().signInWithGoogle(), false)
  assert.equal(await store.getState().signInWithGitHub(), false)
  assert.equal(await store.getState().logout(), false)
  assert.equal(service.googleCalls, 1)
  assert.equal(service.githubCalls, 1)
  assert.equal(service.signOutCalls, 0)

  linking.resolve({ user: { uid: 'не переносить из результата' }, credential: { accessToken: 'secret' } })
  assert.equal(await link, true)
  assert.equal(store.getState().user, confirmedProfile)
  assert.equal(store.getState().pendingAction, null)
  assert.equal(store.getState().githubLinkRequired, false)
  assert.equal(store.getState().githubLinkConfirmed, false)
  assert.equal(store.getState().error, null)
  assert.deepEqual(messages, [[googleSuccessMessage], [githubLinkMessage]])
  assert.deepEqual(JSON.parse(storage.getItem(storageKey)).state, { demoRegistered: false })
  assert.equal(await store.getState().linkGitHub(), false)
  assert.equal(service.githubLinkCalls, 1)
  cleanup()
})

test('ошибка или отмена связывания сохраняет Google-сессию и позволяет повторить отдельным действием', async () => {
  const cases = [
    ['auth/popup-closed-by-user', /Связывание с GitHub отменено/],
    ['auth/cancelled-popup-request', /Связывание с GitHub отменено/],
    ['auth/credential-already-in-use', /уже связан с другим пользователем/],
    ['auth/network-request-failed', /подключение к интернету/],
    ['auth/user-signed-out', /подтвердите вход через Google ещё раз/],
    ['auth/unknown-error', /Не удалось связать GitHub/],
  ]
  for (const [code, message] of cases) {
    const context = fixture()
    const { store, service, messages, warnings } = context
    const cleanup = store.getState().initializeAuth()
    service.emit(null)
    await requestGitHubLink(context)
    assert.equal(await store.getState().signInWithGoogle(), true)
    service.emit(firebaseUser)
    const confirmedProfile = store.getState().user
    messages.length = 0
    warnings.length = 0
    service.githubLinkResult = () => Promise.reject({ code, email: 'private@example.com', accessToken: 'secret' })
    assert.equal(await store.getState().linkGitHub(), false)
    assert.equal(store.getState().githubLinkRequired, true)
    assert.equal(store.getState().pendingAction, null)
    assert.equal(store.getState().user, confirmedProfile)
    assert.match(store.getState().error, message)
    assert.deepEqual(messages, [])
    assert.deepEqual(warnings, [['[auth:github] Связывание не завершено.', code]])
    if (code === 'auth/user-signed-out') {
      assert.equal(store.getState().githubLinkConfirmed, false)
      assert.equal(await store.getState().linkGitHub(), false)
      assert.equal(service.githubLinkCalls, 1)
      assert.equal(await store.getState().signInWithGoogle(), true)
      assert.deepEqual(messages, [[googleSuccessMessage]])
      messages.length = 0
    }
    assert.equal(store.getState().githubLinkConfirmed, true)
    service.githubLinkResult = () => Promise.resolve()
    assert.equal(await store.getState().linkGitHub(), true)
    assert.equal(service.githubLinkCalls, 2)
    assert.equal(store.getState().githubLinkRequired, false)
    assert.deepEqual(messages, [[githubLinkMessage]])
    cleanup()
  }
})

test('смена UID отменяет подтверждение Google даже при совпадающем адресе почты', async () => {
  const context = fixture()
  const { store, service } = context
  const cleanup = store.getState().initializeAuth()
  service.emit(null)
  await requestGitHubLink(context)
  assert.equal(await store.getState().signInWithGoogle(), true)
  service.emit(firebaseUser)
  assert.equal(store.getState().githubLinkConfirmed, true)
  service.emit({ ...firebaseUser, uid: 'другой-пользователь' })
  assert.equal(store.getState().githubLinkConfirmed, false)
  assert.equal(await store.getState().linkGitHub(), false)
  assert.equal(service.githubLinkCalls, 0)
  assert.equal(store.getState().githubLinkRequired, true)
  assert.match(store.getState().error, /Сначала подтвердите вход через Google/)
  service.emit(firebaseUser)
  assert.equal(store.getState().githubLinkConfirmed, false)
  assert.equal(await store.getState().linkGitHub(), false)
  assert.equal(service.githubLinkCalls, 0)
  cleanup()
})

test('закрытие сценария стирает запрос и подтверждение, не меняя существующий аккаунт', async () => {
  const context = fixture()
  const { store, service } = context
  const cleanup = store.getState().initializeAuth()
  service.emit(null)
  await requestGitHubLink(context)
  assert.equal(await store.getState().signInWithGoogle(), true)
  service.emit(firebaseUser)
  const confirmedProfile = store.getState().user
  store.getState().clearGitHubLink()
  assert.equal(store.getState().githubLinkRequired, false)
  assert.equal(store.getState().githubLinkConfirmed, false)
  assert.equal(store.getState().error, null)
  assert.equal(store.getState().user, confirmedProfile)
  assert.equal(await store.getState().linkGitHub(), false)
  await requestGitHubLink(context)
  assert.equal(await store.getState().linkGitHub(), false)
  assert.equal(service.githubLinkCalls, 0)
  cleanup()
})

test('запрос связывания не переживает обновление страницы, успешный выход тоже его сбрасывает', async () => {
  const context = fixture()
  const { store, service, storage } = context
  const cleanup = store.getState().initializeAuth()
  service.emit(null)
  await requestGitHubLink(context)
  const guestReload = fixture({ storage })
  assert.equal(guestReload.store.getState().githubLinkRequired, false)
  assert.equal(guestReload.store.getState().githubLinkConfirmed, false)
  assert.equal(await guestReload.store.getState().linkGitHub(), false)
  assert.equal(await store.getState().signInWithGoogle(), true)
  service.emit(firebaseUser)
  const restored = fixture({ storage })
  const restoredCleanup = restored.store.getState().initializeAuth()
  restored.service.emit(firebaseUser)
  assert.equal(restored.store.getState().githubLinkRequired, false)
  assert.equal(restored.store.getState().githubLinkConfirmed, false)
  assert.equal(await restored.store.getState().linkGitHub(), false)
  assert.equal(restored.service.githubLinkCalls, 0)
  assert.equal(await store.getState().logout(), true)
  assert.equal(store.getState().githubLinkRequired, false)
  assert.equal(store.getState().githubLinkConfirmed, false)
  assert.equal(store.getState().user, null)
  assert.equal(await store.getState().linkGitHub(), false)
  assert.deepEqual(JSON.parse(storage.getItem(storageKey)), {
    state: { demoRegistered: false }, version: 1,
  })
  cleanup()
  restoredCleanup()
})

test('requires-recent-login возвращает UI к подтверждению Google, сохраняя сессию и запрос связывания', async () => {
  const context = fixture()
  const { store, service } = context
  const cleanup = store.getState().initializeAuth()
  service.emit(null)
  await requestGitHubLink(context)
  assert.equal(await store.getState().signInWithGoogle(), true)
  service.emit(firebaseUser)
  const confirmedProfile = store.getState().user
  assert.equal(store.getState().githubLinkConfirmed, true)
  service.githubLinkResult = () => Promise.reject({ code: 'auth/requires-recent-login' })
  assert.equal(await store.getState().linkGitHub(), false)
  assert.equal(store.getState().githubLinkConfirmed, false)
  assert.equal(store.getState().githubLinkRequired, true)
  assert.equal(store.getState().user, confirmedProfile)
  assert.match(store.getState().error, /подтвердите вход через Google ещё раз/)
  assert.equal(await store.getState().linkGitHub(), false)
  assert.equal(service.githubLinkCalls, 1)

  service.googleResult = () => Promise.reject({ code: 'auth/popup-closed-by-user' })
  assert.equal(await store.getState().signInWithGoogle(), false)
  assert.equal(store.getState().githubLinkConfirmed, false)
  assert.equal(await store.getState().linkGitHub(), false)
  service.googleResult = () => Promise.resolve({ user: firebaseUser })
  assert.equal(await store.getState().signInWithGoogle(), true)
  assert.equal(store.getState().githubLinkConfirmed, true)
  assert.equal(service.githubLinkCalls, 1)
  service.githubLinkResult = () => Promise.resolve()
  assert.equal(await store.getState().linkGitHub(), true)
  assert.equal(service.githubLinkCalls, 2)
  assert.equal(store.getState().githubLinkConfirmed, false)
  assert.equal(store.getState().githubLinkRequired, false)
  cleanup()
})
