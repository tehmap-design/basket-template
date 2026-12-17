import React, { useEffect, useId, useRef } from 'react'
import './confirmation-dialog.css'

/**
 * Блокирует фон и запрашивает подтверждение действия.
 * @param {object} props Свойства окна.
 * @param {string} props.title Заголовок окна.
 * @param {string} props.message Пояснение к действию.
 * @param {string} props.confirmLabel Текст кнопки подтверждения.
 * @param {() => void} props.onConfirm Выполняет подтверждённое действие.
 * @param {() => void} props.onCancel Закрывает окно без изменения данных.
 * @param {boolean} [props.busy=false] Блокирует повторное действие до завершения запроса.
 * @param {string|null} [props.error=null] Сообщение об ошибке подтверждённого действия.
 * @returns {import('react').ReactElement} Модальное окно подтверждения.
 */
export default function ConfirmationDialog({ title, message, confirmLabel, onConfirm, onCancel, busy = false, error = null }) {
  const titleId = useId()
  const messageId = useId()
  const dialogRef = useRef(null)
  const cancelRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    const opener = document.activeElement
    dialog.showModal()

    // Фокус на безопасном действии: Enter не должен случайно подтвердить операцию.
    cancelRef.current.focus()
    return () => {
      dialog.close()
      // После отмены возвращаем фокус на кнопку, открывшую окно.
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  function cancelWithKeyboard(event) {
    event.preventDefault()
    if (!busy) onCancel()
  }

  return (
    <dialog
      ref={dialogRef}
      className="confirmation-dialog"
      aria-labelledby={titleId}
      aria-describedby={messageId}
      aria-busy={busy}
      onCancel={cancelWithKeyboard}
    >
      <h2 id={titleId}>{title}</h2>
      <p id={messageId}>{message}</p>
      {error && <p className="confirmation-error" role="alert">{error}</p>}
      <div className="confirmation-actions">
        <button ref={cancelRef} type="button" onClick={onCancel} disabled={busy}>Отмена</button>
        <button className="confirmation-primary" type="button" onClick={onConfirm} disabled={busy}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}
