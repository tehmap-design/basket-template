import { getAuth, GithubAuthProvider, GoogleAuthProvider, linkWithPopup, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'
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

  linkGitHub: () => {
    const user = getAuth(getFirebaseApp()).currentUser
    if (!user) {
      // Не вызываем popup без подтверждённой сессии и не возвращаем данные пользователя в ошибке.
      throw Object.assign(new Error('Для связывания GitHub сначала подтвердите вход через Google.'), {
        code: 'auth/user-signed-out',
      })
    }
    // Связывание вызывается отдельным действием пользователя; прошлые OAuth credentials не нужны.
    return linkWithPopup(user, new GithubAuthProvider())
  },

  signOut: () => signOut(getAuth(getFirebaseApp())),
}
