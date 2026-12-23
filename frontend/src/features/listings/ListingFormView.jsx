import {
  ArrowLeft,
  Building2,
  ImagePlus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  createOgloszenie,
  deleteOgloszenieObrazek,
  fetchOgloszenieById,
  fetchOsiedla,
  fetchSpoldzielnie,
  requestAiValuation,
  updateOgloszenie,
} from '../../api/endpoints'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Form } from '../../components/ui/Form'
import { HttpErrorView } from '../../components/ui/HttpErrorView'
import { Input } from '../../components/ui/Input'
import { Skeleton } from '../../components/ui/Skeleton'
import { ValidationErrors } from '../../components/ui/ValidationErrors'
import { useAuth } from '../../context/useAuth'
import { useLanguage } from '../../context/useLanguage'
import {
  formatArea,
  formatCurrencyPln,
  formatPercent,
  formatPricePerM2,
} from '../../utils/formatters'
import { getFieldError } from '../../utils/formErrors'
import { LocationPickerMap } from './LocationPickerMap'
import { RentChangeNotice } from './RentChangeNotice'
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  buildListingPayload,
} from './rentNotice'

const EMPTY_VALUES = {
  tytul: '',
  opis: '',
  telefon_kontaktowy: '',
  zapisz_telefon_w_profilu: false,
  osiedle_id: '',
  spoldzielnia_id: '',
  cena: '',
  metraz: '',
  liczba_pokoi: '2',
  czynsz: '',
  pietro: '',
  rok_budowy: '',
  lat: '',
  lon: '',
  obrazek_url_input: '',
  aktywne: true,
}

function FormSkeleton() {
  return (
    <div className="arn-form-page-stack" aria-busy="true">
      <Skeleton width="180px" height="36px" />
      <div className="arn-listing-form-grid">
        <Card>
          <div style={{ display: 'grid', gap: '1rem' }}>
            <Skeleton width="60%" height="26px" />
            <Skeleton width="100%" height="44px" />
            <Skeleton width="100%" height="110px" />
            <Skeleton width="100%" height="44px" />
          </div>
        </Card>
        <Card>
          <Skeleton width="100%" height="360px" />
        </Card>
      </div>
    </div>
  )
}

