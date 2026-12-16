import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { useLanguage } from '../context/useLanguage'

export function NotFoundPage() {
  const { t } = useLanguage()

  return (
    <Card
      title={t('common.notFoundTitle')}
      subtitle={t('common.notFoundSubtitle')}
    >
      <Button variant="primary" to="/">
        {t('common.backHome')}
      </Button>
    </Card>
  )
}
