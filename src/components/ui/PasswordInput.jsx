import React, { forwardRef, useState } from 'react'
import './password-input.css'

/**
 * Поле пароля с независимым переключателем видимости.
 * Значением и валидацией управляет форма; видимость сбрасывается при закрытии окна.
 * @param {import('react').InputHTMLAttributes<HTMLInputElement> & { visibilityLabel?: string }} props Атрибуты поля и название для кнопки.
 * @returns {import('react').ReactElement} Поле и доступная с клавиатуры кнопка с глазом.
 */
const PasswordInput = forwardRef(function PasswordInput({ id, visibilityLabel = 'пароль', ...inputProps }, ref) {
  const [visible, setVisible] = useState(false)
  const toggleLabel = `${visible ? 'Скрыть' : 'Показать'} ${visibilityLabel}`

  return (
    <div className="password-input">
      <input {...inputProps} ref={ref} id={id} className="password-input-control" type={visible ? 'text' : 'password'} />
      <button
        className="password-input-toggle"
        type="button"
        aria-label={toggleLabel}
        title={toggleLabel}
        aria-controls={id}
        aria-pressed={visible}
        disabled={inputProps.disabled}
        onClick={() => setVisible(current => !current)}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.7" />
          {visible && <path d="m4 3 16 18" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />}
        </svg>
      </button>
    </div>
  )
})

export default PasswordInput
