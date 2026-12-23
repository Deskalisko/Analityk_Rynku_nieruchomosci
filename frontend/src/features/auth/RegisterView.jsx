import { useState } from 'react'
import { ShieldCheck, UserPlus } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { registerUser } from '../../api/endpoints'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Form } from '../../components/ui/Form'
import { Input } from '../../components/ui/Input'
import { ValidationErrors } from '../../components/ui/ValidationErrors'
import { useAuth } from '../../context/useAuth'
import { useLanguage } from '../../context/useLanguage'
import { getFieldError } from '../../utils/formErrors'
import { PasswordInput } from './PasswordInput'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function RegisterView() {
  const { user, isAuthenticated, setSession, logout } = useAuth()
  const { language, t } = useLanguage()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [telefon, setTelefon] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  if (isAuthenticated && user) {
    return (
      <div className="arn-auth-shell">
        <Card className="arn-auth-card">
          <div className="arn-auth-header">
            <span className="arn-badge">{t('auth.register.badge')}</span>
            <div className="arn-auth-title-row">
              <span className="arn-auth-icon" aria-hidden="true">
                <ShieldCheck size={20} />
              </span>
              <h1 className="arn-auth-title">{t('auth.login.alreadyTitle')}</h1>
            </div>
            <p className="arn-auth-subtitle">{t('auth.login.alreadyDesc')}</p>
          </div>

          <div className="arn-auth-target-pill">
            <strong>{user.name}</strong> ({user.email}) · <span className="mono">{user.rola}</span>
          </div>

          <div className="arn-auth-actions">
            <Button to="/profil" variant="primary">
              {t('auth.login.goProfileBtn')}
            </Button>
            <Button variant="ghost" onClick={logout}>
              {t('auth.login.logoutBtn')}
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  async function handleSubmit() {
    const trimmedName = name.trim()
    const trimmedEmail = email.trim()
    const clientErrors = {}

    if (!trimmedName) {
      clientErrors.name = [t('auth.register.errors.nameRequired')]
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      clientErrors.email = [t('auth.register.errors.emailRequired')]
    }
    if (password.length < 8) {
      clientErrors.password = [t('auth.register.errors.passwordMin')]
    }
    if (password !== passwordConfirmation) {
      clientErrors.password_confirmation = [t('auth.register.errors.passwordMismatch')]
    }

    if (Object.keys(clientErrors).length > 0) {
      setError({ errors: clientErrors })
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      const data = await registerUser({
        name: trimmedName,
        email: trimmedEmail,
        telefon: telefon.trim() || null,
        password,
        password_confirmation: passwordConfirmation,
      })

      if (data?.token && data?.user) {
        setSession(data.user, data.token)
        navigate('/', { replace: true })
      }
    } catch (err) {
      setError(err)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="arn-auth-shell">
      <Card className="arn-auth-card">
        <div className="arn-auth-header">
          <span className="arn-badge">{t('auth.register.badge')}</span>
          <div className="arn-auth-title-row">
            <span className="arn-auth-icon" aria-hidden="true">
              <UserPlus size={20} />
            </span>
            <h1 className="arn-auth-title">{t('auth.register.title')}</h1>
          </div>
          <p className="arn-auth-subtitle">{t('auth.register.subtitle')}</p>
        </div>

        <Form
          onSubmit={handleSubmit}
          loading={submitting}
          loadingLabel={t('auth.register.loadingLabel')}
          className="arn-auth-form"
        >
          <ValidationErrors
            error={error}
            title={!error?.status || error.status === 422 ? t('auth.register.errorTitle') : null}
          />

          <Input
            label={t('auth.register.nameLabel')}
            placeholder={t('auth.register.namePlaceholder')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={getFieldError(error?.errors, 'name', language)}
            autoComplete="name"
          />

          <Input
            label={t('auth.register.emailLabel')}
            type="email"
            placeholder={t('auth.register.emailPlaceholder')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={getFieldError(error?.errors, 'email', language)}
            autoComplete="email"
          />

          <Input
            label={t('auth.register.phoneLabel')}
            type="tel"
            placeholder={t('auth.register.phonePlaceholder')}
            hint={t('auth.register.phoneHint')}
            value={telefon}
            onChange={(e) => setTelefon(e.target.value)}
            error={getFieldError(error?.errors, 'telefon', language)}
            autoComplete="tel"
          />

          <PasswordInput
            label={t('auth.register.passwordLabel')}
            hint={t('auth.register.passwordHint')}
            placeholder={t('auth.register.passwordPlaceholder')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={getFieldError(error?.errors, 'password', language)}
            autoComplete="new-password"
          />

          <PasswordInput
            label={t('auth.register.confirmLabel')}
            placeholder={t('auth.register.confirmPlaceholder')}
            value={passwordConfirmation}
            onChange={(e) => setPasswordConfirmation(e.target.value)}
            error={getFieldError(error?.errors, 'password_confirmation', language)}
            autoComplete="new-password"
          />

          <Button type="submit" variant="primary" loading={submitting}>
            {t('auth.register.submitBtn')}
          </Button>
        </Form>

        <div className="arn-auth-footer">
          <span>{t('auth.register.hasAccount')}</span>
          <Link to="/logowanie" className="arn-auth-link">
            {t('auth.register.loginLink')}
          </Link>
        </div>
      </Card>
    </div>
  )
}
