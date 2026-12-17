import React, { useEffect, useId, useRef, useState } from 'react'
import { validateAuthForm } from '../../utils/authValidation.js'
import { useAuthStore } from '../../store/authStore.js'
import PasswordInput from './PasswordInput.jsx'
import './auth-modal.css'

/**
 * Показывает вход через Google/GitHub и демонстрационные формы с локальной валидацией.
 * @param {object} props Свойства окна.
 * @param {'sign-in' | 'sign-up'} props.mode Режим формы.
 * @param {() => void} props.onClose Закрывает окно.
 * @param {() => void} props.onRegistrationSuccess Завершает демонстрационную регистрацию без передачи данных.
 * @param {() => void} props.onSignInSuccess Закрывает окно после успешного входа через провайдера.
 * @returns {import('react').ReactElement} Модальное окно с формой.
 */
export default function AuthModal({ mode, onClose, onRegistrationSuccess, onSignInSuccess }) {
  const id = useId()
  const dialogRef = useRef(null)
  const firstFieldRef = useRef(null)
  const googleProviderRef = useRef(null)
  const linkGitHubRef = useRef(null)
  const isSignUp = mode === 'sign-up'
  const title = isSignUp ? 'Регистрация' : 'Вход'
  const [values, setValues] = useState({ name: '', phone: '', email: '', password: '', confirmPassword: '' })
  const [touched, setTouched] = useState({})
  const [checked, setChecked] = useState(false)
  const [result, setResult] = useState(null)
  const signInWithGoogle = useAuthStore(state => state.signInWithGoogle)
  const signInWithGitHub = useAuthStore(state => state.signInWithGitHub)
  const linkGitHub = useAuthStore(state => state.linkGitHub)
  const githubLinkRequired = useAuthStore(state => state.githubLinkRequired)
  const githubLinkConfirmed = useAuthStore(state => state.githubLinkConfirmed)
  const clearGitHubLink = useAuthStore(state => state.clearGitHubLink)
  const user = useAuthStore(state => state.user)
  const pendingAction = useAuthStore(state => state.pendingAction)
  const authError = useAuthStore(state => state.error)
  const busy = pendingAction !== null
  const linkReady = githubLinkRequired && githubLinkConfirmed && Boolean(user)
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
    const initialFocus = firstFieldRef.current ?? googleProviderRef.current ?? linkGitHubRef.current
    initialFocus?.focus()
    document.body.style.overflow = 'hidden'

    return () => {
      dialog.close()
      document.body.style.overflow = previousOverflow
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  useEffect(() => {
    if (githubLinkRequired) (linkReady ? linkGitHubRef : googleProviderRef).current?.focus()
  }, [githubLinkRequired, linkReady])

  function closeModal() {
    // Уже подтверждённый запрос связывания нельзя отменить закрытием интерфейса.
    if (pendingAction === 'link-github') return
    clearGitHubLink()
    if (user) onSignInSuccess()
    else onClose()
  }

  function changeField(event) {
    const { name, value } = event.target
    setValues(current => ({ ...current, [name]: value }))
    setResult(null)
  }

  function checkForm(event) {
    event.preventDefault()
    if (busy) return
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

  async function handleProviderSignIn(signIn) {
    // Popup запускается непосредственно из клика; SDK и обработка ошибок находятся в store.
    const success = await signIn()
    if (!success) return
    if (useAuthStore.getState().githubLinkRequired) {
      // Подтверждение Google и привязка GitHub выполняются отдельными явными кликами.
      return
    }
    onSignInSuccess()
  }

  function closeWithKeyboard(event) {
    event.preventDefault()
    closeModal()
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
    if (outside) closeModal()
  }

  return (
    <dialog
      ref={dialogRef}
      className={`auth-modal${isSignUp ? ' auth-modal-sign-up' : ''}`}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description ${id}-${githubLinkRequired ? 'link-notice' : 'notice'}`}
      onCancel={closeWithKeyboard}
      onKeyDown={keepFocusInside}
      onClick={closeOnBackdrop}
    >
      <button className="auth-modal-close" type="button" aria-label="Закрыть окно" onClick={closeModal} disabled={pendingAction === 'link-github'}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
      <h2 id={`${id}-title`}>{title}</h2>
      <p className="auth-modal-description" id={`${id}-description`}>
        {isSignUp ? 'Используйте аккаунт Google или GitHub либо заполните демонстрационную форму.' : 'Войдите с помощью аккаунта Google или GitHub.'}
      </p>
      {githubLinkRequired && (
        <p className="auth-modal-link-notice" id={`${id}-link-notice`} role="status">
          {linkReady ? (
            <>Подтверждён аккаунт {user.email || user.displayName || 'Google'}. Нажмите «Связать GitHub и войти», чтобы добавить GitHub как ещё один способ входа в этот аккаунт.</>
          ) : (
            <>Эта почта уже используется. Чтобы добавить вход через GitHub, сначала подтвердите свой существующий аккаунт через Google.</>
          )}
        </p>
      )}
      <div className="auth-modal-providers">
        {!linkReady && <button ref={googleProviderRef} className="auth-modal-provider" type="button" onClick={() => handleProviderSignIn(signInWithGoogle)} disabled={busy} aria-busy={pendingAction === 'google'}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.9-1.75 2.98-4.33 2.98-7.36Z" />
            <path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.24-2.51c-.9.6-2.05.97-3.38.97-2.6 0-4.8-1.76-5.59-4.13H3.07v2.59A10 10 0 0 0 12 22Z" />
            <path fill="#FBBC05" d="M6.41 13.92a6 6 0 0 1 0-3.84V7.49H3.07a10 10 0 0 0 0 9.02l3.34-2.59Z" />
            <path fill="#EA4335" d="M12 5.95c1.47 0 2.79.51 3.83 1.51l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.93 5.49l3.34 2.59C7.2 7.71 9.4 5.95 12 5.95Z" />
          </svg>
          {pendingAction === 'google' ? 'Ожидание Google…' : githubLinkRequired ? 'Подтвердить через Google' : 'Войти через Google'}
        </button>}
        {(!githubLinkRequired || linkReady) && <button ref={linkReady ? linkGitHubRef : undefined} className="auth-modal-provider" type="button" onClick={() => handleProviderSignIn(linkReady ? linkGitHub : signInWithGitHub)} disabled={busy} aria-busy={pendingAction === 'github' || pendingAction === 'link-github'}>
          <svg width="20" height="20" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.65 7.65 0 0 1 8 3.86c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
          </svg>
          {pendingAction === 'github' || pendingAction === 'link-github' ? 'Ожидание GitHub…' : linkReady ? 'Связать GitHub и войти' : 'Войти через GitHub'}
        </button>}
        {githubLinkRequired && <button className="auth-modal-cancel auth-modal-link-cancel" type="button" onClick={closeModal} disabled={busy}>Отменить связывание</button>}
      </div>
      {authError && <p className="auth-modal-provider-error auth-modal-error" role="alert">{authError}</p>}
      {!githubLinkRequired && <>
      <p className="auth-modal-divider">Демонстрационная форма</p>
      <p className="auth-modal-required-note">* — обязательные поля.</p>
      <form className="auth-modal-form" noValidate onSubmit={checkForm} aria-busy={busy}>
        {fields.map((field, index) => {
          const FieldInput = field.type === 'password' ? PasswordInput : 'input'
          const error = (checked || touched[field.name]) ? errors[field.name] : null
          const describedBy = [field.help && `${id}-${field.name}-help`, error && `${id}-${field.name}-error`]
            .filter(Boolean).join(' ') || undefined

          return (
            <div className={`auth-modal-field${field.wide ? ' auth-modal-field-wide' : ''}`} key={field.name}>
              <label htmlFor={`${id}-${field.name}`}>
                {field.label}<span className="auth-modal-required" aria-hidden="true">*</span>
              </label>
              <FieldInput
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
                disabled={busy}
                {...(field.type === 'password' ? { visibilityLabel: field.label.toLocaleLowerCase('ru-RU') } : {})}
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
          <button className="auth-modal-cancel" type="button" onClick={closeModal}>Отмена</button>
          <button className="auth-modal-submit" type="submit" disabled={busy}>
            {isSignUp ? 'Зарегистрироваться' : 'Проверить данные'}
          </button>
        </div>
      </form>
      </>}
    </dialog>
  )
}
