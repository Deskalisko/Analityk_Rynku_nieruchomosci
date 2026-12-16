import { FeatureScaffold } from '../../components/ui/FeatureScaffold'
import { useAuth } from '../../context/useAuth'
import { useLanguage } from '../../context/useLanguage'

export function ProfileFeatureView() {
  const { user } = useAuth()
  const { t } = useLanguage()

  return (
    <FeatureScaffold
      issue="#59"
      owner="Kamil"
      title={t('starters.profile.title')}
      description={t('starters.profile.desc')}
      endpointInfo="GET /api/user, POST /api/auth/totp/setup"
    >
      {user && (
        <p className="mono" style={{ fontSize: '0.85rem' }}>
          {user.name} ({user.email}) · {t('starters.profile.roleLabel')}: {user.rola}
        </p>
      )}
    </FeatureScaffold>
  )
}
