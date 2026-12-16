import React, { useEffect, useId, useRef, useState } from 'react'
import { validateAuthForm } from '../../utils/authValidation.js'
import './auth-modal.css'

/**
 * Показывает форму входа или регистрации без отправки и сохранения данных.
 * @param {object} props Свойства окна.
 * @param {'sign-in' | 'sign-up'} props.mode Режим формы.
 * @param {() => void} props.onClose Закрывает окно.
 * @param {() => void} props.onRegistrationSuccess Завершает демонстрационную регистрацию без передачи данных.
 * @returns {import('react').ReactElement} Модальное окно с формой.
 */
export default function AuthModal({ mode, onClose, onRegistrationSuccess }) {
  const id = useId()
  const dialogRef = useRef(null)
  const firstFieldRef = useRef(null)
  const isSignUp = mode === 'sign-up'
  const title = isSignUp ? 'Регистрация' : 'Вход'
  const [values, setValues] = useState({ name: '', phone: '', email: '', password: '', confirmPassword: '' })
  const [touched, setTouched] = useState({})
  const [checked, setChecked] = useState(false)
  const [result, setResult] = useState(null)
  const { errors, normalizedValues } = validateAuthForm(values, mode)
  const fields = [
    ...(isSignUp ? [
      { name: 'name', label: 'Имя', type: 'text', autoComplete: 'name', placeholder: 'Как к вам обращаться', help: 'До 80 символов. Буквы, пробелы, дефис или апостроф.' },
      { name: 'phone', label: 'Телефон', type: 'tel', autoComplete: 'tel', placeholder: '+7 (999) 123-45-67', help: 'Номер с кодом страны. Для России можно начать с 8.' },
    ] : []),
    { name: 'email', label: 'Электронная почта', type: 'email', autoComplete: 'email', placeholder: 'you@example.com', wide: true },
    { name: 'password', label: 'Пароль', type: 'password', autoComplete: isSignUp ? 'new-password' : 'current-password', placeholder: isSignUp ? 'Придумайте пароль' : 'Введите пароль', help: isSignUp ? 'От 8 до 128 символов. Можно использовать пробелы внутри пароля.' : null },
    ...(isSignUp ? [
      { name: 'confirmPassword', label: 'Подтверждение пароля', type: 'password', autoComplete: 'new-password', placeholder: 'Повторите пароль' },
    ] : []),
  ]

  useEffect(() => {
    const dialog = dialogRef.current
    const opener = document.activeElement
    const previousOverflow = document.body.style.overflow

    dialog.showModal()
    firstFieldRef.current.focus()
    document.body.style.overflow = 'hidden'

    return () => {
      dialog.close()
      document.body.style.overflow = previousOverflow
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  function changeField(event) {
    const { name, value } = event.target
    setValues(current => ({ ...current, [name]: value }))
    setResult(null)
  }

  function checkForm(event) {
    event.preventDefault()
    setChecked(true)
    const firstInvalid = fields.find(field => errors[field.name])

    if (firstInvalid) {
      setResult('invalid')
      const control = event.currentTarget.elements.namedItem(firstInvalid.name)
      // Дожидаемся появления aria-describedby и текста ошибки в DOM.
      window.requestAnimationFrame(() => { if (control.isConnected) control.focus() })
      return
    }

    setValues(normalizedValues)
    if (isSignUp) {
      onRegistrationSuccess()
      return
    }
    setResult('valid')
  }

  function closeWithKeyboard(event) {
    event.preventDefault()
    onClose()
  }

  function keepFocusInside(event) {
    if (event.key !== 'Tab') return
    const controls = event.currentTarget.querySelectorAll('button:not(:disabled), input:not(:disabled)')
    const first = controls[0]
    const last = controls[controls.length - 1]

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  function closeOnBackdrop(event) {
    if (event.target !== event.currentTarget) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const outside = event.clientX < bounds.left || event.clientX > bounds.right
      || event.clientY < bounds.top || event.clientY > bounds.bottom
    if (outside) onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      className={`auth-modal${isSignUp ? ' auth-modal-sign-up' : ''}`}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description ${id}-notice`}
      onCancel={closeWithKeyboard}
      onKeyDown={keepFocusInside}
      onClick={closeOnBackdrop}
    >
      <button className="auth-modal-close" type="button" aria-label="Закрыть окно" onClick={onClose}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
      <h2 id={`${id}-title`}>{title}</h2>
      <p className="auth-modal-description" id={`${id}-description`}>
        {isSignUp ? 'Заполните данные для регистрации.' : 'Укажите электронную почту и пароль.'}
        <span className="auth-modal-required-note">* — обязательные поля.</span>
      </p>
      <form className="auth-modal-form" noValidate onSubmit={checkForm}>
        {fields.map((field, index) => {
          const error = (checked || touched[field.name]) ? errors[field.name] : null
          const describedBy = [field.help && `${id}-${field.name}-help`, error && `${id}-${field.name}-error`]
            .filter(Boolean).join(' ') || undefined

          return (
            <div className={`auth-modal-field${field.wide ? ' auth-modal-field-wide' : ''}`} key={field.name}>
              <label htmlFor={`${id}-${field.name}`}>
                {field.label}<span className="auth-modal-required" aria-hidden="true">*</span>
              </label>
              <input
                ref={index === 0 ? firstFieldRef : undefined}
                id={`${id}-${field.name}`}
                name={field.name}
                type={field.type}
                autoComplete={field.autoComplete}
                inputMode={field.type === 'tel' ? 'tel' : undefined}
                placeholder={field.placeholder}
                autoCapitalize={field.name === 'name' ? 'words' : 'none'}
                spellCheck={false}
                value={values[field.name]}
                onChange={changeField}
                onBlur={() => setTouched(current => ({ ...current, [field.name]: true }))}
                aria-invalid={Boolean(error) || undefined}
                aria-describedby={describedBy}
                required
              />
              {field.help && <p className="auth-modal-help" id={`${id}-${field.name}-help`}>{field.help}</p>}
              {error && <p className="auth-modal-error" id={`${id}-${field.name}-error`}>{error}</p>}
            </div>
          )
        })}
        {result && (
          <p
            className={`auth-modal-feedback ${result === 'valid' ? 'auth-modal-feedback-success' : 'auth-modal-error'}`}
            role="status"
          >
            {result === 'valid' ? 'Все поля заполнены корректно. Данные не отправлены.' : 'Проверьте выделенные поля.'}
          </p>
        )}
        <p className="auth-modal-notice" id={`${id}-notice`}>
          {isSignUp ? 'Демонстрационная регистрация: данные не отправляются в Firebase.' : 'Данные из этой формы пока не отправляются.'}
        </p>
        <div className="auth-modal-actions">
          <button className="auth-modal-cancel" type="button" onClick={onClose}>Отмена</button>
          <button className="auth-modal-submit" type="submit">
            {isSignUp ? 'Зарегистрироваться' : 'Проверить данные'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
