import React, { useEffect, useId, useRef } from 'react'
import './auth-modal.css'

/**
 * Показывает форму входа или регистрации без отправки и сохранения данных.
 * @param {object} props Свойства окна.
 * @param {'sign-in' | 'sign-up'} props.mode Режим формы.
 * @param {() => void} props.onClose Закрывает окно.
 * @returns {import('react').ReactElement} Модальное окно с формой.
 */
export default function AuthModal({ mode, onClose }) {
  const id = useId()
  const dialogRef = useRef(null)
  const emailRef = useRef(null)
  const isSignUp = mode === 'sign-up'
  const title = isSignUp ? 'Регистрация' : 'Вход'

  useEffect(() => {
    const dialog = dialogRef.current
    const opener = document.activeElement
    const previousOverflow = document.body.style.overflow

    dialog.showModal()
    emailRef.current.focus()
    document.body.style.overflow = 'hidden'

    return () => {
      dialog.close()
      document.body.style.overflow = previousOverflow
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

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
      className="auth-modal"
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
        Укажите электронную почту и пароль.
      </p>
      <form className="auth-modal-form" onSubmit={event => event.preventDefault()}>
        <div className="auth-modal-field">
          <label htmlFor={`${id}-email`}>Электронная почта</label>
          <input
            ref={emailRef}
            id={`${id}-email`}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            autoCapitalize="none"
            spellCheck={false}
            required
          />
        </div>
        <div className="auth-modal-field">
          <label htmlFor={`${id}-password`}>Пароль</label>
          <input
            id={`${id}-password`}
            type="password"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            placeholder={isSignUp ? 'Придумайте пароль' : 'Введите пароль'}
            required
          />
        </div>
        <p className="auth-modal-notice" id={`${id}-notice`}>
          Вход и регистрация скоро будут доступны.
        </p>
        <div className="auth-modal-actions">
          <button className="auth-modal-cancel" type="button" onClick={onClose}>Отмена</button>
          <button className="auth-modal-submit" type="submit" disabled>
            {isSignUp ? 'Зарегистрироваться' : 'Войти'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
