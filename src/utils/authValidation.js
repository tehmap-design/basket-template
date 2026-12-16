import { parsePhoneNumberFromString } from 'libphonenumber-js/max'

const fields = ['name', 'email', 'phone', 'password', 'confirmPassword']
const nameCharacters = /^[\p{L}\p{M}\p{Pd}'‘’ ]+$/u
const emailLocalPart = /^[a-z\d!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z\d!#$%&'*+/=?^_`{|}~-]+)*$/i
const domainLabel = /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i
const phoneCharacters = /^\+?[\d().\-\u2010-\u2015\u2212\p{Zs}]+$/u
const controlCharacters = /[\u0000-\u001f\u007f-\u009f]/u

function readValues(values) {
  return Object.fromEntries(fields.map(field => [
    field, typeof values?.[field] === 'string' ? values[field] : '',
  ]))
}

function checkMode(mode) {
  if (mode !== 'sign-in' && mode !== 'sign-up') {
    throw new TypeError('Неизвестный режим формы авторизации.')
  }
}

function checkPhone(rawPhone) {
  const phone = rawPhone.trim()
  if (rawPhone.length > 64 || controlCharacters.test(rawPhone) || !phoneCharacters.test(phone)) {
    return { valid: false, value: phone }
  }

  const input = phone.replace(/[\u2010-\u2015\u2212]/gu, '-').replace(/\p{Zs}/gu, ' ')
  if (!input.startsWith('+')) {
    const digits = input.replace(/[().\- ]/g, '')
    if (!/^(?:\d{10}|[78]\d{10})$/.test(digits)) return { valid: false, value: phone }
  }

  const parsed = parsePhoneNumberFromString(input, { defaultCountry: 'RU', extract: false })
  return parsed?.isValid()
    ? { valid: true, value: parsed.number }
    : { valid: false, value: phone }
}

function isValidEmail(email) {
  if (email.length > 254 || /\s/u.test(email)) return false
  const parts = email.split('@')
  if (parts.length !== 2) return false

  const [localPart, domain] = parts
  if (localPart.length > 64 || !emailLocalPart.test(localPart)) return false

  const labels = domain.split('.')
  if (labels.length < 2 || labels.some(label => !domainLabel.test(label))) return false

  const topLevelDomain = labels[labels.length - 1]
  return /^[a-z]{2,63}$/i.test(topLevelDomain) || /^xn--[a-z\d-]+$/i.test(topLevelDomain)
}

/**
 * Нормализует текстовые поля, сохраняя пароль и его подтверждение без изменений.
 * Некорректный телефон остаётся введённым текстом; корректный приводится к E.164.
 * @param {object} values Значения name, email, phone, password и confirmPassword.
 * @param {'sign-in' | 'sign-up'} mode Режим формы.
 * @returns {Record<string, string>} Нормализованные значения пяти полей.
 */
export function normalizeAuthValues(values, mode = 'sign-in') {
  checkMode(mode)
  const raw = readValues(values)
  return {
    name: raw.name.normalize('NFC').trim().replace(/\s+/gu, ' '),
    email: raw.email.trim(),
    phone: checkPhone(raw.phone).value,
    password: raw.password,
    confirmPassword: raw.confirmPassword,
  }
}

/**
 * Проверяет форму локально. Для входа нужны только почта и непустой пароль.
 * @param {object} values Значения полей формы.
 * @param {'sign-in' | 'sign-up'} mode Режим формы.
 * @returns {{errors: Record<string, string>, normalizedValues: Record<string, string>}} Ошибки и значения.
 */
export function validateAuthForm(values, mode = 'sign-in') {
  const raw = readValues(values)
  const normalizedValues = normalizeAuthValues(raw, mode)
  const errors = {}
  const isSignUp = mode === 'sign-up'

  if (isSignUp) {
    const name = normalizedValues.name
    if (!name) errors.name = 'Укажите имя.'
    else if ([...name].length > 80) errors.name = 'Имя должно содержать не больше 80 символов.'
    else if (!nameCharacters.test(name) || !/\p{L}/u.test(name)) {
      errors.name = 'Используйте буквы, пробелы, дефисы или апострофы.'
    }
  }

  if (!normalizedValues.email) errors.email = 'Укажите электронную почту.'
  else if (!isValidEmail(normalizedValues.email)) errors.email = 'Введите корректный адрес электронной почты.'

  if (isSignUp) {
    if (!raw.phone.trim()) errors.phone = 'Укажите номер телефона.'
    else if (!checkPhone(raw.phone).valid) {
      errors.phone = 'Введите корректный российский номер или международный номер с +.'
    }
  }

  const passwordLength = [...raw.password].length
  if (!raw.password) errors.password = 'Укажите пароль.'
  else if (isSignUp && !/\S/u.test(raw.password)) errors.password = 'Пароль не должен состоять только из пробелов.'
  else if (isSignUp && (passwordLength < 8 || passwordLength > 128)) {
    errors.password = 'Пароль должен содержать от 8 до 128 символов.'
  }

  if (isSignUp) {
    if (!raw.confirmPassword) errors.confirmPassword = 'Повторите пароль.'
    else if (raw.password !== raw.confirmPassword) errors.confirmPassword = 'Пароли не совпадают.'
  }

  return { errors, normalizedValues }
}
