import React from 'react'
import ProductCard from '../components/ui/ProductCard.jsx'
import { products } from '../products.js'
import './catalog.css'

/**
 * Показывает каталог и кнопки добавления товаров.
 * @param {object} props Свойства страницы.
 * @param {Record<string, number>} props.cart Количество товаров по идентификаторам.
 * @param {(id: string) => void} props.onAdd Добавляет единицу товара.
 * @param {(id: string) => void} props.onDecrease Уменьшает количество товара.
 * @returns {import('react').ReactElement} Страница каталога.
 */
export default function CatalogPage({ cart, onAdd, onDecrease }) {
  return (
    <main className="catalog" id="catalog">
      <h1>Товары для дома</h1>
      <div className="product-grid">
        {products.map(product => (
          <ProductCard
            key={product.id}
            product={product}
            quantity={cart[product.id] ?? 0}
            onAdd={() => onAdd(product.id)}
            onDecrease={() => onDecrease(product.id)}
          />
        ))}
      </div>
    </main>
  )
}
