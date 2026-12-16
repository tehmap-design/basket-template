import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeAuthValues, validateAuthForm } from './authValidation.js'

const validRegistration = {
  name: 'Мария‑Анна О’Нил',
  email: 'Maria+home@example.com',
  phone: '+7 912 345-67-89',
  password: 'Тёплый дом 🏠',
  confirmPassword: 'Тёплый дом 🏠',
}

function registrationErrors(overrides = {}) {
  return validateAuthForm({ ...validRegistration, ...overrides }, 'sign-up').errors
}

test('нормализация имени, почты и телефона не меняет пароль и исходные значения', () => {
  const password = '  e\u0301 — пароль 🔒  '
  const values = Object.freeze({
    ...validRegistration,
    name: '  Jose\u0301   О’Нил  ',
    email: '  Maria+HOME@Example.COM  ',
    phone: '8 (912) 345-67-89',
    password,
    confirmPassword: password,
  })
  const normalized = normalizeAuthValues(values, 'sign-up')

  assert.equal(normalized.name, 'José О’Нил')
  assert.equal(normalized.email, 'Maria+HOME@Example.COM')
  assert.equal(normalized.phone, '+79123456789')
  assert.equal(normalized.password, password)
  assert.equal(normalized.confirmPassword, password)
  assert.equal(values.name, '  Jose\u0301   О’Нил  ')
})

test('имя допускает Unicode, одиночную букву, диакритику, дефисы и апострофы', () => {
  for (const name of ['李', 'e\u0301', 'Алия', 'Łukasz', 'محمد', 'Анна-Мария', 'Мария‑Анна', "О'Нил", 'О’Нил']) {
    assert.equal(registrationErrors({ name }).name, undefined, name)
  }
  for (const name of ['', ' \u00a0 ', '123', " - ’ ", '\u0301', '<b>Анна</b>', 'Анна_Мария']) {
    assert.ok(registrationErrors({ name }).name, name)
  }
})

test('ограничение имени считает Unicode-символы, а не половины суррогатной пары', () => {
  assert.equal(registrationErrors({ name: '𐐀'.repeat(80) }).name, undefined)
  assert.ok(registrationErrors({ name: '𐐀'.repeat(81) }).name)
})

test('почта допускает +tag и корректные домены, отклоняет неоднозначный формат', () => {
  for (const email of ['user+tag@sub.example.com', "o'neil@example.com", 'User@Example.COM', 'user@example.xn--p1ai']) {
    assert.equal(registrationErrors({ email }).email, undefined, email)
  }
  for (const email of ['', 'user', 'user@example', 'user@@example.com', 'user name@example.com',
    '.user@example.com', 'user.@example.com', 'user..name@example.com', 'user@example..com',
    'user@-example.com', 'user@example-.com', 'user@example.com.', 'user@example.123', 'user@exam_ple.com']) {
    assert.ok(registrationErrors({ email }).email, email)
  }
})

test('проверяет граничные длины адреса и доменных меток', () => {
  const email254 = `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(61)}`
  assert.equal(email254.length, 254)
  assert.equal(registrationErrors({ email: email254 }).email, undefined)
  assert.ok(registrationErrors({ email: `${email254}d` }).email)
  assert.ok(registrationErrors({ email: `${'a'.repeat(65)}@example.com` }).email)
  assert.ok(registrationErrors({ email: `user@${'b'.repeat(64)}.com` }).email)
})

test('российские номера с 8, 7 и десятью цифрами приводятся к одному E.164', () => {
  for (const phone of ['+7 912 345-67-89', '8 (912) 345-67-89', '79123456789', '9123456789', '+7\u00a0912\u00a0345‑67‑89']) {
    const result = validateAuthForm({ ...validRegistration, phone }, 'sign-up')
    assert.equal(result.errors.phone, undefined, phone)
    assert.equal(result.normalizedValues.phone, '+79123456789', phone)
  }
})

test('международные телефоны сохраняют свой код страны', () => {
  for (const [phone, expected] of [['+1 (202) 555-0198', '+12025550198'], ['+44 20 7946 0958', '+442079460958']]) {
    const result = validateAuthForm({ ...validRegistration, phone }, 'sign-up')
    assert.equal(result.errors.phone, undefined, phone)
    assert.equal(result.normalizedValues.phone, expected)
  }
})

test('телефон не извлекается из произвольного текста и не очищается от опасных символов', () => {
  for (const phone of ['', '123', 'Позвонить +7 912 345-67-89', '+7 912 ABC-67-89', '++79123456789',
    '+7+9123456789', '+0 912 345 67 89', '+7 111 111-11-11', '442079460958',
    '+7\t9123456789', '\n+79123456789', '+79123456789\u0000', '+7\u200b9123456789']) {
    assert.ok(registrationErrors({ phone }).phone, phone)
  }
  const invalidPhone = '+7 ABC'
  assert.equal(normalizeAuthValues({ phone: invalidPhone }, 'sign-up').phone, invalidPhone)
})

test('максимальная исходная длина телефона проверяется до удаления пробелов', () => {
  const phone64 = '+79123456789'.padEnd(64, ' ')
  assert.equal(registrationErrors({ phone: phone64 }).phone, undefined)
  assert.ok(registrationErrors({ phone: `${phone64} ` }).phone)
})

test('регистрационный пароль имеет 8–128 Unicode-символов без обязательных цифр', () => {
  for (const password of ['а'.repeat(8), '🏠'.repeat(8), '🏠'.repeat(128), 'Пароль без цифр']) {
    assert.equal(registrationErrors({ password, confirmPassword: password }).password, undefined)
  }
  for (const password of ['', 'а'.repeat(7), '🏠'.repeat(129), ' '.repeat(8), '\u00a0'.repeat(8)]) {
    assert.ok(registrationErrors({ password, confirmPassword: password }).password)
  }
})

test('подтверждение обязательно и сравнивается с текущим паролем без нормализации', () => {
  assert.ok(registrationErrors({ confirmPassword: '' }).confirmPassword)
  assert.equal(registrationErrors().confirmPassword, undefined)
  assert.ok(registrationErrors({ password: 'Другой пароль' }).confirmPassword)
  assert.ok(registrationErrors({ password: '  Пароль  ', confirmPassword: 'Пароль' }).confirmPassword)
  assert.ok(registrationErrors({ password: 'e\u0301'.repeat(8), confirmPassword: 'é'.repeat(8) }).confirmPassword)
})

test('вход проверяет только почту и наличие пароля, не применяя правила регистрации', () => {
  for (const password of ['x', ' ', '🏠'.repeat(129)]) {
    const result = validateAuthForm({ email: ' user+tag@example.com ', password }, 'sign-in')
    assert.deepEqual(result.errors, {})
    assert.equal(result.normalizedValues.email, 'user+tag@example.com')
    assert.equal(result.normalizedValues.password, password)
  }
  const errors = validateAuthForm({ email: 'bad email', password: '' }, 'sign-in').errors
  assert.deepEqual(Object.keys(errors), ['email', 'password'])
  assert.deepEqual(validateAuthForm({
    email: 'user@example.com', password: 'old', name: '<invalid>', phone: 'bad', confirmPassword: 'different',
  }, 'sign-in').errors, {})
})
