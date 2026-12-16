import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import { useLanguage } from '../../context/useLanguage'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { EmptyState } from '../ui/EmptyState'

export function ProtectedRoute({ requireAdmin = false }) {
  const { loading, isAuthenticated, isAdmin } = useAuth()
  const { t } = useLanguage()
  const location = useLocation()

  if (loading) {
    return (
      <Card>
        <EmptyState
          variant="loading"
          title={t('common.checkingSession')}
          description={t('common.checkingPermissions')}
        />
      </Card>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/logowanie" replace state={{ from: location.pathname }} />
  }

  if (requireAdmin && !isAdmin) {
    return (
      <Card
        title={t('common.forbiddenTitle')}
        subtitle={t('common.forbiddenSubtitle')}
      >
        <Button variant="secondary" to="/">
          {t('common.backHome')}
        </Button>
      </Card>
    )
  }

  return <Outlet />
}
