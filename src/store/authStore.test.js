import assert from 'node:assert/strict'
import test from 'node:test'

const storageKey = 'basket-template-demo-auth'
const successMessage = '[auth:demo] Демонстрационная регистрация прошла успешно. Данные в Firebase не отправлялись.'
const logoutMessage = '[auth:demo] Выход из демонстрационного режима выполнен.'
let moduleNumber = 0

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

async function loadStore() {
  const url = new URL(`./authStore.js?test=${++moduleNumber}`, import.meta.url)
  return (await import(url.href)).useAuthStore
}

async function withStorage(storage, run) {
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const previousInfo = console.info
  const messages = []

  // Подставляем отдельное хранилище до импорта: модуль восстанавливает состояние сразу.
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: storage })
  console.info = (...args) => messages.push(args)
  try {
    await run(messages)
  } finally {
    console.info = previousInfo
    if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage)
    else delete globalThis.localStorage
  }
}

test('демостатус изначально выключен и не сохраняет ничего до регистрации', async () => {
  const storage = memoryStorage()
  await withStorage(storage, async messages => {
    const store = await loadStore()
    assert.equal(store.getState().demoRegistered, false)
    assert.equal(typeof store.getState().completeDemoRegistration, 'function')
    assert.equal(typeof store.getState().logout, 'function')
    assert.equal(storage.getItem(storageKey), null)
    assert.equal(storage.writes, 0)
    assert.deepEqual(messages, [])
  })
})

test('действие сохраняет один флаг версии 1 и не повторяет регистрацию или лог', async () => {
  const storage = memoryStorage()
  await withStorage(storage, async messages => {
    const store = await loadStore()
    store.getState().completeDemoRegistration()

    assert.equal(store.getState().demoRegistered, true)
    assert.deepEqual(JSON.parse(storage.getItem(storageKey)), {
      state: { demoRegistered: true }, version: 1,
    })
    assert.deepEqual(messages, [[successMessage]])
    const writesAfterRegistration = storage.writes

    store.getState().completeDemoRegistration()
    assert.equal(storage.writes, writesAfterRegistration)
    assert.deepEqual(messages, [[successMessage]])

    // Даже при посторонних полях или неверном типе в памяти сохраняется только boolean-флаг.
    store.setState({ demoRegistered: 'false', temporaryField: 'не сохранять' })
    assert.deepEqual(JSON.parse(storage.getItem(storageKey)), {
      state: { demoRegistered: false }, version: 1,
    })
    assert.deepEqual(messages, [[successMessage]])
  })
})

test('новый экземпляр store восстанавливает демосессию после обновления без нового лога', async () => {
  const storage = memoryStorage()
  await withStorage(storage, async messages => {
    const original = await loadStore()
    original.getState().completeDemoRegistration()
    messages.length = 0

    const restored = await loadStore()
    assert.notEqual(restored, original)
    assert.equal(restored.getState().demoRegistered, true)
    restored.getState().completeDemoRegistration()
    assert.deepEqual(messages, [])
    assert.equal(storage.writes, 1)
  })
})

test('из недоверенного хранилища не восстанавливаются действия и лишние поля', async () => {
  const storage = memoryStorage(JSON.stringify({
    state: {
      demoRegistered: true,
      completeDemoRegistration: 'подменённое действие',
      logout: 'подменённый выход',
      role: 'admin',
      unexpectedField: 'не переносить в состояние',
    },
    version: 1,
  }))

  await withStorage(storage, async messages => {
    const store = await loadStore()
    const state = store.getState()
    assert.equal(state.demoRegistered, true)
    assert.equal(typeof state.completeDemoRegistration, 'function')
    assert.equal(typeof state.logout, 'function')
    assert.deepEqual(Object.keys(state).sort(), ['completeDemoRegistration', 'demoRegistered', 'logout'])
    state.completeDemoRegistration()
    assert.deepEqual(messages, [])
    assert.equal(storage.writes, 0)
    state.logout()
    assert.equal(store.getState().demoRegistered, false)
    assert.deepEqual(messages, [[logoutMessage]])
  })
})

