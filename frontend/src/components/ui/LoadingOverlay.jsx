import { useLanguage } from '../../context/useLanguage'
import { Spinner } from './Spinner'

export function LoadingOverlay({
  active = false,
  label = null,
  children,
  className = '',
}) {
  const { t } = useLanguage()
  const text = label || t('common.loadingAction')

  return (
    <div
      className={`arn-loading-wrap ${className}`.trim()}
      aria-busy={active || undefined}
    >
      {children}
      {active ? (
        <div className="arn-loading-overlay">
          <div className="arn-loading-badge">
            <Spinner size={18} label={text} />
          </div>
        </div>
      ) : null}
    </div>
  )
}
