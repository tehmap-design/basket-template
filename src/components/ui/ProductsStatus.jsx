import React from 'react'
import './products-status.css'

/**
 * Показывает ожидание загрузки каталога или ошибку с возможностью повторить запрос.
 * @param {object} props Свойства состояния.
 * @param {'loading' | 'error'} props.status Состояние запроса товаров.
 * @param {string | null} props.error Сообщение об ошибке.
 * @param {() => void} props.onRetry Повторяет загрузку с сервера.
 * @returns {import('react').ReactElement} Состояние загрузки товаров.
 */
export default function ProductsStatus({ status, error, onRetry }) {
  const loading = status === 'loading'

  return (
    <section className="products-status" aria-busy={loading}>
      <div role={loading ? 'status' : 'alert'}>
        <h2>{loading ? 'Загружаем товары…' : 'Не удалось загрузить товары'}</h2>
        <p>{loading ? 'Подготавливаем каталог для вас.' : error}</p>
      </div>
      {!loading && <button type="button" onClick={onRetry}>Повторить загрузку</button>}
    </section>
  )
}
