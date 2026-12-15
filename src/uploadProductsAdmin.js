import { applicationDefault, deleteApp, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { products } from './products.js'

/** Выполняет разовый импорт товаров с правами Google-аккаунта или сервисного аккаунта. */
async function uploadProductsAdmin() {
  const projectId = process.env.VITE_FIREBASE_PROJECT_ID?.trim()

  if (!projectId) {
    throw new Error('Укажите VITE_FIREBASE_PROJECT_ID в .env.local или переменных окружения.')
  }

  const app = initializeApp({ projectId, credential: applicationDefault() })
  const db = getFirestore(app)

  try {
    const batch = db.batch()
    const references = products.map(item => db.collection('products').doc(String(item.id)))

    products.forEach((item, index) => batch.set(references[index], item))
    await batch.commit()

    const uploadedProducts = await db.getAll(...references)
    if (uploadedProducts.some(product => !product.exists)) {
      throw new Error('Запись завершена, но не все товары удалось проверить чтением из Firestore.')
    }

    console.log(`Проект: ${projectId}`)
    console.log(`Загружено и проверено товаров: ${uploadedProducts.length}`)
  } finally {
    await db.terminate()
    await deleteApp(app)
  }
}

uploadProductsAdmin().catch(error => {
  console.error('Не удалось выполнить импорт с правами администратора:', error.message)
  process.exitCode = 1
})
