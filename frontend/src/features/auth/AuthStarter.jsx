import { Button } from '../../components/ui/Button'
import { FeatureScaffold } from '../../components/ui/FeatureScaffold'
import { useLanguage } from '../../context/useLanguage'

export function LoginFeatureView() {
  const { t } = useLanguage()
  return (
    <FeatureScaffold
      issue="#55"
      owner="Kamil"
      title={t('starters.login.title')}
      description={t('starters.login.desc')}
      endpointInfo="POST /api/auth/login, POST /api/auth/forgot-password"
    >
      <form noValidate onSubmit={(e) => e.preventDefault()}>
        <p className="arn-field-hint" style={{ marginBottom: '0.75rem' }}>
          {t('starters.login.noValidateNote')}
        </p>
        <Button variant="secondary" size="sm" to="/rejestracja">
          {t('starters.login.goRegister')}
        </Button>
      </form>
    </FeatureScaffold>
  )
}

export function RegisterFeatureView() {
  const { t } = useLanguage()
  return (
    <FeatureScaffold
      issue="#55"
      owner="Kamil"
      title={t('starters.register.title')}
      description={t('starters.register.desc')}
      endpointInfo="POST /api/auth/register (noValidate)"
    >
      <Button variant="secondary" size="sm" to="/logowanie">
        {t('starters.register.goLogin')}
      </Button>
    </FeatureScaffold>
  )
}
