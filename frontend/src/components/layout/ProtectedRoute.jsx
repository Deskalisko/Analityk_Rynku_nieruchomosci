import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import { useLanguage } from '../../context/useLanguage'
import { Card } from '../ui/Card'
import { EmptyState } from '../ui/EmptyState'
import { HttpErrorView } from '../ui/HttpErrorView'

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
    return <HttpErrorView code={403} />
  }

  return <Outlet />
}
