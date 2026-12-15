import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, Route, Routes, useLocation, useMatch } from 'react-router-dom'
import SiteHeader from './components/ui/SiteHeader.jsx'
import Alert from './components/ui/Alert.jsx'
import ConfirmationDialog from './components/ui/ConfirmationDialog.jsx'
import { useProducts } from './hooks/useProducts.js'
import CatalogPage from './pages/CatalogPage.jsx'
import CartPage from './pages/CartPage.jsx'
import AboutPage from './pages/AboutPage.jsx'
import ProductDetailsPage from './pages/ProductDetailsPage.jsx'
import { useCartStore } from './store/useCartStore.js'

/**
 * Переключает страницы, управляет корзиной и показывает уведомления о действиях.
 * @returns {import('react').ReactElement} Приложение каталога.
 */
function App() {
  const { pathname } = useLocation()
  const [pendingRemoval, setPendingRemoval] = useState(null)
  const [notification, setNotification] = useState(null)
  const { products, status, error, reloadProducts } = useProducts()
  const cart = useCartStore(state => state.cart)
  const addProduct = useCartStore(state => state.addProduct)
  const decreaseProduct = useCartStore(state => state.decreaseProduct)
  const productRoute = useMatch('/products/:productId')
  const productName = products.find(product => product.id === productRoute?.params.productId)?.name
  const quantity = products.reduce((sum, product) => sum + (cart[product.id] ?? 0), 0)

  useEffect(() => {
    const pageTitles = { '/': 'Товары для дома', '/cart': 'Корзина товаров', '/about': 'О магазине' }
    document.title = productName ?? pageTitles[pathname.replace(/\/+$/, '').toLowerCase() || '/'] ?? 'Товары для дома'
    window.scrollTo(0, 0)
  }, [pathname, productName])

  useEffect(() => {
    if (!notification) return
    const timeout = window.setTimeout(() => setNotification(null), 4000)
    return () => window.clearTimeout(timeout)
  }, [notification])

  function addToCart(id) {
    const product = products.find(item => item.id === id)
    if (!product) return

    addProduct(id)
    setNotification({ variant: 'success', title: 'Товар добавлен в корзину', message: product.name })
  }

  function requestDecrease(id) {
    if (cart[id] === 1) {
      setPendingRemoval(products.find(product => product.id === id))
      return
    }

    decreaseProduct(id)
  }

  function confirmRemoval() {
    decreaseProduct(pendingRemoval.id)
    setNotification({ variant: 'info', title: 'Товар удалён из корзины', message: pendingRemoval.name })
    setPendingRemoval(null)
  }

  const productPageProps = {
    products, status, error, onRetry: reloadProducts,
    cart, onAdd: addToCart, onDecrease: requestDecrease,
  }

  return (
    <>
      <SiteHeader cartQuantity={quantity} />
      <Routes>
        <Route path="/" element={<CatalogPage {...productPageProps} />} />
        <Route path="/cart" element={<CartPage {...productPageProps} />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/products/:productId" element={<ProductDetailsPage {...productPageProps} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {pendingRemoval && (
        <ConfirmationDialog
          title="Удалить товар из корзины?"
          message={`Товар «${pendingRemoval.name}» будет удалён из корзины.`}
          confirmLabel="Удалить"
          onConfirm={confirmRemoval}
          onCancel={() => setPendingRemoval(null)}
        />
      )}
      {notification && <Alert {...notification} />}
    </>
  )
}

createRoot(document.getElementById('root')).render(
  <HashRouter>
    <App />
  </HashRouter>,
)
