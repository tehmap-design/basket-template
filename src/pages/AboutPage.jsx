import React from 'react'
import { Link } from 'react-router-dom'
import './about.css'

/**
 * Знакомит посетителя с ассортиментом магазина.
 * @returns {import('react').ReactElement} Страница «О магазине».
 */
export default function AboutPage() {
  return (
    <main className="catalog about-page">
      <h1>О магазине</h1>
      <section className="about-card" aria-labelledby="about-assortment">
        <h2 id="about-assortment">Товары для дома на каждый день</h2>
        <p>В нашем каталоге собраны предметы для кухни, гостиной и рабочего уголка. Здесь есть керамическая посуда, домашний текстиль, настольное освещение и декор.</p>
        <p>Откройте карточку товара, чтобы рассмотреть фото, узнать характеристики и прочитать рекомендации по уходу. Понравившиеся товары можно добавить в корзину.</p>
        <Link className="about-catalog-link" to="/">Посмотреть товары</Link>
      </section>
    </main>
  )
}
