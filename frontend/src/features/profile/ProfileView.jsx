import { useState } from 'react'
import {
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  User,
} from 'lucide-react'
import QRCode from 'qrcode'
import {
  disableTotp,
  enableTotp,
  setupTotp,
  updateCurrentUser,
} from '../../api/endpoints'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Form } from '../../components/ui/Form'
import { Input } from '../../components/ui/Input'
import { ValidationErrors } from '../../components/ui/ValidationErrors'
import { useAuth } from '../../context/useAuth'
import { useLanguage } from '../../context/useLanguage'
import { getFieldError } from '../../utils/formErrors'
import { PasswordInput } from '../auth/PasswordInput'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function ProfileView() {
  const { user, token, setSession } = useAuth()
  const { language, t } = useLanguage()

  const [name, setName] = useState(() => user?.name || '')
  const [email, setEmail] = useState(() => user?.email || '')
  const [telefon, setTelefon] = useState(() => user?.telefon || '')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileError, setProfileError] = useState(null)
  const [profileSuccess, setProfileSuccess] = useState('')

  const [setupData, setSetupData] = useState(null)
  const [qrImageUrl, setQrImageUrl] = useState('')
  const [copiedSecret, setCopiedSecret] = useState(false)
  const [totpLoading, setTotpLoading] = useState(false)
  const [totpError, setTotpError] = useState(null)
  const [totpSuccess, setTotpSuccess] = useState('')
  const [enableCode, setEnableCode] = useState('')
  const [showDisableForm, setShowDisableForm] = useState(false)
  const [disableCode, setDisableCode] = useState('')

  async function handleProfileSubmit() {
    const trimmedName = name.trim()
    const trimmedEmail = email.trim()
    const clientErrors = {}

    if (!trimmedName) {
      clientErrors.name = [t('profile.errors.nameRequired')]
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      clientErrors.email = [t('profile.errors.emailRequired')]
    }

    const wantsPasswordChange = Boolean(currentPassword || newPassword || confirmPassword)
    if (wantsPasswordChange) {
      if (!currentPassword) {
        clientErrors.current_password = [t('profile.errors.currentPasswordRequired')]
      }
      if (newPassword.length < 8) {
        clientErrors.password = [t('profile.errors.passwordMin')]
      }
      if (newPassword !== confirmPassword) {
        clientErrors.password_confirmation = [t('profile.errors.passwordMismatch')]
      }
    }

    if (Object.keys(clientErrors).length > 0) {
      setProfileError({ errors: clientErrors })
      setProfileSuccess('')
      return
    }

    setSavingProfile(true)
    setProfileError(null)
    setProfileSuccess('')

    try {
      const payload = {
        name: trimmedName,
        email: trimmedEmail,
        telefon: telefon.trim() || null,
      }
      if (wantsPasswordChange) {
        payload.current_password = currentPassword
        payload.password = newPassword
        payload.password_confirmation = confirmPassword
      }

      const data = await updateCurrentUser(payload)
      if (data?.user) {
        setSession(data.user, token)
      }
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setProfileSuccess(data?.message || t('profile.saveSuccessTitle'))
    } catch (err) {
      setProfileError(err)
    } finally {
      setSavingProfile(false)
    }
  }

  async function handleStartSetup() {
    setTotpLoading(true)
    setTotpError(null)
    setTotpSuccess('')
    setCopiedSecret(false)

    try {
      const data = await setupTotp()
      const qrDataUrl = data?.qr_code_url
        ? await QRCode.toDataURL(data.qr_code_url, {
            width: 220,
            margin: 1,
            color: {
              dark: '#14181C',
              light: '#FFFFFF',
            },
          })
        : ''
      setSetupData(data)
      setQrImageUrl(qrDataUrl)
      setEnableCode('')
    } catch (err) {
      setTotpError(err)
    } finally {
      setTotpLoading(false)
    }
  }

  async function handleCopySecret() {
    if (!setupData?.secret || !navigator.clipboard) {
      return
    }
    try {
      await navigator.clipboard.writeText(setupData.secret)
      setCopiedSecret(true)
      setTimeout(() => setCopiedSecret(false), 2000)
    } catch {
      //Ignorujemy brak uprawnien do schowka
    }
  }

  async function handleEnableTotp() {
    const normalized = enableCode.replace(/\D/g, '')
    if (normalized.length !== 6) {
      setTotpError({
        errors: {
          code: [t('profile.totp.codeInvalid')],
        },
      })
      return
    }

    setTotpLoading(true)
    setTotpError(null)
    setTotpSuccess('')

    try {
      const data = await enableTotp({ code: normalized })
      if (user) {
        setSession({ ...user, totp_enabled: Boolean(data?.totp_enabled ?? true) }, token)
      }
      setSetupData(null)
      setQrImageUrl('')
      setEnableCode('')
      setTotpSuccess(data?.message || t('profile.totp.enableSuccessTitle'))
    } catch (err) {
      setTotpError(err)
    } finally {
      setTotpLoading(false)
    }
  }

  async function handleDisableTotp() {
    const normalized = disableCode.replace(/\D/g, '')
    if (normalized.length !== 6) {
      setTotpError({
        errors: {
          code: [t('profile.totp.codeInvalid')],
        },
      })
      return
    }

    setTotpLoading(true)
    setTotpError(null)
    setTotpSuccess('')

    try {
      const data = await disableTotp({ code: normalized })
      if (user) {
        setSession({ ...user, totp_enabled: Boolean(data?.totp_enabled ?? false) }, token)
      }
      setDisableCode('')
      setShowDisableForm(false)
      setTotpSuccess(data?.message || t('profile.totp.disableSuccessTitle'))
    } catch (err) {
      setTotpError(err)
    } finally {
      setTotpLoading(false)
    }
  }

  const isTotpEnabled = Boolean(user?.totp_enabled)

  return (
    <div className="arn-profile-stack">
      <header className="arn-profile-header">
        <div>
          <span className="arn-badge arn-badge--neutral">{t('profile.badge')}</span>
          <h1 className="arn-auth-title" style={{ marginTop: '0.45rem' }}>
            {t('profile.title')}
          </h1>
          <p className="arn-auth-subtitle">{t('profile.subtitle')}</p>
        </div>

        <div className="arn-profile-badges">
          <span className="arn-badge arn-badge--neutral">
            <User size={14} aria-hidden="true" />
            {user?.rola === 'admin' ? t('profile.roleAdmin') : t('profile.roleUser')}
          </span>
          <span
            className={`arn-badge ${isTotpEnabled ? 'arn-badge--accent' : 'arn-badge--rent'}`}
          >
            {isTotpEnabled ? (
              <ShieldCheck size={14} aria-hidden="true" />
            ) : (
              <ShieldAlert size={14} aria-hidden="true" />
            )}
            {isTotpEnabled ? t('profile.totpActiveBadge') : t('profile.totpInactiveBadge')}
          </span>
        </div>
      </header>

      <div className="arn-profile-grid">
        <Card
          title={t('profile.accountCardTitle')}
          subtitle={t('profile.accountCardSub')}
        >
          <Form
            onSubmit={handleProfileSubmit}
            loading={savingProfile}
            loadingLabel={t('profile.savingLabel')}
            className="arn-auth-form"
          >
            <ValidationErrors
              error={profileError}
              title={!profileError?.status || profileError.status === 422 ? t('profile.saveErrorTitle') : null}
            />

            {profileSuccess ? (
              <div className="arn-alert arn-alert--success" role="status">
                <div className="arn-alert-head">
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <strong>{t('profile.saveSuccessTitle')}</strong>
                </div>
                <p className="arn-alert-message">{profileSuccess}</p>
              </div>
            ) : null}

            <Input
              label={t('profile.nameLabel')}
              placeholder={t('profile.namePlaceholder')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={getFieldError(profileError?.errors, 'name', language)}
              autoComplete="name"
            />

            <Input
              label={t('profile.emailLabel')}
              type="email"
              placeholder={t('profile.emailPlaceholder')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={getFieldError(profileError?.errors, 'email', language)}
              autoComplete="email"
            />

            <Input
              label={t('profile.phoneLabel')}
              type="tel"
              placeholder={t('profile.phonePlaceholder')}
              hint={t('profile.phoneHint')}
              value={telefon}
              onChange={(e) => setTelefon(e.target.value)}
              error={getFieldError(profileError?.errors, 'telefon', language)}
              autoComplete="tel"
            />

            <div className="arn-profile-section-divider">
              <span className="arn-profile-section-title">{t('profile.passwordSectionTitle')}</span>
              <span className="arn-profile-section-hint">{t('profile.passwordSectionHint')}</span>
            </div>

            <PasswordInput
              label={t('profile.currentPasswordLabel')}
              placeholder={t('profile.currentPasswordPlaceholder')}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              error={getFieldError(profileError?.errors, 'current_password', language)}
              autoComplete="current-password"
            />

            <PasswordInput
              label={t('profile.newPasswordLabel')}
              placeholder={t('profile.newPasswordPlaceholder')}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              error={getFieldError(profileError?.errors, 'password', language)}
              autoComplete="new-password"
            />

            <PasswordInput
              label={t('profile.confirmPasswordLabel')}
              placeholder={t('profile.confirmPasswordPlaceholder')}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={getFieldError(profileError?.errors, 'password_confirmation', language)}
              autoComplete="new-password"
            />

            <Button type="submit" variant="primary" loading={savingProfile}>
              {t('profile.saveBtn')}
            </Button>
          </Form>
        </Card>

        <Card
          title={t('profile.totp.cardTitle')}
          subtitle={t('profile.totp.cardSub')}
        >
          <div className="arn-totp-box">
            {totpSuccess ? (
              <div className="arn-alert arn-alert--success" role="status">
                <div className="arn-alert-head">
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <strong>
                    {isTotpEnabled
                      ? t('profile.totp.enableSuccessTitle')
                      : t('profile.totp.disableSuccessTitle')}
                  </strong>
                </div>
                <p className="arn-alert-message">{totpSuccess}</p>
              </div>
            ) : null}

            {isTotpEnabled ? (
              <>
                <div className="arn-alert arn-alert--success">
                  <div className="arn-alert-head">
                    <ShieldCheck size={18} aria-hidden="true" />
                    <strong>{t('profile.totp.activeTitle')}</strong>
                  </div>
                  <p className="arn-alert-message">{t('profile.totp.activeDesc')}</p>
                </div>

                {!showDisableForm ? (
                  <div>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setShowDisableForm(true)
                        setTotpError(null)
                        setTotpSuccess('')
                      }}
                    >
                      {t('profile.totp.showDisableBtn')}
                    </Button>
                  </div>
                ) : (
                  <Form
                    onSubmit={handleDisableTotp}
                    loading={totpLoading}
                    loadingLabel={t('profile.totp.disablingLabel')}
                    className="arn-auth-form"
                  >
                    <ValidationErrors
                      error={totpError}
                      title={!totpError?.status || totpError.status === 422 ? t('profile.totp.disableErrorTitle') : null}
                    />

                    <Input
                      label={t('profile.totp.disableCodeLabel')}
                      hint={t('profile.totp.disableCodeHint')}
                      placeholder={t('profile.totp.disableCodePlaceholder')}
                      value={disableCode}
                      onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      error={getFieldError(totpError?.errors, 'code', language)}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      className="mono arn-totp-input"
                    />

                    <div className="arn-totp-actions-row">
                      <Button type="submit" variant="danger" loading={totpLoading}>
                        {t('profile.totp.confirmDisableBtn')}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={totpLoading}
                        onClick={() => {
                          setShowDisableForm(false)
                          setDisableCode('')
                          setTotpError(null)
                        }}
                      >
                        {t('profile.totp.cancelDisableBtn')}
                      </Button>
                    </div>
                  </Form>
                )}
              </>
            ) : !setupData ? (
              <>
                <ValidationErrors
                  error={totpError}
                  title={!totpError?.status || totpError.status === 422 ? t('profile.totp.setupErrorTitle') : null}
                />

                <p className="arn-auth-subtitle">{t('profile.totp.setupIntro')}</p>

                <div>
                  <Button
                    variant="primary"
                    loading={totpLoading}
                    onClick={handleStartSetup}
                  >
                    <QrCode size={17} aria-hidden="true" />
                    {totpLoading
                      ? t('profile.totp.startingSetupLabel')
                      : t('profile.totp.startSetupBtn')}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="arn-totp-qr-wrap">
                  {qrImageUrl ? (
                    <div className="arn-totp-qr-frame">
                      <img
                        src={qrImageUrl}
                        alt={t('profile.totp.qrAlt')}
                        className="arn-totp-qr-img"
                      />
                    </div>
                  ) : null}
                  <p className="arn-profile-section-hint" style={{ textAlign: 'center' }}>
                    {t('profile.totp.qrHint')}
                  </p>
                </div>

                <div>
                  <span className="arn-label" style={{ display: 'block', marginBottom: '0.35rem' }}>
                    {t('profile.totp.secretLabel')}
                  </span>
                  <div className="arn-totp-secret-row">
                    <span className="mono arn-totp-secret-value">{setupData.secret}</span>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleCopySecret}
                    >
                      {copiedSecret ? (
                        <Check size={15} aria-hidden="true" />
                      ) : (
                        <Copy size={15} aria-hidden="true" />
                      )}
                      {copiedSecret ? t('profile.totp.copiedBtn') : t('profile.totp.copyBtn')}
                    </Button>
                  </div>
                </div>

                <Form
                  onSubmit={handleEnableTotp}
                  loading={totpLoading}
                  loadingLabel={t('profile.totp.enablingLabel')}
                  className="arn-auth-form"
                >
                  <ValidationErrors
                    error={totpError}
                    title={!totpError?.status || totpError.status === 422 ? t('profile.totp.enableErrorTitle') : null}
                  />

                  <Input
                    label={t('profile.totp.verifyLabel')}
                    hint={t('profile.totp.verifyHint')}
                    placeholder={t('profile.totp.verifyPlaceholder')}
                    value={enableCode}
                    onChange={(e) => setEnableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    error={getFieldError(totpError?.errors, 'code', language)}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    className="mono arn-totp-input"
                  />

                  <div className="arn-totp-actions-row">
                    <Button type="submit" variant="primary" loading={totpLoading}>
                      <KeyRound size={16} aria-hidden="true" />
                      {t('profile.totp.enableBtn')}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={totpLoading}
                      onClick={handleStartSetup}
                    >
                      {t('profile.totp.regenerateBtn')}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={totpLoading}
                      onClick={() => {
                        setSetupData(null)
                        setQrImageUrl('')
                        setEnableCode('')
                        setTotpError(null)
                      }}
                    >
                      {t('profile.totp.cancelSetupBtn')}
                    </Button>
                  </div>
                </Form>
              </>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
