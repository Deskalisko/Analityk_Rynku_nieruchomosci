import { useId, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useLanguage } from '../../context/useLanguage'

export function PasswordInput({ label, hint, error, id, className = '', ...rest }) {
  const autoId = useId()
  const inputId = id || autoId
  const [visible, setVisible] = useState(false)
  const { t } = useLanguage()

  return (
    <div className="arn-field">
      {label ? (
        <label htmlFor={inputId} className="arn-label">
          {label}
        </label>
      ) : null}
      <div className="arn-input-affix">
        <input
          id={inputId}
          type={visible ? 'text' : 'password'}
          className={`arn-input ${error ? 'is-invalid' : ''} ${className}`.trim()}
          aria-invalid={Boolean(error)}
          {...rest}
        />
        <button
          type="button"
          className="arn-input-toggle"
          tabIndex={-1}
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? t('auth.login.hidePassword') : t('auth.login.showPassword')}
          title={visible ? t('auth.login.hidePassword') : t('auth.login.showPassword')}
        >
          {visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
        </button>
      </div>
      {error ? (
        <span className="arn-field-error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="arn-field-hint">{hint}</span>
      ) : null}
    </div>
  )
}
