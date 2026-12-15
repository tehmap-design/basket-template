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
 * @returns {import('react').ReactElement} Модальное окно подтверждения.
 */
export default function ConfirmationDialog({ title, message, confirmLabel, onConfirm, onCancel }) {
  const titleId = useId()
  const messageId = useId()
  const dialogRef = useRef(null)
  const cancelRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()

    // Оставляем фокус на отмене, чтобы Enter случайно не удалил товар.
    cancelRef.current.focus()
    return () => dialog.close()
  }, [])

  function cancelWithKeyboard(event) {
    event.preventDefault()
    onCancel()
  }

  return (
    <dialog
      ref={dialogRef}
      className="confirmation-dialog"
      aria-labelledby={titleId}
      aria-describedby={messageId}
      onCancel={cancelWithKeyboard}
    >
      <h2 id={titleId}>{title}</h2>
      <p id={messageId}>{message}</p>
      <div className="confirmation-actions">
        <button ref={cancelRef} type="button" onClick={onCancel}>Отмена</button>
        <button className="confirmation-primary" type="button" onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}
