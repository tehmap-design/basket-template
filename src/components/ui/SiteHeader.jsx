import React from 'react'
import { NavLink } from 'react-router-dom'
import './site-header.css'

const menuItems = [
  { to: '/', label: 'Главная', end: true },
  { to: '/about', label: 'О магазине', end: true },
]

/**
 * Показывает меню сайта и общее количество товаров в корзине.
 * @param {object} props Свойства шапки.
 * @param {number} props.cartQuantity Общее количество единиц в корзине.
 * @returns {import('react').ReactElement} Шапка сайта.
 */
export default function SiteHeader({ cartQuantity }) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <nav className="site-menu" aria-label="Основное меню">
          {menuItems.map(({ to, label, end }) => (
            <NavLink key={to} to={to} end={end}>{label}</NavLink>
          ))}
        </nav>

        <NavLink
          className="header-cart"
          to="/cart"
          aria-label={`Корзина. Количество товаров: ${cartQuantity}`}
        >
          <span className="header-cart-icon" aria-hidden="true">&#128722;</span>
          <span className="header-cart-count" aria-hidden="true">{cartQuantity}</span>
        </NavLink>
      </div>
    </header>
  )
}
