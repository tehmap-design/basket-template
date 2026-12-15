import { useCallback, useEffect, useState } from 'react'
import { collection, getDocsFromServer } from 'firebase/firestore'
import { getProductsDatabase } from '../firebase.js'
import { normalizeProduct } from '../data/normalizeProduct.js'

function errorMessage(error) {
  if (error.code === 'permission-denied') {
    return 'Каталог сейчас недоступен. Попробуйте ещё раз чуть позже.'
  }

  if (error.code === 'unavailable') {
    return 'Не удалось связаться с магазином. Проверьте подключение к интернету.'
  }

  return 'Не удалось получить список товаров. Попробуйте ещё раз.'
}

/** Загружает товары с сервера Firestore при открытии приложения и по кнопке повтора. */
export function useProducts() {
  const [request, setRequest] = useState(0)
  const [state, setState] = useState({ products: [], status: 'loading', error: null })
  const reloadProducts = useCallback(() => setRequest(current => current + 1), [])

  useEffect(() => {
    let active = true
    setState(current => ({ ...current, status: 'loading', error: null }))

    async function loadProducts() {
      try {
        const snapshot = await getDocsFromServer(collection(getProductsDatabase(), 'products'))
        const products = snapshot.docs
          .map(document => normalizeProduct(document.id, document.data()))
          .sort((first, second) => first.name.localeCompare(second.name, 'ru'))

        if (active) setState({ products, status: 'ready', error: null })
      } catch (error) {
        console.error('Не удалось загрузить каталог из Firestore:', error)
        if (active) setState({ products: [], status: 'error', error: errorMessage(error) })
      }
    }

    loadProducts()
    return () => { active = false }
  }, [request])

  return { ...state, reloadProducts }
}
