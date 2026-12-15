import React from 'react'

const priceFormatter = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  maximumFractionDigits: 0,
})

/**
 * @typedef {object} Product
 * @property {string} id Уникальный идентификатор товара.
 * @property {string} name Название товара.
 * @property {string} description Краткое описание товара.
 * @property {number} price Текущая цена в рублях.
 * @property {number} previousPrice Предыдущая цена в рублях.
 * @property {string} image URL фотографии товара.
 */

/**
 * Показывает товар, его цены и кнопку добавления в корзину.
 *
 * @param {object} props Свойства карточки.
 * @param {Product} props.product Данные товара.
 * @param {number} props.quantity Количество единиц товара в корзине.
 * @param {() => void} props.onAdd Добавляет одну единицу товара.
 * @returns {import('react').ReactElement} Карточка товара.
 */
export default function ProductCard({ product, quantity, onAdd }) {
  return (
    <article className="product-card">
      <img className="product-image" src={product.image} alt={product.name} />
      <div className="product-body">
        <h2>{product.name}</h2>
        <p>{product.description}</p>
        <div className="prices">
          <strong aria-label="Текущая цена">{priceFormatter.format(product.price)}</strong>
          <del aria-label="Предыдущая цена">{priceFormatter.format(product.previousPrice)}</del>
        </div>
        <button type="button" onClick={onAdd} aria-label={`Добавить в корзину: ${product.name}`}>
          <span aria-live="polite">
            {quantity ? `В корзине · ${quantity}` : 'В корзину'}
          </span>
          <span aria-hidden="true">+</span>
        </button>
      </div>
    </article>
  )
}
