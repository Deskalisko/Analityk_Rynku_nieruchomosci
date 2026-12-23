import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { deleteOgloszenie, fetchOgloszenia } from '../../api/endpoints'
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
  formatPricePerM2,
  formatRentPerM2,
} from '../../utils/formatters'

function MyListingsSkeleton() {
  return (
    <div className="arn-my-listings-list" aria-busy="true">
      {[1, 2, 3].map((n) => (
        <Card key={n}>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <Skeleton width="128px" height="86px" />
            <div style={{ flex: 1, display: 'grid', gap: '0.5rem' }}>
              <Skeleton width="45%" height="22px" />
              <Skeleton width="70%" height="16px" />
              <Skeleton width="35%" height="16px" />
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}

export function MyListingsView() {
  const { user } = useAuth()
  const { t } = useLanguage()
  const location = useLocation()
  const navigate = useNavigate()

  const [items, setItems] = useState([])
  const [settledKey, setSettledKey] = useState('')
  const [error, setError] = useState(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [flash, setFlash] = useState(() => location.state?.flash || null)
  const [reloadTick, setReloadTick] = useState(0)
  const userId = user?.id ?? null
  const requestKey = `${userId}:${reloadTick}`
  const loading = Boolean(userId) && settledKey !== requestKey

  useEffect(() => {
    if (location.state?.flash) {
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location.pathname, location.state, navigate])

  useEffect(() => {
    if (!userId) {
      return undefined
    }
    const controller = new AbortController()
    let active = true

    fetchOgloszenia(
      {
        uzytkownik_id: userId,
        wszystkie: 1,
        per_page: 100,
        sort_by: 'created_at',
        sort_dir: 'desc',
      },
      { signal: controller.signal },
    )
      .then((res) => {
        if (!active) {
          return
        }
        setItems(res.items || [])
        setError(null)
        setSettledKey(requestKey)
      })
      .catch((err) => {
        if (err?.raw?.code === 'ERR_CANCELED' || err?.raw?.name === 'CanceledError') {
          return
        }
        if (active) {
          setError(err)
          setSettledKey(requestKey)
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [userId, requestKey])

  const stats = useMemo(() => {
    const active = items.filter((it) => it.aktywne).length
    const hidden = items.length - active
    const withAi = items.filter(
      (it) => it.sugerowana_cena_ai !== null && it.sugerowana_cena_ai !== undefined,
    ).length
    return { total: items.length, active, hidden, withAi }
  }, [items])

  const visibleItems = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return items.filter((it) => {
      if (statusFilter === 'active' && !it.aktywne) {
        return false
      }
      if (statusFilter === 'hidden' && it.aktywne) {
        return false
      }
      if (!needle) {
        return true
      }
      return (
        String(it.tytul || '').toLowerCase().includes(needle) ||
        String(it.osiedle?.nazwa || '').toLowerCase().includes(needle)
      )
    })
  }, [items, search, statusFilter])

  async function handleConfirmDelete(listingId) {
    setDeletingId(listingId)
    try {
      await deleteOgloszenie(listingId)
      setItems((prev) => prev.filter((item) => item.id !== listingId))
      setConfirmDeleteId(null)
      setFlash({ kind: 'deleted' })
    } catch (err) {
      setError(err)
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="arn-my-listings-stack">
      <header className="arn-my-listings-header">
        <div>
          <span className="arn-badge arn-badge--neutral">{t('myListings.badge')}</span>
          <h1 className="arn-page-title">{t('myListings.title')}</h1>
          <p className="arn-page-subtitle">{t('myListings.subtitle')}</p>
        </div>
        <Button variant="primary" to="/moje-ogloszenia/nowe">
          <Plus size={17} aria-hidden="true" />
          {t('myListings.addBtn')}
        </Button>
      </header>

      {flash ? (
        <div className="arn-flash-stack">
          <div className="arn-alert arn-alert--success" role="status">
            <div className="arn-alert-head">
              <CheckCircle2 size={18} aria-hidden="true" />
              <strong>
                {flash.kind === 'deleted'
                  ? t('myListings.flash.deletedTitle')
                  : flash.isEdit
                    ? t('myListings.flash.updatedTitle')
                    : t('myListings.flash.createdTitle')}
              </strong>
              <button
                type="button"
                className="arn-alert-dismiss"
                onClick={() => setFlash(null)}
                aria-label={t('myListings.flash.dismiss')}
              >
                ×
              </button>
            </div>
            {flash.title ? <p className="arn-alert-message">{flash.title}</p> : null}
          </div>

          {flash.rentReport?.wykryto_zmiane ? (
            <div className="arn-rent-notice is-changed" role="alert">
              <AlertTriangle size={18} aria-hidden="true" />
              <div className="arn-rent-notice-body">
                <div className="arn-rent-notice-head">
                  <strong>
                    {flash.rentReport.utworzono_zgloszenie
                      ? t('myListings.flash.rentCreatedTitle')
                      : t('myListings.flash.rentExistingTitle')}
                  </strong>
                  <span className="mono arn-rent-delta">
                    {formatRentPerM2(flash.rentReport.aktualna_stawka_m2)} →{' '}
                    {formatRentPerM2(flash.rentReport.wyliczona_stawka_m2)}
                  </span>
                </div>
                <p className="arn-rent-notice-desc">
                  {flash.rentReport.spoldzielnia_skrot
                    ? `${flash.rentReport.spoldzielnia_skrot} · `
                    : ''}
                  {t('myListings.flash.rentReportPrefix')} #{flash.rentReport.zgloszenie_id}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <section className="arn-my-kpi-row" aria-label={t('myListings.kpiLabel')}>
        <div className="arn-my-kpi">
          <span className="arn-my-kpi-label">{t('myListings.kpiTotal')}</span>
          <strong className="mono arn-my-kpi-val">{stats.total}</strong>
        </div>
        <div className="arn-my-kpi">
          <span className="arn-my-kpi-label">{t('myListings.kpiActive')}</span>
          <strong className="mono arn-my-kpi-val">{stats.active}</strong>
        </div>
        <div className="arn-my-kpi">
          <span className="arn-my-kpi-label">{t('myListings.kpiHidden')}</span>
          <strong className="mono arn-my-kpi-val">{stats.hidden}</strong>
        </div>
        <div className="arn-my-kpi">
          <span className="arn-my-kpi-label">{t('myListings.kpiAi')}</span>
          <strong className="mono arn-my-kpi-val">{stats.withAi}</strong>
        </div>
      </section>

      <div className="arn-my-toolbar">
        <div className="arn-my-search-wrap">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            className="arn-input arn-my-search-input"
            placeholder={t('myListings.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="arn-segmented" role="group" aria-label={t('myListings.statusFilterLabel')}>
          {['all', 'active', 'hidden'].map((mode) => (
            <button
              key={mode}
              type="button"
              className={`arn-seg-btn ${statusFilter === mode ? 'is-active' : ''}`.trim()}
              onClick={() => setStatusFilter(mode)}
            >
              {t(`myListings.status.${mode}`)}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <HttpErrorView
          code={error.status || 500}
          onRetry={() => setReloadTick((n) => n + 1)}
        />
      ) : loading ? (
        <MyListingsSkeleton />
      ) : visibleItems.length === 0 ? (
        <Card>
          <div className="arn-my-empty">
            <Building2 size={32} aria-hidden="true" />
            <h2>{t('myListings.emptyTitle')}</h2>
            <p>{t('myListings.emptyDesc')}</p>
            <Button variant="primary" to="/moje-ogloszenia/nowe">
              <Plus size={16} aria-hidden="true" />
              {t('myListings.addBtn')}
            </Button>
          </div>
        </Card>
      ) : (
        <div className="arn-my-listings-list">
          {visibleItems.map((offer) => {
            const rentM2 =
              offer.czynsz !== null && offer.czynsz !== undefined && offer.metraz > 0
                ? Number(offer.czynsz) / Number(offer.metraz)
                : null
            const isConfirming = confirmDeleteId === offer.id

            return (
              <Card key={offer.id} className="arn-my-listing-card">
                <div className="arn-my-listing-row">
                  <div className="arn-my-listing-thumb">
                    {offer.obrazek_url ? (
                      <img
                        src={offer.obrazek_url}
                        alt={offer.tytul}
                        className="arn-my-listing-img"
                      />
                    ) : (
                      <Building2 size={24} aria-hidden="true" />
                    )}
                  </div>

                  <div className="arn-my-listing-body">
                    <div className="arn-my-listing-badges">
                      <Badge variant={offer.aktywne ? 'accent' : 'neutral'}>
                        {offer.aktywne ? t('myListings.activeBadge') : t('myListings.hiddenBadge')}
                      </Badge>
                      <ClusterBadge klastrId={offer.klastr_id} label={offer.nazwa_klastra} />
                    </div>
                    <h2 className="arn-my-listing-title">{offer.tytul}</h2>
                    <div className="arn-my-listing-meta">
                      {offer.osiedle?.nazwa ? (
                        <span className="arn-listing-meta-item">
                          <MapPin size={14} aria-hidden="true" />
                          {offer.osiedle.nazwa}
                        </span>
                      ) : null}
                      <span className="mono">{formatArea(offer.metraz)}</span>
                      <span className="mono">
                        {offer.liczba_pokoi} {t('myListings.roomsShort')}
                      </span>
                      {rentM2 !== null ? (
                        <span className="mono">
                          {t('myListings.rentLabel')}: {formatRentPerM2(rentM2)}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="arn-my-listing-price">
                    <strong className="mono">{formatCurrencyPln(offer.cena)}</strong>
                    <span className="mono">{formatPricePerM2(offer.cena_m2)}</span>
                    {offer.sugerowana_cena_ai ? (
                      <span className="arn-my-ai-hint mono">
                        AI: {formatCurrencyPln(offer.sugerowana_cena_ai)}
                      </span>
                    ) : null}
                  </div>

                  <div className="arn-my-listing-actions">
                    <Button variant="ghost" size="sm" to={`/oferty/${offer.id}`}>
                      <ExternalLink size={15} aria-hidden="true" />
                      {t('myListings.viewBtn')}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      to={`/moje-ogloszenia/${offer.id}/edytuj`}
                    >
                      <Pencil size={15} aria-hidden="true" />
                      {t('myListings.editBtn')}
                    </Button>
                    {!isConfirming ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmDeleteId(offer.id)}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                        {t('myListings.deleteBtn')}
                      </Button>
                    ) : null}
                  </div>
                </div>

                {isConfirming ? (
                  <div className="arn-inline-confirm" role="alert">
                    <span>{t('myListings.deleteConfirmText')}</span>
                    <div className="arn-inline-confirm-actions">
                      <Button
                        variant="danger"
                        size="sm"
                        loading={deletingId === offer.id}
                        onClick={() => handleConfirmDelete(offer.id)}
                      >
                        {t('myListings.deleteConfirmBtn')}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={deletingId === offer.id}
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        {t('myListings.cancelBtn')}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
