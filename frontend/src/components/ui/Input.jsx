import { useId } from 'react'

export function Input({
  label,
  hint,
  error,
  id,
  className = '',
  ...rest
}) {
  const generatedId = useId()
  const fieldId = id || generatedId

  return (
    <div className="arn-field">
      {label && (
        <label htmlFor={fieldId} className="arn-label">
          {label}
        </label>
      )}
      <input
        id={fieldId}
        className={`arn-input ${error ? 'is-error' : ''} ${className}`.trim()}
        aria-invalid={Boolean(error) || undefined}
        {...rest}
      />
      {error ? (
        <span className="arn-field-error" role="alert">
          {error}
        </span>
      ) : (
        hint && <span className="arn-field-hint">{hint}</span>
      )}
    </div>
  )
}