test('строковые и другие truthy значения флага не считаются регистрацией', async () => {
  for (const demoRegistered of ['false', 'true', 1, {}, [], null, false]) {
    const storage = memoryStorage(JSON.stringify({
      state: { demoRegistered, completeDemoRegistration: null, logout: null }, version: 1,
    }))
    await withStorage(storage, async messages => {
      const store = await loadStore()
      assert.equal(store.getState().demoRegistered, false)
      assert.equal(typeof store.getState().completeDemoRegistration, 'function')
      assert.equal(typeof store.getState().logout, 'function')
      assert.deepEqual(messages, [])

      store.getState().completeDemoRegistration()
      assert.equal(store.getState().demoRegistered, true)
      assert.deepEqual(messages, [[successMessage]])
      assert.deepEqual(JSON.parse(storage.getItem(storageKey)).state, { demoRegistered: true })
    })
  }
})

test('повреждённый JSON не ломает store и заменяется корректным состоянием после действия', async () => {
  const storage = memoryStorage('{"state":')
  await withStorage(storage, async messages => {
    const store = await loadStore()
    assert.equal(store.getState().demoRegistered, false)
    assert.equal(typeof store.getState().completeDemoRegistration, 'function')
    assert.deepEqual(messages, [])

    store.getState().completeDemoRegistration()
    const restored = await loadStore()
    assert.equal(restored.getState().demoRegistered, true)
    assert.deepEqual(messages, [[successMessage]])
  })
})

test('выход сохраняет гостевой режим после обновления и не затрагивает другие ключи', async () => {
  const storage = memoryStorage()
  const cartValue = JSON.stringify({ state: { cart: { mug: 2 } }, version: 0 })
  storage.setItem('basket-template-cart', cartValue)
  storage.setItem('catalog-preference', 'не изменять')

  await withStorage(storage, async messages => {
    const store = await loadStore()
    const { completeDemoRegistration, logout } = store.getState()
    completeDemoRegistration()
    logout()

    assert.equal(store.getState().demoRegistered, false)
    assert.equal(store.getState().completeDemoRegistration, completeDemoRegistration)
    assert.equal(store.getState().logout, logout)
    assert.deepEqual(JSON.parse(storage.getItem(storageKey)), {
      state: { demoRegistered: false }, version: 1,
    })
    assert.equal(storage.getItem('basket-template-cart'), cartValue)
    assert.equal(storage.getItem('catalog-preference'), 'не изменять')

    const restored = await loadStore()
    assert.equal(restored.getState().demoRegistered, false)
    assert.equal(typeof restored.getState().completeDemoRegistration, 'function')
    assert.equal(typeof restored.getState().logout, 'function')
    assert.deepEqual(messages, [[successMessage], [logoutMessage]])
  })
})

test('повторный выход ничего не пишет, а повторная регистрация остаётся доступной', async () => {
  const storage = memoryStorage()
  await withStorage(storage, async messages => {
    const store = await loadStore()
    store.getState().logout()
    assert.equal(storage.writes, 0)
    assert.deepEqual(messages, [])

    store.getState().completeDemoRegistration()
    store.getState().logout()
    const writesAfterLogout = storage.writes
    store.getState().logout()
    assert.equal(storage.writes, writesAfterLogout)
    assert.deepEqual(messages, [[successMessage], [logoutMessage]])

    store.getState().completeDemoRegistration()
    store.getState().completeDemoRegistration()
    assert.equal(store.getState().demoRegistered, true)
    assert.equal(storage.writes, writesAfterLogout + 1)
    assert.deepEqual(messages, [[successMessage], [logoutMessage], [successMessage]])
    assert.deepEqual(JSON.parse(storage.getItem(storageKey)).state, { demoRegistered: true })
  })
})
