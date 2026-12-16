import { AlertTriangle, Inbox, Loader2 } from 'lucide-react'
import { useLanguage } from '../../context/useLanguage'
import { Button } from './Button'

export function EmptyState({
  variant = 'empty',
  title,
  description,
  onRetry = null,
}) {
  const { t } = useLanguage()
  const Icon =
    variant === 'loading' ? Loader2 : variant === 'error' ? AlertTriangle : Inbox

  return (
    <div className="arn-empty" role={variant === 'error' ? 'alert' : 'status'}>
      <Icon
        size={24}
        className={variant === 'loading' ? 'arn-spin' : undefined}
        aria-hidden="true"
      />
      {title && <strong style={{ color: 'var(--text-primary)' }}>{title}</strong>}
      {description && <p style={{ maxWidth: '46ch' }}>{description}</p>}
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      )}
    </div>
  )
}
