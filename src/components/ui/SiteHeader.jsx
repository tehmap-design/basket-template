import React, { useEffect, useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'
import AuthModal from './AuthModal.jsx'
import ConfirmationDialog from './ConfirmationDialog.jsx'
import { useAuthStore } from '../../store/authStore.js'
import './site-header.css'

const menuItems = [
  { to: '/', label: 'Главная', end: true },
  { to: '/about', label: 'О магазине', end: true },
]

/**
 * Показывает меню, кнопки входа и регистрации и количество товаров в корзине.
 * @param {object} props Свойства шапки.
 * @param {number} props.cartQuantity Общее количество единиц в корзине.
 * @returns {import('react').ReactElement} Шапка сайта.
 */
export default function SiteHeader({ cartQuantity }) {
  const [authMode, setAuthMode] = useState(null)
  const [logoutConfirmationOpen, setLogoutConfirmationOpen] = useState(false)
  const signedIn = useAuthStore(state => Boolean(state.user) || state.demoRegistered)
  const authReady = useAuthStore(state => state.authReady)
  const initializeAuth = useAuthStore(state => state.initializeAuth)
  const pendingAction = useAuthStore(state => state.pendingAction)
  const error = useAuthStore(state => state.error)
  const clearError = useAuthStore(state => state.clearError)
  const completeDemoRegistration = useAuthStore(state => state.completeDemoRegistration)
  const logout = useAuthStore(state => state.logout)
  const logoutRef = useRef(null)
  const signInRef = useRef(null)

  // Firebase восстанавливает настоящую сессию; cleanup снимает подписку при размонтировании.
  useEffect(() => initializeAuth(), [initializeAuth])

  function openAuth(mode) {
    clearError()
    setLogoutConfirmationOpen(false)
    setAuthMode(mode)
  }

  function handleAuthSuccess() {
    // Авторизация выполняется в store; компонент управляет только окном и фокусом.
    setLogoutConfirmationOpen(false)
    setAuthMode(null)
    window.requestAnimationFrame(() => logoutRef.current?.focus())
  }

  function handleRegistrationSuccess() {
    completeDemoRegistration()
    handleAuthSuccess()
  }

  async function confirmLogout() {
    // При ошибке Firebase сохраняем окно и сессию, чтобы можно было повторить выход.
    const success = await logout()
    if (!success) return
    setLogoutConfirmationOpen(false)
    window.requestAnimationFrame(() => signInRef.current?.focus())
  }

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <nav className="site-menu" aria-label="Основное меню">
          {menuItems.map(({ to, label, end }) => (
            <NavLink key={to} to={to} end={end}>{label}</NavLink>
          ))}
        </nav>

        <div className="header-actions">
          {!authReady ? (
            <button className="header-auth-button header-logout" type="button" disabled>
              Проверка входа…
            </button>
          ) : signedIn ? (
            <button
              ref={logoutRef}
              className="header-auth-button header-auth-primary header-logout"
              type="button"
              aria-haspopup="dialog"
              onClick={() => { clearError(); setLogoutConfirmationOpen(true) }}
            >
              Выйти
            </button>
          ) : (
            <>
              <button
                ref={signInRef}
                className="header-auth-button"
                type="button"
                aria-haspopup="dialog"
                onClick={() => openAuth('sign-in')}
              >
                Войти
              </button>
              <button
                className="header-auth-button header-auth-primary"
                type="button"
                aria-haspopup="dialog"
                onClick={() => openAuth('sign-up')}
              >
                Зарегистрироваться
              </button>
            </>
          )}
          <NavLink
            className="header-cart"
            to="/cart"
            aria-label={`Корзина. Количество товаров: ${cartQuantity}`}
          >
            <span className="header-cart-icon" aria-hidden="true">&#128722;</span>
            <span className="header-cart-count" aria-hidden="true">{cartQuantity}</span>
          </NavLink>
        </div>
      </div>
      {authMode && (
        <AuthModal
          mode={authMode}
          onClose={() => setAuthMode(null)}
          onRegistrationSuccess={handleRegistrationSuccess}
          onSignInSuccess={handleAuthSuccess}
        />
      )}
      {logoutConfirmationOpen && signedIn && (
        <ConfirmationDialog
          title="Подтвердите выход"
          message="Вы действительно хотите выйти из системы?"
          confirmLabel={pendingAction === 'logout' ? 'Выход…' : 'Выйти'}
          busy={pendingAction === 'logout'}
          error={error}
          onConfirm={confirmLogout}
          onCancel={() => { clearError(); setLogoutConfirmationOpen(false) }}
        />
      )}
    </header>
  )
}
