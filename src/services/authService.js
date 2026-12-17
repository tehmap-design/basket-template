import { getAuth, GithubAuthProvider, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'
import { getFirebaseApp } from '../firebase.js'

/**
 * Изолирует Firebase SDK от состояния интерфейса.
 * Auth и Firestore используют одно именованное приложение Firebase.
 * Сохранением сессии между обновлениями страницы управляет сам SDK.
 */
export const firebaseAuthService = {
  observe: (onUser, onError) => onAuthStateChanged(getAuth(getFirebaseApp()), onUser, onError),

  signInWithGoogle: () => {
    const provider = new GoogleAuthProvider()
    // Выбор аккаунта остаётся у посетителя; почта владельца проекта не ограничивает доступ.
    provider.setCustomParameters({ prompt: 'select_account' })
    return signInWithPopup(getAuth(getFirebaseApp()), provider)
  },

  signInWithGitHub: () => {
    // Для входа достаточно стандартного профиля: доступ к репозиториям не запрашиваем.
    const provider = new GithubAuthProvider()
    return signInWithPopup(getAuth(getFirebaseApp()), provider)
  },

  signOut: () => signOut(getAuth(getFirebaseApp())),
}
