import { AlertCircle } from 'lucide-react'
import { useLanguage } from '../../context/useLanguage'
import { flattenValidationErrors } from '../../utils/formErrors'

export function ValidationErrors({
  error = null,
  errors = null,
  message = '',
  title = null,
  className = '',
}) {
  const { t } = useLanguage()

  const resolvedErrors = errors || error?.errors || null
  const resolvedMessage = message || error?.message || ''
  const items = flattenValidationErrors(resolvedErrors)

  if (!resolvedMessage && items.length === 0) {
    return null
  }

  const heading = title || t('common.validationSummaryTitle')

  return (
    <div
      className={`arn-alert arn-alert--danger ${className}`.trim()}
      role="alert"
    >
      <div className="arn-alert-head">
        <AlertCircle size={18} aria-hidden="true" />
        <strong>{heading}</strong>
      </div>
      {resolvedMessage ? (
        <p className="arn-alert-message">{resolvedMessage}</p>
      ) : null}
      {items.length > 0 ? (
        <ul className="arn-alert-list">
          {items.map((item, idx) => (
            <li key={`${item.field}-${idx}`}>
              <span className="mono">{item.field}</span>: {item.message}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
