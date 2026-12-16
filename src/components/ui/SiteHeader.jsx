import React, { useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'
import AuthModal from './AuthModal.jsx'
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
  const demoRegistered = useAuthStore(state => state.demoRegistered)
  const completeDemoRegistration = useAuthStore(state => state.completeDemoRegistration)
  const logout = useAuthStore(state => state.logout)
  const logoutRef = useRef(null)
  const signInRef = useRef(null)

  function handleRegistrationSuccess() {
    // Хранилище управляет деморегистрацией; здесь остаются закрытие окна и перевод фокуса.
    completeDemoRegistration()
    setAuthMode(null)
    window.requestAnimationFrame(() => logoutRef.current?.focus())
  }

  function handleLogout() {
    logout()
    // После замены кнопок возвращаем фокус на доступное действие входа.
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
          {demoRegistered ? (
            <button
              ref={logoutRef}
              className="header-auth-button header-auth-primary header-logout"
              type="button"
              onClick={handleLogout}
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
                onClick={() => setAuthMode('sign-in')}
              >
                Войти
              </button>
              <button
                className="header-auth-button header-auth-primary"
                type="button"
                aria-haspopup="dialog"
                onClick={() => setAuthMode('sign-up')}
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
        />
      )}
    </header>
  )
}
