import { FeatureScaffold } from '../../components/ui/FeatureScaffold'
import { useLanguage } from '../../context/useLanguage'

export function AdminRentReportsView() {
  const { t } = useLanguage()
  return (
    <FeatureScaffold
      showAdminNav
      issue="#62"
      owner="Dominik"
      title={t('starters.adminRent.title')}
      description={t('starters.adminRent.desc')}
      endpointInfo="GET /api/zgloszenia-czynszu, POST .../zatwierdz, POST .../odrzuc"
    />
  )
}

export function AdminAiAnalyticsView() {
  const { t } = useLanguage()
  return (
    <FeatureScaffold
      showAdminNav
      issue="#63"
      owner="Dominik"
      title={t('starters.adminAi.title')}
      description={t('starters.adminAi.desc')}
      endpointInfo="POST /api/admin/analiza/przelicz, GET /api/admin/analiza/statystyki"
    />
  )
}

export function AdminUsersView() {
  const { t } = useLanguage()
  return (
    <FeatureScaffold
      showAdminNav
      issue="#61"
      owner="Kamil"
      title={t('starters.adminUsers.title')}
      description={t('starters.adminUsers.desc')}
      endpointInfo="GET /api/admin/uzytkownicy, PATCH .../rola, PATCH .../blokada"
    />
  )
}

export function AdminModerationView() {
  const { t } = useLanguage()
  return (
    <FeatureScaffold
      showAdminNav
      issue="#90"
      owner="Nikolas"
      title={t('starters.adminModeration.title')}
      description={t('starters.adminModeration.desc')}
      endpointInfo="GET / PUT / DELETE /api/ogloszenia"
    />
  )
}