export function ListingFormView() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const { user, token, isAdmin, setSession } = useAuth()
  const { lang, t } = useLanguage()
  const fileInputRef = useRef(null)
  const userPhoneRef = useRef(user?.telefon || '')

  const [osiedla, setOsiedla] = useState([])
  const [spoldzielnie, setSpoldzielnie] = useState([])
  const [values, setValues] = useState(EMPTY_VALUES)
  const [existingImageUrl, setExistingImageUrl] = useState(null)
  const [existingImagePath, setExistingImagePath] = useState(null)
  const [offerOwnerId, setOfferOwnerId] = useState(null)
  const [imageFile, setImageFile] = useState(null)
  const [imagePreviewUrl, setImagePreviewUrl] = useState(null)
  const [removeExistingImage, setRemoveExistingImage] = useState(false)
  const [imageClientError, setImageClientError] = useState('')
  const [dragActive, setDragActive] = useState(false)

  const [loadingInit, setLoadingInit] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const [deletingImage, setDeletingImage] = useState(false)

  const [aiLoading, setAiLoading] = useState(false)
  const [aiResult, setAiResult] = useState(null)
  const [aiError, setAiError] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    const requests = [
      fetchOsiedla({ signal: controller.signal }),
      fetchSpoldzielnie({ signal: controller.signal }),
    ]
    if (isEdit) {
      requests.push(fetchOgloszenieById(id, { signal: controller.signal }))
    }

    Promise.all(requests)
      .then(([districts, coops, offer]) => {
        if (!active) {
          return
        }
        setOsiedla(districts)
        setSpoldzielnie(coops)

        if (isEdit) {
          if (!offer) {
            setLoadError({ status: 404 })
            setLoadingInit(false)
            return
          }
          if (!isAdmin && user?.id !== offer.uzytkownik_id) {
            setLoadError({ status: 403 })
            setLoadingInit(false)
            return
          }

          const isExternalUrl =
            typeof offer.obrazek === 'string' &&
            (offer.obrazek.startsWith('http://') || offer.obrazek.startsWith('https://'))

          setOfferOwnerId(offer.uzytkownik_id ?? null)
          setValues({
            tytul: offer.tytul || '',
            opis: offer.opis || '',
            telefon_kontaktowy: offer.telefon_kontaktowy || (offer.uzytkownik_id === user?.id ? userPhoneRef.current : '') || '',
            zapisz_telefon_w_profilu: offer.uzytkownik_id === user?.id && !userPhoneRef.current,
            osiedle_id: offer.osiedle_id ? String(offer.osiedle_id) : '',
            spoldzielnia_id: offer.spoldzielnia_id ? String(offer.spoldzielnia_id) : '',
            cena: offer.cena !== null && offer.cena !== undefined ? String(offer.cena) : '',
            metraz: offer.metraz !== null && offer.metraz !== undefined ? String(offer.metraz) : '',
            liczba_pokoi:
              offer.liczba_pokoi !== null && offer.liczba_pokoi !== undefined
                ? String(offer.liczba_pokoi)
                : '2',
            czynsz: offer.czynsz !== null && offer.czynsz !== undefined ? String(offer.czynsz) : '',
            pietro: offer.pietro !== null && offer.pietro !== undefined ? String(offer.pietro) : '',
            rok_budowy:
              offer.rok_budowy !== null && offer.rok_budowy !== undefined
                ? String(offer.rok_budowy)
                : '',
            lat: offer.lat !== null && offer.lat !== undefined ? String(offer.lat) : '',
            lon: offer.lon !== null && offer.lon !== undefined ? String(offer.lon) : '',
            obrazek_url_input: isExternalUrl ? offer.obrazek : '',
            aktywne: Boolean(offer.aktywne),
          })
          setExistingImageUrl(offer.obrazek_url || null)
          setExistingImagePath(offer.obrazek || null)
        } else if (districts.length > 0) {
          const first = districts[0]
          setValues((prev) => ({
            ...prev,
            telefon_kontaktowy: prev.telefon_kontaktowy || userPhoneRef.current || '',
            zapisz_telefon_w_profilu: !userPhoneRef.current,
            osiedle_id: String(first.id),
            lat: first.centrum_lat ? String(Number(first.centrum_lat).toFixed(6)) : '',
            lon: first.centrum_lon ? String(Number(first.centrum_lon).toFixed(6)) : '',
          }))
        }

        setLoadError(null)
        setLoadingInit(false)
      })
      .catch((err) => {
        if (err?.raw?.code === 'ERR_CANCELED' || err?.raw?.name === 'CanceledError') {
          return
        }
        if (active) {
          setLoadError(err)
          setLoadingInit(false)
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [id, isEdit, isAdmin, user?.id])

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) {
        URL.revokeObjectURL(imagePreviewUrl)
      }
    }
  }, [imagePreviewUrl])

  const selectedOsiedle = useMemo(
    () => osiedla.find((item) => String(item.id) === String(values.osiedle_id)) || null,
    [osiedla, values.osiedle_id],
  )

  const selectedSpoldzielnia = useMemo(
    () => spoldzielnie.find((item) => String(item.id) === String(values.spoldzielnia_id)) || null,
    [spoldzielnie, values.spoldzielnia_id],
  )

  const filteredCoops = useMemo(() => {
    if (!selectedOsiedle) {
      return spoldzielnie
    }
    const matching = spoldzielnie.filter((coop) =>
      Array.isArray(coop.osiedla)
        ? coop.osiedla.some((d) => String(d.id) === String(selectedOsiedle.id))
        : false,
    )
    return matching.length > 0 ? matching : spoldzielnie
  }, [spoldzielnie, selectedOsiedle])

  const activePreviewUrl = useMemo(() => {
    if (imagePreviewUrl) {
      return imagePreviewUrl
    }
    if (removeExistingImage) {
      return null
    }
    const trimmed = values.obrazek_url_input.trim()
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed
    }
    return existingImageUrl
  }, [imagePreviewUrl, removeExistingImage, values.obrazek_url_input, existingImageUrl])

  const computedPriceM2 = useMemo(() => {
    const c = Number(String(values.cena).replace(',', '.'))
    const m = Number(String(values.metraz).replace(',', '.'))
    if (Number.isFinite(c) && c > 0 && Number.isFinite(m) && m > 0) {
      return c / m
    }
    return null
  }, [values.cena, values.metraz])

  const aiDiffPct = useMemo(() => {
    const suggested = Number(aiResult?.sugerowana_cena)
    const entered = Number(String(values.cena).replace(',', '.'))
    if (Number.isFinite(suggested) && suggested > 0 && Number.isFinite(entered) && entered > 0) {
      return ((entered - suggested) / suggested) * 100
    }
    return null
  }, [aiResult, values.cena])

  function updateField(field, value) {
    setValues((prev) => ({ ...prev, [field]: value }))
  }

  function handleSelectDistrict(nextId) {
    const match = osiedla.find((item) => String(item.id) === String(nextId))
    setValues((prev) => ({
      ...prev,
      osiedle_id: nextId,
      lat:
        !isEdit && match?.centrum_lat
          ? String(Number(match.centrum_lat).toFixed(6))
          : prev.lat || (match?.centrum_lat ? String(Number(match.centrum_lat).toFixed(6)) : ''),
      lon:
        !isEdit && match?.centrum_lon
          ? String(Number(match.centrum_lon).toFixed(6))
          : prev.lon || (match?.centrum_lon ? String(Number(match.centrum_lon).toFixed(6)) : ''),
    }))
    setAiResult(null)
  }

  function handlePickedFile(file) {
    if (!file) {
      return
    }
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setImageClientError(t('listingForm.image.invalidType'))
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setImageClientError(t('listingForm.image.tooLarge'))
      return
    }

    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl)
    }
    setImageClientError('')
    setImageFile(file)
    setImagePreviewUrl(URL.createObjectURL(file))
    setRemoveExistingImage(false)
    updateField('obrazek_url_input', '')
  }

  function handleClearSelectedFile() {
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl)
    }
    setImageFile(null)
    setImagePreviewUrl(null)
    setImageClientError('')
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  async function handleRemoveExistingImage() {
    if (imageFile) {
      handleClearSelectedFile()
      return
    }
    if (!isEdit || !existingImagePath) {
      updateField('obrazek_url_input', '')
      setRemoveExistingImage(true)
      return
    }

    setDeletingImage(true)
    setSubmitError(null)
    try {
      await deleteOgloszenieObrazek(id)
      setExistingImageUrl(null)
      setExistingImagePath(null)
      setRemoveExistingImage(false)
      updateField('obrazek_url_input', '')
    } catch (err) {
      setSubmitError(err)
    } finally {
      setDeletingImage(false)
    }
  }

  async function handleSuggestPrice() {
    const metraz = Number(String(values.metraz).replace(',', '.'))
    const pokoje = Number(values.liczba_pokoi)
    const czynsz =
      values.czynsz !== '' ? Number(String(values.czynsz).replace(',', '.')) : null

    if (!values.osiedle_id || !Number.isFinite(metraz) || metraz <= 0 || !Number.isFinite(pokoje) || pokoje < 1) {
      setAiError({ message: t('listingForm.ai.missingParams') })
      return
    }

    setAiLoading(true)
    setAiError(null)
    try {
      const payload = {
        osiedle_id: Number(values.osiedle_id),
        metraz,
        liczba_pokoi: Math.round(pokoje),
      }
      if (czynsz !== null && Number.isFinite(czynsz) && czynsz >= 0) {
        payload.czynsz = czynsz
      }
      const data = await requestAiValuation(payload)
      setAiResult(data)
    } catch (err) {
      setAiError(err)
    } finally {
      setAiLoading(false)
    }
  }

  function handleApplyAiPrice() {
    if (aiResult?.sugerowana_cena) {
      updateField('cena', String(Math.round(Number(aiResult.sugerowana_cena))))
    }
  }

  async function handleSubmit() {
    if (imageClientError) {
      return
    }
    setSubmitting(true)
    setSubmitError(null)

    try {
      const { body, isMultipart } = buildListingPayload({
        values,
        imageFile,
        removeExistingImage,
        isEdit,
      })

      const response = isEdit
        ? await updateOgloszenie(id, body, { isMultipart })
        : await createOgloszenie(body, { isMultipart })

      const savedPhone = values.telefon_kontaktowy.trim()
      const isEditingOwnOffer = !isEdit || offerOwnerId === user?.id
      if (
        isEditingOwnOffer
        && savedPhone
        && values.zapisz_telefon_w_profilu
        && user
        && token
      ) {
        setSession({ ...user, telefon: savedPhone }, token)
      }

      navigate('/moje-ogloszenia', {
        replace: true,
        state: {
          flash: {
            kind: 'saved',
            isEdit,
            title: response?.data?.tytul || values.tytul.trim(),
            listingId: response?.data?.id || id,
            rentReport: response?.zgloszenie_czynszu || null,
          },
        },
      })
    } catch (err) {
      setSubmitError(err)
    } finally {
      setSubmitting(false)
    }
  }

  if (loadingInit) {
    return <FormSkeleton />
  }

  if (loadError) {
    return <HttpErrorView code={loadError.status || 500} />
  }

  return (
    <div className="arn-form-page-stack">
      <div className="arn-detail-topbar">
        <Button variant="secondary" size="sm" to="/moje-ogloszenia">
          <ArrowLeft size={16} aria-hidden="true" />
          {t('listingForm.backToList')}
        </Button>
      </div>

      <header className="arn-form-page-header">
        <span className="arn-badge arn-badge--neutral">
          {isEdit ? t('listingForm.badgeEdit') : t('listingForm.badgeCreate')}
        </span>
        <h1 className="arn-page-title">
          {isEdit ? t('listingForm.titleEdit') : t('listingForm.titleCreate')}
        </h1>
        <p className="arn-page-subtitle">
          {isEdit ? t('listingForm.subtitleEdit') : t('listingForm.subtitleCreate')}
        </p>
      </header>

      <Form
        onSubmit={handleSubmit}
        loading={submitting}
        loadingLabel={isEdit ? t('listingForm.savingEdit') : t('listingForm.savingCreate')}
      >
        <div className="arn-listing-form-grid">
          <div className="arn-listing-form-main">
            <ValidationErrors error={submitError} />

            <Card title={t('listingForm.sections.basic')}>
              <div className="arn-form-stack">
                <Input
                  label={t('listingForm.fields.title')}
                  placeholder={t('listingForm.fields.titlePlaceholder')}
                  value={values.tytul}
                  onChange={(e) => updateField('tytul', e.target.value)}
                  error={getFieldError(submitError?.errors, 'tytul', lang)}
                />

                <div className="arn-field">
                  <label htmlFor="arn-opis" className="arn-label">
                    {t('listingForm.fields.description')}
                  </label>
                  <textarea
                    id="arn-opis"
                    rows={4}
                    className={`arn-input arn-textarea ${getFieldError(submitError?.errors, 'opis', lang) ? 'is-error' : ''}`.trim()}
                    placeholder={t('listingForm.fields.descriptionPlaceholder')}
                    value={values.opis}
                    onChange={(e) => updateField('opis', e.target.value)}
                  />
                  {getFieldError(submitError?.errors, 'opis', lang) ? (
                    <span className="arn-field-error" role="alert">
                      {getFieldError(submitError?.errors, 'opis', lang)}
                    </span>
                  ) : null}
                </div>

                <Input
                  label={t('listingForm.fields.phone')}
                  type="tel"
                  placeholder={t('listingForm.fields.phonePlaceholder')}
                  hint={t('listingForm.fields.phoneHint')}
                  value={values.telefon_kontaktowy}
                  onChange={(e) => updateField('telefon_kontaktowy', e.target.value)}
                  error={getFieldError(submitError?.errors, 'telefon_kontaktowy', lang)}
                  autoComplete="tel"
                />

                {(!isEdit || offerOwnerId === user?.id) && (!user?.telefon || (values.telefon_kontaktowy.trim() && values.telefon_kontaktowy.trim() !== user.telefon)) ? (
                  <label className="arn-switch-row">
                    <input
                      type="checkbox"
                      checked={Boolean(values.zapisz_telefon_w_profilu)}
                      onChange={(e) => updateField('zapisz_telefon_w_profilu', e.target.checked)}
                    />
                    <span>
                      <strong>{t('listingForm.fields.savePhoneLabel')}</strong>
                      <span className="arn-field-hint">{t('listingForm.fields.savePhoneHint')}</span>
                    </span>
                  </label>
                ) : null}

                <label className="arn-switch-row">
                  <input
                    type="checkbox"
                    checked={values.aktywne}
                    onChange={(e) => updateField('aktywne', e.target.checked)}
                  />
                  <span>
                    <strong>{t('listingForm.fields.activeLabel')}</strong>
                    <span className="arn-field-hint">{t('listingForm.fields.activeHint')}</span>
                  </span>
                </label>
              </div>
            </Card>

            <Card title={t('listingForm.sections.params')}>
              <div className="arn-form-two-col">
                <div className="arn-field">
                  <label htmlFor="arn-osiedle" className="arn-label">
                    {t('listingForm.fields.district')}
                  </label>
                  <select
                    id="arn-osiedle"
                    className={`arn-input ${getFieldError(submitError?.errors, 'osiedle_id', lang) ? 'is-error' : ''}`.trim()}
                    value={values.osiedle_id}
                    onChange={(e) => handleSelectDistrict(e.target.value)}
                  >
                    <option value="">{t('listingForm.fields.selectDistrict')}</option>
                    {osiedla.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nazwa}
                        {item.srednia_cena_m2 ? ` (${formatPricePerM2(item.srednia_cena_m2)})` : ''}
                      </option>
                    ))}
                  </select>
                  {getFieldError(submitError?.errors, 'osiedle_id', lang) ? (
                    <span className="arn-field-error" role="alert">
                      {getFieldError(submitError?.errors, 'osiedle_id', lang)}
                    </span>
                  ) : null}
                </div>

                <Input
                  label={t('listingForm.fields.area')}
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="52.5"
                  value={values.metraz}
                  onChange={(e) => updateField('metraz', e.target.value)}
                  error={getFieldError(submitError?.errors, 'metraz', lang)}
                />

                <Input
                  label={t('listingForm.fields.rooms')}
                  type="number"
                  step="1"
                  inputMode="numeric"
                  placeholder="2"
                  value={values.liczba_pokoi}
                  onChange={(e) => updateField('liczba_pokoi', e.target.value)}
                  error={getFieldError(submitError?.errors, 'liczba_pokoi', lang)}
                />

                <Input
                  label={t('listingForm.fields.floor')}
                  type="number"
                  step="1"
                  inputMode="numeric"
                  placeholder="3"
                  value={values.pietro}
                  onChange={(e) => updateField('pietro', e.target.value)}
                  error={getFieldError(submitError?.errors, 'pietro', lang)}
                />

                <Input
                  label={t('listingForm.fields.yearBuilt')}
                  type="number"
                  step="1"
                  inputMode="numeric"
                  placeholder="2018"
                  value={values.rok_budowy}
                  onChange={(e) => updateField('rok_budowy', e.target.value)}
                  error={getFieldError(submitError?.errors, 'rok_budowy', lang)}
                />
              </div>
            </Card>

            <Card
              title={t('listingForm.sections.priceAi')}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  loading={aiLoading}
                  onClick={handleSuggestPrice}
                >
                  <Sparkles size={15} aria-hidden="true" />
                  {t('listingForm.ai.suggestBtn')}
                </Button>
              }
            >
              <div className="arn-form-stack">
                <div className="arn-form-two-col">
                  <Input
                    label={t('listingForm.fields.price')}
                    type="number"
                    step="100"
                    inputMode="decimal"
                    placeholder="520000"
                    value={values.cena}
                    onChange={(e) => updateField('cena', e.target.value)}
                    error={getFieldError(submitError?.errors, 'cena', lang)}
                    hint={
                      computedPriceM2 !== null
                        ? `${t('listingForm.fields.pricePerM2Hint')}: ${formatPricePerM2(computedPriceM2)}`
                        : ''
                    }
                  />
                </div>

                {aiError ? (
                  <div className="arn-alert arn-alert--danger" role="alert">
                    <p className="arn-alert-message">{aiError.message}</p>
                  </div>
                ) : null}

                {aiResult ? (
                  <div className="arn-ai-suggest-box" role="status">
                    <div className="arn-ai-suggest-main">
                      <div>
                        <span className="arn-ai-suggest-label">
                          {t('listingForm.ai.resultLabel')}
                        </span>
                        <strong className="mono arn-ai-suggest-price">
                          {formatCurrencyPln(aiResult.sugerowana_cena)}
                        </strong>
                        <span className="mono arn-field-hint">
                          {formatPricePerM2(aiResult.cena_m2)}
                          {aiResult.model ? ` · ${aiResult.model}` : ''}
                          {aiResult.mae ? ` · MAE ${formatCurrencyPln(aiResult.mae)}` : ''}
                        </span>
                      </div>
                      <Button variant="primary" size="sm" onClick={handleApplyAiPrice}>
                        {t('listingForm.ai.applyBtn')}
                      </Button>
                    </div>
                    {aiDiffPct !== null ? (
                      <p className="arn-ai-suggest-diff">
                        {t('listingForm.ai.diffLabel')}{' '}
                        <strong className="mono">
                          {aiDiffPct > 0 ? '+' : ''}
                          {formatPercent(aiDiffPct, 1)}
                        </strong>
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </Card>

            <Card
              title={t('listingForm.sections.coopRent')}
              subtitle={t('listingForm.sections.coopRentSub')}
            >
              <div className="arn-form-stack">
                <div className="arn-form-two-col">
                  <div className="arn-field">
                    <label htmlFor="arn-spoldzielnia" className="arn-label">
                      {t('listingForm.fields.coop')}
                    </label>
                    <select
                      id="arn-spoldzielnia"
                      className={`arn-input ${getFieldError(submitError?.errors, 'spoldzielnia_id', lang) ? 'is-error' : ''}`.trim()}
                      value={values.spoldzielnia_id}
                      onChange={(e) => updateField('spoldzielnia_id', e.target.value)}
                    >
                      <option value="">{t('listingForm.fields.noCoop')}</option>
                      {filteredCoops.map((coop) => (
                        <option key={coop.id} value={coop.id}>
                          {coop.skrot ? `${coop.skrot} — ${coop.nazwa}` : coop.nazwa} (
                          {Number(coop.aktualny_czynsz_m2).toFixed(2)} zł/m²)
                        </option>
                      ))}
                    </select>
                    {getFieldError(submitError?.errors, 'spoldzielnia_id', lang) ? (
                      <span className="arn-field-error" role="alert">
                        {getFieldError(submitError?.errors, 'spoldzielnia_id', lang)}
                      </span>
                    ) : null}
                  </div>

                  <Input
                    label={t('listingForm.fields.rent')}
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    placeholder="520"
                    value={values.czynsz}
                    onChange={(e) => updateField('czynsz', e.target.value)}
                    error={getFieldError(submitError?.errors, 'czynsz', lang)}
                    hint={t('listingForm.fields.rentHint')}
                  />
                </div>

                <RentChangeNotice
                  czynsz={values.czynsz}
                  metraz={values.metraz}
                  spoldzielnia={selectedSpoldzielnia}
                />
              </div>
            </Card>

            <Card
              title={t('listingForm.sections.image')}
              subtitle={t('listingForm.sections.imageSub')}
            >
              <div className="arn-form-stack">
                <div
                  className={`arn-upload-dropzone ${dragActive ? 'is-drag' : ''}`.trim()}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setDragActive(true)
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault()
                    setDragActive(false)
                    const file = e.dataTransfer?.files?.[0]
                    handlePickedFile(file)
                  }}
                >
                  <Upload size={22} aria-hidden="true" />
                  <div>
                    <strong>{t('listingForm.image.dropTitle')}</strong>
                    <p className="arn-field-hint">{t('listingForm.image.dropHint')}</p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="arn-sr-only"
                    id="arn-image-upload"
                    onChange={(e) => handlePickedFile(e.target.files?.[0])}
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <ImagePlus size={15} aria-hidden="true" />
                    {t('listingForm.image.pickFileBtn')}
                  </Button>
                </div>

                {imageClientError ? (
                  <span className="arn-field-error" role="alert">
                    {imageClientError}
                  </span>
                ) : null}

                {getFieldError(submitError?.errors, 'obrazek', lang) ? (
                  <span className="arn-field-error" role="alert">
                    {getFieldError(submitError?.errors, 'obrazek', lang)}
                  </span>
                ) : null}

                <Input
                  label={t('listingForm.image.urlLabel')}
                  type="url"
                  placeholder="https://upload.wikimedia.org/..."
                  value={values.obrazek_url_input}
                  onChange={(e) => {
                    handleClearSelectedFile()
                    setRemoveExistingImage(false)
                    updateField('obrazek_url_input', e.target.value)
                  }}
                  hint={t('listingForm.image.urlHint')}
                />

                {activePreviewUrl ? (
                  <div className="arn-image-preview-wrap">
                    <div className="arn-image-preview-frame">
                      <img
                        src={activePreviewUrl}
                        alt={values.tytul || t('listingForm.image.previewAlt')}
                        className="arn-image-preview-img"
                      />
                    </div>
                    <div className="arn-image-preview-footer">
                      <span className="arn-field-hint">
                        {imageFile
                          ? `${imageFile.name} (${Math.round(imageFile.size / 1024)} KB)`
                          : t('listingForm.image.ratioNote')}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        loading={deletingImage}
                        onClick={handleRemoveExistingImage}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        {t('listingForm.image.removeBtn')}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="arn-image-preview-empty">
                    <Building2 size={24} aria-hidden="true" />
                    <span>{t('listingForm.image.emptyPreview')}</span>
                  </div>
                )}
              </div>
            </Card>
          </div>

          <aside className="arn-listing-form-side">
            <div className="arn-listing-form-sticky">
              <Card>
                <LocationPickerMap
                  osiedla={osiedla}
                  selectedOsiedleId={values.osiedle_id}
                  lat={values.lat}
                  lon={values.lon}
                  onChangeCoords={(nextLat, nextLon) => {
                    setValues((prev) => ({
                      ...prev,
                      lat: String(nextLat),
                      lon: String(nextLon),
                    }))
                  }}
                  onSelectOsiedle={(nextId) => {
                    updateField('osiedle_id', nextId)
                  }}
                />
              </Card>

              <Card title={t('listingForm.summary.title')}>
                <dl className="arn-form-summary-list">
                  <div>
                    <dt>{t('listingForm.fields.district')}</dt>
                    <dd>{selectedOsiedle?.nazwa || '—'}</dd>
                  </div>
                  <div>
                    <dt>{t('listingForm.fields.area')}</dt>
                    <dd className="mono">{values.metraz ? formatArea(values.metraz) : '—'}</dd>
                  </div>
                  <div>
                    <dt>{t('listingForm.fields.price')}</dt>
                    <dd className="mono">{values.cena ? formatCurrencyPln(values.cena) : '—'}</dd>
                  </div>
                  <div>
                    <dt>{t('listingForm.summary.priceM2')}</dt>
                    <dd className="mono">
                      {computedPriceM2 !== null ? formatPricePerM2(computedPriceM2) : '—'}
                    </dd>
                  </div>
                </dl>

                <div className="arn-form-submit-stack">
                  <Button type="submit" variant="primary" loading={submitting}>
                    {isEdit ? t('listingForm.submitEdit') : t('listingForm.submitCreate')}
                  </Button>
                  <Button variant="ghost" to="/moje-ogloszenia" disabled={submitting}>
                    {t('listingForm.cancelBtn')}
                  </Button>
                </div>
              </Card>
            </div>
          </aside>
        </div>
      </Form>
    </div>
  )
}
