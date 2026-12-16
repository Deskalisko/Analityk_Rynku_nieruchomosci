import { Loader2 } from 'lucide-react'

export function Spinner({ size = 18, label = null, className = '' }) {
  return (
    <span
      className={`arn-spinner ${className}`.trim()}
      role="status"
      aria-live="polite"
    >
      <Loader2 size={size} className="arn-spin" aria-hidden="true" />
      {label ? <span>{label}</span> : null}
    </span>
  )
}
