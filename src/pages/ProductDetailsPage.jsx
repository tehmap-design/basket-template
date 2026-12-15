import React from 'react'
import { Link, useParams } from 'react-router-dom'
import Stepper from '../components/ui/Stepper.jsx'
import ProductsStatus from '../components/ui/ProductsStatus.jsx'
import { priceFormatter } from '../prices.js'
import './product-details.css'

/**
 * Показывает описание, характеристики и количество выбранного товара.
 * @param {object} props Свойства страницы.
 * @param {Array<object>} props.products Товары из Firestore.
 * @param {'loading' | 'ready' | 'error'} props.status Состояние загрузки.
 * @param {string | null} props.error Сообщение об ошибке.
 * @param {() => void} props.onRetry Повторяет загрузку.
 * @param {Record<string, number>} props.cart Количество товаров по идентификаторам.
 * @param {(id: string) => void} props.onAdd Добавляет единицу товара.
 * @param {(id: string) => void} props.onDecrease Уменьшает количество на единицу.
 * @returns {import('react').ReactElement} Страница товара.
 */
export default function ProductDetailsPage({ products, status, error, onRetry, cart, onAdd, onDecrease }) {
  const { productId } = useParams()

  if (status !== 'ready') {
    return (
      <main className="catalog details-page">
        <Link className="details-back" to="/">← Все товары</Link>
        <ProductsStatus status={status} error={error} onRetry={onRetry} />
      </main>
    )
  }

  const product = products.find(item => item.id === productId)

  if (!product) {
    return (
      <main className="catalog">
        <h1>Товар не найден</h1>
        <Link to="/">Вернуться к товарам</Link>
      </main>
    )
  }

  return (
    <main className="catalog details-page">
      <Link className="details-back" to="/">← Все товары</Link>
      <article className="details-card">
        <img className="details-image" src={product.image} alt={product.name} />
        <div className="details-body">
          <h1>{product.name}</h1>
          <p>{product.details}</p>
          <div className="prices">
            <strong aria-label="Текущая цена">{priceFormatter.format(product.price)}</strong>
            {product.previousPrice > product.price && (
              <del aria-label="Предыдущая цена">{priceFormatter.format(product.previousPrice)}</del>
            )}
          </div>
          <Stepper
            productName={product.name}
            quantity={cart[product.id] ?? 0}
            onAdd={() => onAdd(product.id)}
            onDecrease={() => onDecrease(product.id)}
          />
          <h2>Характеристики</h2>
          <dl>
            {Object.entries(product.specifications).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <h2>Уход и использование</h2>
          <p>{product.care}</p>
        </div>
      </article>
    </main>
  )
}
