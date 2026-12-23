import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { deleteOgloszenie, fetchOgloszenieById } from '../../api/endpoints'
import { Badge, ClusterBadge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { HttpErrorView } from '../../components/ui/HttpErrorView'
import { Skeleton } from '../../components/ui/Skeleton'
import { useAuth } from '../../context/useAuth'
import { useLanguage } from '../../context/useLanguage'
import {
  formatArea,
  formatCurrencyPln,
  formatDate,
  formatPercent,
  formatPricePerM2,
  formatRentPerM2,
} from '../../utils/formatters'
import { ListingGallery } from './ListingGallery'
import { computeAiDiff, extractFcmBars } from './listingFilters'

function isCanceledError(err) {
  return err?.raw?.code === 'ERR_CANCELED' || err?.raw?.name === 'CanceledError'
}

function DetailSkeleton() {
  return (
    <div className="arn-detail-stack" aria-busy="true">
      <Skeleton width="180px" height="38px" />
      <div className="arn-detail-grid">
        <Card>
          <Skeleton width="100%" height="360px" />
        </Card>
        <Card>
          <div style={{ display: 'grid', gap: '0.85rem' }}>
            <Skeleton width="120px" height="24px" />
            <Skeleton width="85%" height="28px" />
            <Skeleton width="55%" height="16px" />
            <Skeleton width="50%" height="32px" />
            <Skeleton width="100%" height="110px" />
          </div>
        </Card>
      </div>
    </div>
  )
}

function SellerContactCard({ offer }) {
  const { t } = useLanguage()
  const [revealed, setRevealed] = useState(false)
  const [copied, setCopied] = useState(false)
  const copyTimerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const sellerName = offer.kontakt?.imie || offer.uzytkownik?.name || t('listingDetail.contact.defaultSeller')
  const phone = offer.kontakt?.telefon || offer.telefon_kontaktowy || null
  const email = offer.kontakt?.email || null
  const hasContact = Boolean(phone || email)
  const telHref = phone ? `tel:${phone.replace(/[^0-9+]/g, '')}` : ''
  const mailHref = email
    ? `mailto:${email}?subject=${encodeURIComponent(`${t('listingDetail.contact.mailSubject')}: ${offer.tytul}`)}`
    : ''

  async function handleCopyPhone() {
    if (!phone || !navigator.clipboard) {
      return
    }
    try {
      await navigator.clipboard.writeText(phone)
      setCopied(true)
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = setTimeout(() => {
        setCopied(false)
        copyTimerRef.current = null
      }, 2000)
    } catch {
      // Brak dostepu do schowka
    }
  }

  return (
    <Card
      className="arn-contact-card"
      title={t('listingDetail.contact.title')}
      subtitle={sellerName}
    >
      {!revealed ? (
        <div className="arn-contact-hidden">
          <p className="arn-field-hint">{t('listingDetail.contact.hiddenHint')}</p>
          <Button variant="primary" size="sm" onClick={() => setRevealed(true)}>
            <Phone size={15} aria-hidden="true" />
            {t('listingDetail.contact.revealBtn')}
          </Button>
        </div>
      ) : !hasContact ? (
        <p className="arn-field-hint">{t('listingDetail.contact.unavailable')}</p>
      ) : (
        <div className="arn-contact-revealed">
          {phone ? (
            <div className="arn-contact-row">
              <div className="arn-contact-value-group">
                <span className="arn-contact-label">{t('listingDetail.contact.phoneLabel')}</span>
                <a href={telHref} className="arn-contact-link mono">
                  <Phone size={15} aria-hidden="true" />
                  {phone}
                </a>
              </div>
              <Button variant="secondary" size="sm" onClick={handleCopyPhone}>
                {copied ? (
                  <>
                    <Check size={14} aria-hidden="true" />
                    {t('listingDetail.contact.copied')}
                  </>
                ) : (
                  <>
                    <Copy size={14} aria-hidden="true" />
                    {t('listingDetail.contact.copyBtn')}
                  </>
                )}
              </Button>
            </div>
          ) : null}

          {email ? (
            <div className="arn-contact-row">
              <div className="arn-contact-value-group">
                <span className="arn-contact-label">{t('listingDetail.contact.emailLabel')}</span>
                <a href={mailHref} className="arn-contact-link">
                  <Mail size={15} aria-hidden="true" />
                  {email}
                </a>
              </div>
              <a href={mailHref} className="arn-btn arn-btn--secondary arn-btn--sm">
                <Mail size={14} aria-hidden="true" />
                {t('listingDetail.contact.sendEmailBtn')}
              </a>
            </div>
          ) : null}
        </div>
      )}
    </Card>
  )
}

export function ListingDetailView() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user, isAdmin } = useAuth()
  const { t, lang } = useLanguage()
  const [state, setState] = useState({
    settledKey: '',
    offer: null,
    error: null,
  })
  const [reloadTick, setReloadTick] = useState(0)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const requestKey = `${id}:${reloadTick}`
  const loading = state.settledKey !== requestKey

  const handleBack = useCallback(() => {
    if (window.history.length > 1) {
      navigate(-1)
      return
    }
    navigate('/oferty')
  }, [navigate])

  useEffect(() => {
    const controller = new AbortController()

    fetchOgloszenieById(id, { signal: controller.signal })
      .then((offer) => {
        if (!offer) {
          setState({ settledKey: requestKey, offer: null, error: { status: 404 } })
          return
        }
        setState({ settledKey: requestKey, offer, error: null })
      })
      .catch((err) => {
        if (isCanceledError(err)) {
          return
        }
        setState({ settledKey: requestKey, offer: null, error: err })
      })

    return () => controller.abort()
  }, [id, requestKey])

  if (loading) {
    return <DetailSkeleton />
  }

  if (state.error) {
    return (
      <HttpErrorView
        code={state.error.status || 500}
        onRetry={() => setReloadTick((n) => n + 1)}
      />
    )
  }

  const offer = state.offer
  const canManage = Boolean(user && (isAdmin || user.id === offer.uzytkownik_id))
  const galleryImages = Array.isArray(offer.galeria_urls) && offer.galeria_urls.length > 0
    ? offer.galeria_urls
    : offer.obrazek_url
      ? [offer.obrazek_url]
      : []

  async function handleDeleteOffer() {
    setDeleting(true)
    try {
      await deleteOgloszenie(offer.id)
      navigate('/moje-ogloszenia', {
        replace: true,
        state: { flash: { kind: 'deleted' } },
      })
    } catch (err) {
      setState((prev) => ({ ...prev, error: err }))
      setDeleting(false)
    }
  }

  const rentPerM2 =
    offer.czynsz !== null && offer.czynsz !== undefined && offer.metraz > 0
      ? Number(offer.czynsz) / Number(offer.metraz)
      : null

  const aiDiff = computeAiDiff(offer.cena, offer.sugerowana_cena_ai)
  const districtAvgM2 = offer.osiedle?.srednia_cena_m2
  const districtDiffPct =
    districtAvgM2 && offer.cena_m2
      ? ((Number(offer.cena_m2) - Number(districtAvgM2)) / Number(districtAvgM2)) * 100
      : null

  const fcm = offer.fcm
  const fcmBars = extractFcmBars(fcm)

  return (
    <div className="arn-detail-stack">
      <div className="arn-detail-topbar">
        <Button variant="secondary" size="sm" onClick={handleBack}>
          <ArrowLeft size={16} aria-hidden="true" />
          {t('listingDetail.backBtn')}
        </Button>
        {offer.osiedle?.id ? (
          <Button
            variant="ghost"
            size="sm"
            to={`/mapa?osiedle_id=${offer.osiedle.id}&oferta_id=${offer.id}`}
          >
            <MapPin size={15} aria-hidden="true" />
            {t('listingDetail.showDistrictOnMap')}
          </Button>
        ) : null}
        <Button variant="ghost" size="sm" to="/oferty">
          {t('listingDetail.allOffersBtn')}
        </Button>
        {canManage ? (
          <div className="arn-detail-owner-actions">
            <Button
              variant="secondary"
              size="sm"
              to={`/moje-ogloszenia/${offer.id}/edytuj`}
            >
              <Pencil size={15} aria-hidden="true" />
              {t('myListings.editBtn')}
            </Button>
            {!confirmDelete ? (
              <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={15} aria-hidden="true" />
                {t('myListings.deleteBtn')}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {confirmDelete && canManage ? (
        <div className="arn-inline-confirm" role="alert">
          <span>{t('myListings.deleteConfirmText')}</span>
          <div className="arn-inline-confirm-actions">
            <Button
              variant="danger"
              size="sm"
              loading={deleting}
              onClick={handleDeleteOffer}
            >
              {t('myListings.deleteConfirmBtn')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={deleting}
              onClick={() => setConfirmDelete(false)}
            >
              {t('myListings.cancelBtn')}
            </Button>
          </div>
        </div>
      ) : null}

      <div className="arn-detail-grid">
        <Card className="arn-detail-media-card">
          <ListingGallery key={offer.id} images={galleryImages} title={offer.tytul} />
        </Card>

        <Card className="arn-detail-summary-card">
          <div className="arn-detail-summary">
            <div className="arn-detail-badges">
              <ClusterBadge klastrId={offer.klastr_id} label={offer.nazwa_klastra} />
              {fcm?.czy_anomalia ? (
                <Badge variant="seg-anomaly">{t('listingDetail.anomalyBadge')}</Badge>
              ) : null}
              {fcm?.czy_graniczna ? (
                <Badge variant="rent">{t('listingDetail.borderlineBadge')}</Badge>
              ) : null}
            </div>

            <h1 className="arn-detail-title">{offer.tytul}</h1>

            <div className="arn-detail-meta-row">
              {offer.osiedle?.nazwa && (
                <span className="arn-listing-meta-item">
                  <MapPin size={14} aria-hidden="true" />
                  {offer.osiedle.nazwa}
                </span>
              )}
              {offer.uzytkownik?.name && (
                <span className="arn-listing-meta-item">
                  <User size={14} aria-hidden="true" />
                  {offer.uzytkownik.name}
                </span>
              )}
              {offer.created_at && (
                <span className="arn-listing-meta-item">
                  <Calendar size={14} aria-hidden="true" />
                  {formatDate(offer.created_at, lang)}
                </span>
              )}
            </div>

            <div className="arn-detail-price-box">
              <div>
                <span className="arn-detail-price-label">{t('listingDetail.offerPrice')}</span>
                <strong className="arn-detail-price-value mono">
                  {formatCurrencyPln(offer.cena)}
                </strong>
              </div>
              <div className="arn-detail-price-sub">
                <span className="mono">{formatPricePerM2(offer.cena_m2)}</span>
              </div>
            </div>

            <dl className="arn-detail-params">
              <div className="arn-detail-param">
                <dt>{t('listingDetail.area')}</dt>
                <dd className="mono">{formatArea(offer.metraz)}</dd>
              </div>
              <div className="arn-detail-param">
                <dt>{t('listingDetail.rooms')}</dt>
                <dd className="mono">{offer.liczba_pokoi}</dd>
              </div>
              <div className="arn-detail-param">
                <dt>{t('listingDetail.floor')}</dt>
                <dd className="mono">
                  {offer.pietro !== null && offer.pietro !== undefined ? offer.pietro : '—'}
                </dd>
              </div>
              <div className="arn-detail-param">
                <dt>{t('listingDetail.yearBuilt')}</dt>
                <dd className="mono">{offer.rok_budowy ?? '—'}</dd>
              </div>
              <div className="arn-detail-param">
                <dt>{t('listingDetail.rentMonthly')}</dt>
                <dd className="mono">
                  {offer.czynsz !== null && offer.czynsz !== undefined
                    ? `${formatCurrencyPln(offer.czynsz)}${rentPerM2 !== null ? ` (${formatRentPerM2(rentPerM2)})` : ''}`
                    : '—'}
                </dd>
              </div>
              <div className="arn-detail-param">
                <dt>{t('listingDetail.cooperative')}</dt>
                <dd>
                  {offer.spoldzielnia
                    ? `${offer.spoldzielnia.nazwa} (${offer.spoldzielnia.skrot}) · ${formatRentPerM2(offer.spoldzielnia.aktualny_czynsz_m2)}`
                    : t('listingDetail.noCooperative')}
                </dd>
              </div>
              <div className="arn-detail-param">
                <dt>{t('listingDetail.coordinates')}</dt>
                <dd className="mono">
                  {Number(offer.lat).toFixed(5)}, {Number(offer.lon).toFixed(5)}
                </dd>
              </div>
            </dl>
          </div>
        </Card>
      </div>

      <div className="arn-detail-analytics-grid">
        <Card
          title={
            <span className="arn-filters-title">
              <Sparkles size={17} aria-hidden="true" />
              {t('listingDetail.aiSectionTitle')}
            </span>
          }
          subtitle={t('listingDetail.aiSectionSub')}
        >
          <div className="arn-ai-compare">
            <div className="arn-ai-compare-row">
              <div>
                <span className="arn-ai-label">{t('listingDetail.aiSuggestedPrice')}</span>
                <strong className="arn-ai-val mono">
                  {formatCurrencyPln(offer.sugerowana_cena_ai)}
                </strong>
              </div>
              {aiDiff ? (
                <Badge
                  variant={
                    aiDiff.status === 'below'
                      ? 'accent'
                      : aiDiff.status === 'above'
                        ? 'rent'
                        : 'neutral'
                  }
                >
                  <span className="mono">
                    {aiDiff.diffPln > 0 ? '+' : ''}
                    {formatCurrencyPln(aiDiff.diffPln)} ({aiDiff.diffPct > 0 ? '+' : ''}
                    {formatPercent(aiDiff.diffPct, 1)})
                  </span>
                  <span>· {t(`listingDetail.aiStatus.${aiDiff.status}`)}</span>
                </Badge>
              ) : (
                <span className="arn-field-hint">{t('listings.noAiEstimate')}</span>
              )}
            </div>

            <div className="arn-ai-compare-row">
              <div>
                <span className="arn-ai-label">{t('listingDetail.districtAvgM2')}</span>
                <strong className="arn-ai-val mono">
                  {formatPricePerM2(districtAvgM2)}
                </strong>
              </div>
              {districtDiffPct !== null ? (
                <span className="arn-badge arn-badge--neutral mono">
                  {districtDiffPct > 0 ? '+' : ''}
                  {formatPercent(districtDiffPct, 1)} {t('listingDetail.vsDistrict')}
                </span>
              ) : null}
            </div>
          </div>
        </Card>

        <Card
          title={t('listingDetail.fcmTitle')}
          subtitle={t('listingDetail.fcmSub')}
        >
          {fcm ? (
            <div className="arn-fcm-box">
              <div className="arn-fcm-meta">
                <span>
                  {t('listingDetail.fcmConfidence')}:{' '}
                  <strong className="mono">
                    {fcm.pewnosc_fcm !== null && fcm.pewnosc_fcm !== undefined
                      ? formatPercent(Number(fcm.pewnosc_fcm) * 100, 1)
                      : '—'}
                  </strong>
                </span>
                {fcm.czy_anomalia ? (
                  <span className="arn-fcm-note is-anomaly">
                    <AlertTriangle size={14} aria-hidden="true" />
                    {t('listingDetail.fcmAnomalyNote')}
                  </span>
                ) : fcm.czy_graniczna ? (
                  <span className="arn-fcm-note is-borderline">
                    {t('listingDetail.fcmBorderlineNote')}
                  </span>
                ) : (
                  <span className="arn-fcm-note">
                    {t('listingDetail.fcmClearNote')}
                  </span>
                )}
              </div>

              <div className="arn-fcm-list">
                {fcmBars.map((bar) => (
                  <div key={bar.id} className="arn-fcm-item">
                    <div className="arn-fcm-item-head">
                      <span>{t(bar.labelKey)}</span>
                      <span className="mono">{formatPercent(bar.pct, 1)}</span>
                    </div>
                    <div className="arn-fcm-bar-track" aria-hidden="true">
                      <div
                        className="arn-fcm-bar-fill"
                        style={{
                          width: `${bar.pct}%`,
                          backgroundColor: `var(${bar.tokenVar})`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="arn-field-hint">{t('listingDetail.fcmUnavailable')}</p>
          )}
        </Card>
      </div>

      <div className="arn-detail-description-grid">
        <Card title={t('listingDetail.descriptionTitle')}>
          <p className="arn-detail-description">
            {offer.opis && offer.opis.trim() !== ''
              ? offer.opis
              : t('listingDetail.noDescription')}
          </p>
        </Card>

        <SellerContactCard key={offer.id} offer={offer} />
      </div>
    </div>
  )
}
