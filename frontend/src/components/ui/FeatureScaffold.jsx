import { useLanguage } from '../../context/useLanguage'
import { AdminNav } from '../layout/AdminNav'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'

export function FeatureScaffold({
  issue,
  owner,
  title,
  description,
  endpointInfo,
  showAdminNav = false,
  children,
}) {
  const { t } = useLanguage()

  return (
    <div>
      {showAdminNav && <AdminNav />}
      <Card
        title={title}
        subtitle={description}
        action={
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            {issue && (
              <Badge variant="accent">
                {t('common.task')} {issue}
              </Badge>
            )}
            {owner && <Badge variant="neutral">{owner}</Badge>}
          </div>
        }
      >
        {endpointInfo && (
          <p className="arn-field-hint" style={{ marginBottom: '1rem' }}>
            {t('common.apiEndpoints')} <span className="mono">{endpointInfo}</span>
          </p>
        )}
        {children}
        <div style={{ marginTop: '1rem' }}>
          <Button variant="secondary" size="sm" to="/">
            {t('common.backToMarket')}
          </Button>
        </div>
      </Card>
    </div>
  )
}
