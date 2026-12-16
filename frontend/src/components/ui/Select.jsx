import { useId } from 'react'

export function Select({
  label,
  hint,
  error,
  id,
  options = [],
  placeholder,
  children,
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
      <select
        id={fieldId}
        className={`arn-select ${error ? 'is-error' : ''} ${className}`.trim()}
        aria-invalid={Boolean(error) || undefined}
        {...rest}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
        {children}
      </select>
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
