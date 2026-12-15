import React from 'react'
import './alert.css'

const icons = { default: '•', info: 'ℹ', warning: '⚠', error: '×', success: '✓' }

/**
 * Показывает уведомление с иконкой и цветной рамкой слева.
 * @param {object} props Свойства уведомления.
 * @param {'default' | 'info' | 'warning' | 'error' | 'success'} [props.variant] Вариант оформления.
 * @param {string} props.title Краткий заголовок действия.
 * @param {string} [props.message] Дополнительный текст.
 * @returns {import('react').ReactElement} Уведомление.
 */
export default function Alert({ variant = 'default', title, message }) {
  // Ошибки озвучиваются сразу, остальные сообщения — после текущей речи.
  return (
    <div className={`action-alert action-alert--${variant}`} role={variant === 'error' ? 'alert' : 'status'}>
      <span className="action-alert-icon" aria-hidden="true">{icons[variant]}</span>
      <div>
        <strong>{title}</strong>
        {message && <p>{message}</p>}
      </div>
    </div>
  )
}
