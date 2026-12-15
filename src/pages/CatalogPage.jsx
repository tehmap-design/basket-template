import React from 'react'
import ProductCard from '../components/ui/ProductCard.jsx'
import ProductsStatus from '../components/ui/ProductsStatus.jsx'
import winterSnowmen from '../assets/winter-snowmen.svg'
import './catalog.css'
import './catalog-home.css'

/**
 * Показывает каталог и кнопки добавления товаров.
 * @param {object} props Свойства страницы.
 * @param {Array<object>} props.products Товары из Firestore.
 * @param {'loading' | 'ready' | 'error'} props.status Состояние загрузки.
 * @param {string | null} props.error Сообщение об ошибке.
 * @param {() => void} props.onRetry Повторяет загрузку.
 * @param {Record<string, number>} props.cart Количество товаров по идентификаторам.
 * @param {(id: string) => void} props.onAdd Добавляет единицу товара.
 * @param {(id: string) => void} props.onDecrease Уменьшает количество товара.
 * @returns {import('react').ReactElement} Страница каталога.
 */
export default function CatalogPage({ products, status, error, onRetry, cart, onAdd, onDecrease }) {
  return (
    <main className="catalog-home" id="catalog">
      <div className="catalog catalog-home-inner">
        <div className="catalog-home-intro">
          <h1>Товары для дома</h1>
          <img className="catalog-home-snowmen" src={winterSnowmen} alt="" aria-hidden="true" />
        </div>
        {status !== 'ready' ? (
          <ProductsStatus status={status} error={error} onRetry={onRetry} />
        ) : products.length === 0 ? (
          <section className="products-status"><p>В каталоге пока нет товаров.</p></section>
        ) : <div className="product-grid">
          {products.map(product => (
            <ProductCard
              key={product.id}
              product={product}
              quantity={cart[product.id] ?? 0}
              onAdd={() => onAdd(product.id)}
              onDecrease={() => onDecrease(product.id)}
            />
          ))}
        </div>}
      </div>
    </main>
  )
}
