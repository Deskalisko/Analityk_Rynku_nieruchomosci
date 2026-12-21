import { AlertTriangle, Clock, Lock, RefreshCw, SearchX, ServerCrash, ShieldAlert } from 'lucide-react'
import { useLanguage } from '../../context/useLanguage'
import { Button } from './Button'
import { Card } from './Card'
import { ValidationErrors } from './ValidationErrors'

const SUPPORTED_CODES = [400, 401, 403, 404, 405, 413, 422, 429, 500, 502, 503, 504]

function renderCodeIcon(code) {
  const props = { size: 22, className: 'arn-error-icon', 'aria-hidden': true }
  if (code >= 500) {
    return <ServerCrash {...props} />
  }
  switch (code) {
    case 401:
      return <Lock {...props} />
    case 403:
      return <ShieldAlert {...props} />
    case 404:
      return <SearchX {...props} />
    case 429:
      return <Clock {...props} />
    default:
      return <AlertTriangle {...props} />
  }
}

export function HttpErrorView({
  code = 404,
  title = null,
  description = null,
  details = null,
  onRetry = null,
  showHome = true,
}) {
  const { t } = useLanguage()
  const numericCode = Number(code)
  const resolvedCode = SUPPORTED_CODES.includes(numericCode) ? numericCode : 500

  const defaultTitle = t(`httpErrors.${resolvedCode}.title`)
  const defaultDesc = t(`httpErrors.${resolvedCode}.desc`)

  const isDetailsObject = details && typeof details === 'object'
  const detailsMessage = typeof details === 'string' ? details : ''

  function handleReload() {
    if (typeof onRetry === 'function') {
      onRetry()
      return
    }
    window.location.reload()
  }

  return (
    <Card className="arn-error-card">
      <div className="arn-error-view" role="alert">
        <div className="arn-error-head">
          <span className="arn-error-code mono">HTTP {resolvedCode}</span>
          {renderCodeIcon(resolvedCode)}
        </div>

        <h1 className="arn-error-title">{title || defaultTitle}</h1>
        <p className="arn-error-desc">{description || defaultDesc}</p>

        {(isDetailsObject || detailsMessage) && (
          <ValidationErrors
            errors={isDetailsObject ? details : null}
            message={detailsMessage}
            title={
              resolvedCode === 422
                ? t('common.validationSummaryTitle')
                : t('common.errorDetailsTitle')
            }
          />
        )}

        <div className="arn-error-actions">
          {resolvedCode === 401 ? (
            <Button variant="primary" to="/logowanie">
              {t('common.goToLogin')}
            </Button>
          ) : null}

          {resolvedCode >= 500 ? (
            <Button variant="primary" onClick={handleReload}>
              <RefreshCw size={16} aria-hidden="true" />
              {onRetry ? t('common.retry') : t('common.reloadPage')}
            </Button>
          ) : null}

          {resolvedCode < 500 && typeof onRetry === 'function' ? (
            <Button variant="secondary" onClick={onRetry}>
              <RefreshCw size={16} aria-hidden="true" />
              {t('common.retry')}
            </Button>
          ) : null}

          {showHome ? (
            <Button
              variant={resolvedCode === 401 || resolvedCode >= 500 ? 'secondary' : 'primary'}
              to="/"
            >
              {t('common.backHome')}
            </Button>
          ) : null}
        </div>
      </div>
    </Card>
  )
}
