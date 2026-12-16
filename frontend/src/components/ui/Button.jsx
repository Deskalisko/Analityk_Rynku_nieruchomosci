import { Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  to = null,
  type = 'button',
  className = '',
  ...rest
}) {
  const classes = [
    'arn-btn',
    `arn-btn--${variant}`,
    size === 'sm' ? 'arn-btn--sm' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  if (to) {
    return (
      <Link to={to} className={classes} {...rest}>
        {children}
      </Link>
    )
  }

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Loader2 size={16} className="arn-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  )
}
