import React from 'react'
import './stepper.css'

/**
 * Показывает количество товара и позволяет менять его на одну единицу.
 * @param {object} props Свойства счётчика.
 * @param {string} props.productName Название товара для озвучивания кнопок.
 * @param {number} props.quantity Текущее количество.
 * @param {() => void} props.onAdd Добавляет единицу товара.
 * @param {() => void} props.onDecrease Уменьшает количество на единицу.
 * @returns {import('react').ReactElement} Счётчик товара.
 */
export default function Stepper({ productName, quantity, onAdd, onDecrease }) {
  // При нуле уменьшать количество уже нельзя.
  const canDecrease = quantity > 0

  return (
    <div className="quantity-stepper" role="group" aria-label={`Количество: ${productName}`}>
      <button type="button" onClick={onDecrease} disabled={!canDecrease}
        aria-label={`Уменьшить количество: ${productName}`}>−</button>
      <output>{quantity}</output>
      <button type="button" onClick={onAdd}
        aria-label={`Добавить в корзину: ${productName}`}>+</button>
    </div>
  )
}
