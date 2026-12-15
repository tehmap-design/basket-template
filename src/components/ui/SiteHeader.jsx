import React from 'react'
import './site-header.css'

/**
 * Показывает меню каталога и количество товаров в корзине.
 *
 * @param {object} props Свойства шапки.
 * @param {number} props.cartQuantity Общее количество единиц в корзине.
 * @returns {import('react').ReactElement} Шапка сайта.
 */
export default function SiteHeader({ cartQuantity }) {
  return (
    <header className="site-header" id="home">
      <div className="site-header-inner">
        <nav className="site-menu" aria-label="Основное меню">
          <a href="#home">Главная</a>
          <a href="#catalog">Каталог</a>
        </nav>

        <details className="header-cart">
          <summary aria-label={`Корзина. Количество товаров: ${cartQuantity}`}>
            <span className="header-cart-icon" aria-hidden="true">🛒</span>
            <span className="header-cart-count" aria-hidden="true">{cartQuantity}</span>
          </summary>
          <div className="header-cart-panel" aria-live="polite">
            {cartQuantity ? `Товаров в корзине: ${cartQuantity}` : 'Корзина пуста'}
          </div>
        </details>
      </div>
    </header>
  )
}
