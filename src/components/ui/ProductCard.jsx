import React from 'react'
import { Link } from 'react-router-dom'
import Stepper from './Stepper.jsx'

import { priceFormatter } from '../../prices.js'

/**
 * @typedef {object} Product
 * @property {string} id Уникальный идентификатор товара.
 * @property {string} name Название товара.
 * @property {string} description Краткое описание товара.
 * @property {number} price Текущая цена в рублях.
 * @property {number} [previousPrice] Предыдущая цена в рублях.
 * @property {string} image URL фотографии товара.
 */

/**
 * Показывает товар, его цены и счётчик количества.
 *
 * @param {object} props Свойства карточки.
 * @param {Product} props.product Данные товара.
 * @param {number} props.quantity Количество единиц товара в корзине.
 * @param {() => void} props.onAdd Добавляет одну единицу товара.
 * @param {() => void} props.onDecrease Уменьшает количество на единицу.
 * @returns {import('react').ReactElement} Карточка товара.
 */
export default function ProductCard({ product, quantity, onAdd, onDecrease }) {
  return (
    <article className="product-card">
      <img className="product-image" src={product.image} alt={product.name} />
      <div className="product-body">
        <h2><Link className="product-details-link" to={`/products/${product.id}`}>{product.name}</Link></h2>
        <p>{product.description}</p>
        <div className="prices">
          <strong aria-label="Текущая цена">{priceFormatter.format(product.price)}</strong>
          {product.previousPrice > product.price && (
            <del aria-label="Предыдущая цена">{priceFormatter.format(product.previousPrice)}</del>
          )}
        </div>
        <Stepper
          productName={product.name}
          quantity={quantity}
          onAdd={onAdd}
          onDecrease={onDecrease}
        />
      </div>
    </article>
  )
}
