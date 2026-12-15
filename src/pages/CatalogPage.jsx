import React, { useState } from 'react'
import ProductCard from '../components/ui/ProductCard.jsx'
import SiteHeader from '../components/ui/SiteHeader.jsx'
import './catalog.css'

const products = [
  {
    id: 'mug', name: 'Керамическая кружка', description: 'Глазурованная кружка для утреннего кофе.',
    price: 890, previousPrice: 1190,
    image: 'https://store.bluebottlecoffee.jp/cdn/shop/files/240924_bbcj7876_s_700x.jpg?v=1729220122',
  },
  {
    id: 'candle', name: 'Ароматическая свеча', description: 'Мягкий свет для спокойного вечера.',
    price: 1290, previousPrice: 1590,
    image: 'https://candlebliss.com/cdn/shop/files/Print_on_Demand_Candles_Candle_Bliss.png?v=1743975207',
  },
  {
    id: 'vase', name: 'Матовая ваза', description: 'Лаконичная керамическая ваза для сухоцветов.',
    price: 1790, previousPrice: 2290,
    image: 'https://www.einfach-online.de/media/catalog/product/f/a/fa34faa57f844d2efec3888812b77f6e.jpg?height=700&width=700',
  },
  {
    id: 'lamp', name: 'Настольная лампа', description: 'Направленный свет для чтения и работы.',
    price: 3490, previousPrice: 4290,
    image: 'https://medias.maisonsdumonde.com/images/ar_1%3A1%2Cc_pad%2Cf_auto%2Cq_auto%2Cw_732/v1/mkp/M23135984_6/lampara-de-escritorio-led-con-luz-neutra-orientable-27x24x11.jpg',
  },
  {
    id: 'cushion', name: 'Льняная наволочка', description: 'Фактурный лён натурального оттенка.',
    price: 1190, previousPrice: 1590,
    image: 'https://www.landmade.fr/boutique/7441-thickbox_default/housse-de-coussin-65x65-en-lin-lourd-naturel.jpg',
  },
  {
    id: 'blanket', name: 'Мягкий плед', description: 'Тёплый фактурный плед для дивана.',
    price: 2590, previousPrice: 3190,
    image: 'https://assets.wfcdn.com/im/77797192/compr-r85/3671/367139957/HGTV%2BTeddy%2BSherpa%2BFur%2BThrow%2BBlanket%2BQuietude%2B50%2Bx%2B70%2Binches.jpg',
  },
  {
    id: 'bowl', name: 'Керамическая миска', description: 'Глубокая миска для завтраков и салатов.',
    price: 790, previousPrice: 990,
    image: 'https://images.dunelm.com/30923532_alt01.jpg?%24standardplayerdefault%24=&img404=noimagedefault',
  },
  {
    id: 'pot', name: 'Горшок для растений', description: 'Терракотовый горшок для комнатных растений.',
    price: 690, previousPrice: 890,
    image: 'https://images.thdstatic.com/productImages/891d59cd-2022-4479-940c-74aa0350b778/svn/terra-cotta-plant-pots-hdp-sp-01310-64_600.jpg',
  },
]

/**
 * Показывает каталог и хранит количество каждого товара,
 * добавленного в корзину за время работы со страницей.
 *
 * @returns {import('react').ReactElement} Страница каталога.
 */
export default function CatalogPage() {
  const [cart, setCart] = useState({})

  function addProduct(id) {
    setCart(current => ({ ...current, [id]: (current[id] ?? 0) + 1 }))
  }

  const cartQuantity = Object.values(cart).reduce((total, quantity) => total + quantity, 0)

  return (
    <>
      <SiteHeader cartQuantity={cartQuantity} />
      <main className="catalog" id="catalog">
        <h1>Товары для дома</h1>
        <div className="product-grid">
          {products.map(product => (
            <ProductCard
              key={product.id}
              product={product}
              quantity={cart[product.id] ?? 0}
              onAdd={() => addProduct(product.id)}
            />
          ))}
        </div>
      </main>
    </>
  )
}
