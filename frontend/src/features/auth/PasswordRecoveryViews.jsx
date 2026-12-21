import { useState } from 'react'
import { CheckCircle2, KeyRound, MailCheck } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { forgotPassword, resetPassword } from '../../api/endpoints'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Form } from '../../components/ui/Form'
import { Input } from '../../components/ui/Input'
import { ValidationErrors } from '../../components/ui/ValidationErrors'
import { useLanguage } from '../../context/useLanguage'
import { getFieldError } from '../../utils/formErrors'
import { PasswordInput } from './PasswordInput'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function ForgotPasswordView() {
  const { language, t } = useLanguage()

  const [email, setEmail] = useState('')
  const [submittedEmail, setSubmittedEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  async function handleSubmit() {
    const trimmedEmail = email.trim()

    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError({ errors: { email: [t('auth.forgot.errors.emailRequired')] } })
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      const data = await forgotPassword({ email: trimmedEmail })
      setSubmittedEmail(trimmedEmail)
      setResult(data)
    } catch (err) {
      setError(err)
    } finally {
      setSubmitting(false)
    }
  }

  const resetUrl =
    result?.dev_token
      ? `/reset-hasla?token=${encodeURIComponent(result.dev_token)}&email=${encodeURIComponent(submittedEmail)}`
      : '/reset-hasla'

  return (
    <div className="arn-auth-shell">
      <Card className="arn-auth-card">
        <div className="arn-auth-header">
          <span className="arn-badge">{t('auth.forgot.badge')}</span>
          <div className="arn-auth-title-row">
            <span className="arn-auth-icon" aria-hidden="true">
              <MailCheck size={20} />
            </span>
            <h1 className="arn-auth-title">{t('auth.forgot.title')}</h1>
          </div>
          <p className="arn-auth-subtitle">{t('auth.forgot.subtitle')}</p>
        </div>

        {result ? (
          <div className="arn-alert arn-alert--success" role="status">
            <div className="arn-alert-head">
              <CheckCircle2 size={18} aria-hidden="true" />
              <strong>{t('auth.forgot.successTitle')}</strong>
            </div>
            <p className="arn-alert-message">{result.message}</p>

            {result.dev_token ? (
              <>
                <p className="arn-field-hint">{t('auth.forgot.devHint')}</p>
                <div className="arn-auth-dev-token mono">{result.dev_token}</div>
                <div>
                  <Button to={resetUrl} variant="secondary" size="sm">
                    {t('auth.forgot.openResetBtn')}
                  </Button>
                </div>
              </>
            ) : null}
          </div>
        ) : null}

        <Form
          onSubmit={handleSubmit}
          loading={submitting}
          loadingLabel={t('auth.forgot.loadingLabel')}
          className="arn-auth-form"
        >
          <ValidationErrors
            error={error}
            title={!error?.status || error.status === 422 ? t('auth.forgot.errorTitle') : null}
          />

          <Input
            label={t('auth.forgot.emailLabel')}
            type="email"
            placeholder={t('auth.forgot.emailPlaceholder')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={getFieldError(error?.errors, 'email', language)}
            autoComplete="email"
          />

          <Button type="submit" variant="primary" loading={submitting}>
            {t('auth.forgot.submitBtn')}
          </Button>
        </Form>

        <div className="arn-auth-footer">
          <Link to="/reset-hasla" className="arn-auth-link">
            {t('auth.forgot.haveTokenLink')}
          </Link>
          <Link to="/logowanie" className="arn-auth-link">
            {t('auth.forgot.backToLogin')}
          </Link>
        </div>
      </Card>
    </div>
  )
}

export function ResetPasswordView() {
  const { language, t } = useLanguage()
  const [searchParams] = useSearchParams()

  const [email, setEmail] = useState(() => searchParams.get('email') || '')
  const [token, setToken] = useState(() => searchParams.get('token') || '')
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [successMessage, setSuccessMessage] = useState('')

  async function handleSubmit() {
    const trimmedEmail = email.trim()
    const trimmedToken = token.trim()
    const clientErrors = {}

    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      clientErrors.email = [t('auth.reset.errors.emailRequired')]
    }
    if (!trimmedToken) {
      clientErrors.token = [t('auth.reset.errors.tokenRequired')]
    }
    if (password.length < 8) {
      clientErrors.password = [t('auth.reset.errors.passwordMin')]
    }
    if (password !== passwordConfirmation) {
      clientErrors.password_confirmation = [t('auth.reset.errors.passwordMismatch')]
    }

    if (Object.keys(clientErrors).length > 0) {
      setError({ errors: clientErrors })
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      const data = await resetPassword({
        email: trimmedEmail,
        token: trimmedToken,
        password,
        password_confirmation: passwordConfirmation,
      })
      setSuccessMessage(data?.message || t('auth.reset.successTitle'))
      setPassword('')
      setPasswordConfirmation('')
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
          <span className="arn-badge">{t('auth.reset.badge')}</span>
          <div className="arn-auth-title-row">
            <span className="arn-auth-icon" aria-hidden="true">
              <KeyRound size={20} />
            </span>
            <h1 className="arn-auth-title">{t('auth.reset.title')}</h1>
          </div>
          <p className="arn-auth-subtitle">{t('auth.reset.subtitle')}</p>
        </div>

        {successMessage ? (
          <div className="arn-alert arn-alert--success" role="status">
            <div className="arn-alert-head">
              <CheckCircle2 size={18} aria-hidden="true" />
              <strong>{t('auth.reset.successTitle')}</strong>
            </div>
            <p className="arn-alert-message">{successMessage}</p>
            <div>
              <Button to="/logowanie" variant="primary" size="sm">
                {t('auth.reset.goToLoginBtn')}
              </Button>
            </div>
          </div>
        ) : (
          <Form
            onSubmit={handleSubmit}
            loading={submitting}
            loadingLabel={t('auth.reset.loadingLabel')}
            className="arn-auth-form"
          >
            <ValidationErrors
              error={error}
              title={!error?.status || error.status === 422 ? t('auth.reset.errorTitle') : null}
            />

            <Input
              label={t('auth.reset.emailLabel')}
              type="email"
              placeholder={t('auth.reset.emailPlaceholder')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={getFieldError(error?.errors, 'email', language)}
              autoComplete="email"
            />

            <Input
              label={t('auth.reset.tokenLabel')}
              placeholder={t('auth.reset.tokenPlaceholder')}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              error={getFieldError(error?.errors, 'token', language)}
              className="mono"
            />

            <PasswordInput
              label={t('auth.reset.passwordLabel')}
              hint={t('auth.reset.passwordHint')}
              placeholder={t('auth.reset.passwordPlaceholder')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={getFieldError(error?.errors, 'password', language)}
              autoComplete="new-password"
            />

            <PasswordInput
              label={t('auth.reset.confirmLabel')}
              placeholder={t('auth.reset.confirmPlaceholder')}
              value={passwordConfirmation}
              onChange={(e) => setPasswordConfirmation(e.target.value)}
              error={getFieldError(error?.errors, 'password_confirmation', language)}
              autoComplete="new-password"
            />

            <Button type="submit" variant="primary" loading={submitting}>
              {t('auth.reset.submitBtn')}
            </Button>
          </Form>
        )}

        <div className="arn-auth-footer">
          <Link to="/odzyskiwanie-hasla" className="arn-auth-link">
            {t('auth.reset.requestAgainLink')}
          </Link>
          <Link to="/logowanie" className="arn-auth-link">
            {t('auth.forgot.backToLogin')}
          </Link>
        </div>
      </Card>
    </div>
  )
}
