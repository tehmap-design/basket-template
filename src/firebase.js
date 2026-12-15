import { getApps, initializeApp } from 'firebase/app'
import { getFirestore } from 'firebase/firestore'

// Публичная конфигурация веб-приложения Firebase. Доступ защищают Firestore Rules.
// Переменные Vite позволяют подключить другой проект без изменения исходников.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyCQYYGNdOJ7HQenSh_aWwdKjh4NujqrxxA',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'basket-template-d145a.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'basket-template-d145a',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'basket-template-d145a.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '790321022811',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:790321022811:web:ec9f7e9599749b6597bc7e',
}

let database

/** Возвращает подключение клиента к базе Firestore (default). */
export function getProductsDatabase() {
  if (!database) {
    const app = getApps().find(item => item.name === 'basket-catalog')
      ?? initializeApp(firebaseConfig, 'basket-catalog')
    database = getFirestore(app)
  }

  return database
}
