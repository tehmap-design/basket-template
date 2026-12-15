import { deleteApp, initializeApp } from 'firebase/app'
import { doc, getFirestore, terminate, writeBatch } from 'firebase/firestore'
import { products } from './products.js'

/** Загружает товары каталога в коллекцию products при ручном запуске через Node.js. */
async function uploadProducts() {
  const firebaseConfig = {
    apiKey: process.env.VITE_FIREBASE_API_KEY,
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.VITE_FIREBASE_APP_ID,
  }

  const missingVariables = [
    ['VITE_FIREBASE_API_KEY', firebaseConfig.apiKey],
    ['VITE_FIREBASE_PROJECT_ID', firebaseConfig.projectId],
  ].filter(([, value]) => !value?.trim()).map(([name]) => name)

  if (missingVariables.length) {
    throw new Error(`Заполните ${missingVariables.join(', ')} в .env.local или переменных окружения.`)
  }

  const app = initializeApp(firebaseConfig)
  const db = getFirestore(app)

  try {
    const batch = writeBatch(db)

    for (const item of products) {
      batch.set(doc(db, 'products', String(item.id)), item)
    }

    await batch.commit()
    console.log(`Загружено товаров: ${products.length}`)
  } finally {
    await terminate(db)
    await deleteApp(app)
  }
}

uploadProducts().catch(error => {
  console.error('Не удалось загрузить товары:', error.message)
  process.exitCode = 1
})
