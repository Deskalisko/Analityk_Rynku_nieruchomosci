import { useState } from 'react'
import { ArrowLeft, KeyRound, LogIn, ShieldCheck } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { loginUser } from '../../api/endpoints'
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

export function LoginView() {
  const { user, isAuthenticated, setSession, logout } = useAuth()
  const { language, t } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()

  const [step, setStep] = useState('credentials')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [totpCode, setTotpCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  const redirectTo =
    typeof location.state?.from === 'string' &&
    location.state.from.startsWith('/') &&
    !location.state.from.startsWith('//')
      ? location.state.from
      : '/'

  if (isAuthenticated && user) {
    return (
      <div className="arn-auth-shell">
        <Card className="arn-auth-card">
          <div className="arn-auth-header">
            <span className="arn-badge">{t('auth.login.badge')}</span>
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
            <Button to="/" variant="secondary">
              {t('auth.login.goHomeBtn')}
            </Button>
            <Button variant="ghost" onClick={logout}>
              {t('auth.login.logoutBtn')}
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  async function handleCredentialsSubmit() {
    const trimmedEmail = email.trim()
    const clientErrors = {}

    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      clientErrors.email = [t('auth.login.errors.emailRequired')]
    }
    if (!password) {
      clientErrors.password = [t('auth.login.errors.passwordRequired')]
    }

    if (Object.keys(clientErrors).length > 0) {
      setError({ errors: clientErrors })
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      const data = await loginUser({ email: trimmedEmail, password })

      if (data?.requires_2fa && !data?.token) {
        setTotpCode('')
        setStep('totp')
        return
      }

      if (data?.token && data?.user) {
        setSession(data.user, data.token)
        navigate(redirectTo, { replace: true })
      }
    } catch (err) {
      setError(err)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleTotpSubmit() {
    const normalizedCode = totpCode.replace(/\D/g, '')

    if (normalizedCode.length !== 6) {
      setError({
        errors: {
          totp_code: [t('auth.login.errors.totpInvalid')],
        },
      })
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      const data = await loginUser({
        email: email.trim(),
        password,
        totp_code: normalizedCode,
      })

      if (data?.token && data?.user) {
        setSession(data.user, data.token)
        navigate(redirectTo, { replace: true })
      }
    } catch (err) {
      setError(err)
    } finally {
      setSubmitting(false)
    }
  }

  function handleBackToCredentials() {
    setStep('credentials')
    setTotpCode('')
    setError(null)
  }

  function resolveCredentialsErrorTitle(err) {
    if (!err) return null
    if (err.status === 401) return t('auth.login.error401Title')
    if (err.status === 403) return t('auth.login.error403Title')
    return null
  }

  function resolveTotpErrorTitle(err) {
    if (!err) return null
    if (!err.status || err.status === 422) return t('auth.login.errorTotpTitle')
    return null
  }

  if (step === 'totp') {
    return (
      <div className="arn-auth-shell">
        <Card className="arn-auth-card">
          <div className="arn-auth-header">
            <span className="arn-badge">{t('auth.login.totpBadge')}</span>
            <div className="arn-auth-title-row">
              <span className="arn-auth-icon" aria-hidden="true">
                <KeyRound size={20} />
              </span>
              <h1 className="arn-auth-title">{t('auth.login.totpTitle')}</h1>
            </div>
            <p className="arn-auth-subtitle">{t('auth.login.totpSubtitle')}</p>
            <div className="arn-auth-target-pill mono">{email.trim()}</div>
          </div>

          <Form
            onSubmit={handleTotpSubmit}
            loading={submitting}
            loadingLabel={t('auth.login.totpLoadingLabel')}
            className="arn-auth-form"
          >
            <ValidationErrors error={error} title={resolveTotpErrorTitle(error)} />

            <Input
              label={t('auth.login.totpLabel')}
              hint={t('auth.login.totpHint')}
              placeholder={t('auth.login.totpPlaceholder')}
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              error={getFieldError(error?.errors, 'totp_code', language)}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              className="mono arn-totp-input"
              autoFocus
            />

            <div className="arn-auth-actions">
              <Button type="submit" variant="primary" loading={submitting}>
                {t('auth.login.totpSubmitBtn')}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={handleBackToCredentials}
                disabled={submitting}
              >
                <ArrowLeft size={16} aria-hidden="true" />
                {t('auth.login.totpBackBtn')}
              </Button>
            </div>
          </Form>
        </Card>
      </div>
    )
  }

  return (
    <div className="arn-auth-shell">
      <Card className="arn-auth-card">
        <div className="arn-auth-header">
          <span className="arn-badge">{t('auth.login.badge')}</span>
          <div className="arn-auth-title-row">
            <span className="arn-auth-icon" aria-hidden="true">
              <LogIn size={20} />
            </span>
            <h1 className="arn-auth-title">{t('auth.login.title')}</h1>
          </div>
          <p className="arn-auth-subtitle">{t('auth.login.subtitle')}</p>
        </div>

        <Form
          onSubmit={handleCredentialsSubmit}
          loading={submitting}
          loadingLabel={t('auth.login.loadingLabel')}
          className="arn-auth-form"
        >
          <ValidationErrors error={error} title={resolveCredentialsErrorTitle(error)} />

          <Input
            label={t('auth.login.emailLabel')}
            type="email"
            placeholder={t('auth.login.emailPlaceholder')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={getFieldError(error?.errors, 'email', language)}
            autoComplete="email"
          />

          <PasswordInput
            label={t('auth.login.passwordLabel')}
            placeholder={t('auth.login.passwordPlaceholder')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={getFieldError(error?.errors, 'password', language)}
            autoComplete="current-password"
          />

          <div className="arn-auth-meta-row">
            <Link to="/odzyskiwanie-hasla" className="arn-auth-link">
              {t('auth.login.forgotLink')}
            </Link>
          </div>

          <Button type="submit" variant="primary" loading={submitting}>
            {t('auth.login.submitBtn')}
          </Button>
        </Form>

        <div className="arn-auth-footer">
          <span>{t('auth.login.noAccount')}</span>
          <Link to="/rejestracja" className="arn-auth-link">
            {t('auth.login.registerLink')}
          </Link>
        </div>
      </Card>
    </div>
  )
}
