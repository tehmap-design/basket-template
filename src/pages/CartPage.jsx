import React from 'react'
import { Link } from 'react-router-dom'
import Stepper from '../components/ui/Stepper.jsx'
import ProductsStatus from '../components/ui/ProductsStatus.jsx'
import { priceFormatter } from '../prices.js'
import './cart.css'

/**
 * Показывает товары, их количество и общую стоимость.
 * @param {object} props Свойства страницы.
 * @param {Array<object>} props.products Товары из Firestore.
 * @param {'loading' | 'ready' | 'error'} props.status Состояние загрузки.
 * @param {string | null} props.error Сообщение об ошибке.
 * @param {() => void} props.onRetry Повторяет загрузку.
 * @param {Record<string, number>} props.cart Количество товаров по идентификаторам.
 * @param {(id: string) => void} props.onAdd Добавляет единицу товара.
 * @param {(id: string) => void} props.onDecrease Уменьшает количество товара.
 * @returns {import('react').ReactElement} Страница корзины.
 */
export default function CartPage({ products, status, error, onRetry, cart, onAdd, onDecrease }) {
  const selected = products.filter(product => cart[product.id] > 0)
  const total = selected.reduce((sum, product) => sum + product.price * cart[product.id], 0)

  return (
    <main className="catalog cart-page">
      <h1>Корзина товаров</h1>
      {status !== 'ready' ? (
        <ProductsStatus status={status} error={error} onRetry={onRetry} />
      ) : selected.length > 0 ? (
        <>
          <ul className="cart-list">
            {selected.map(product => (
              <li key={product.id}>
                <img src={product.image} alt="" />
                <div>
                  <h2>{product.name}</h2>
                  <p>{priceFormatter.format(product.price)} за шт.</p>
                  <Stepper
                    productName={product.name}
                    quantity={cart[product.id]}
                    onAdd={() => onAdd(product.id)}
                    onDecrease={() => onDecrease(product.id)}
                  />
                </div>
                <strong>{priceFormatter.format(product.price * cart[product.id])}</strong>
              </li>
            ))}
          </ul>
          <p className="cart-total">Итого <strong>{priceFormatter.format(total)}</strong></p>
        </>
      ) : <p>Корзина пока пуста.</p>}
      <Link className="cart-back" to="/">Вернуться на главную</Link>
    </main>
  )
}
