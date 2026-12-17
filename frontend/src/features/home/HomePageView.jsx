import { ArrowRight, Calculator, Map } from 'lucide-react'
import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { fetchOgloszenia, fetchOsiedla, fetchSpoldzielnie } from '../../api/endpoints'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { Skeleton } from '../../components/ui/Skeleton'
import { StatTile } from '../../components/ui/StatTile'
import { useLanguage } from '../../context/useLanguage'
import { formatPricePerM2 } from '../../utils/formatters'
import { ListingCard } from '../listings/ListingCard'
import { CooperativesTable } from './CooperativesTable'
import { HomePageSkeleton } from './HomePageSkeleton'

const RzeszowOverviewMap = lazy(() =>
  import('./RzeszowOverviewMap').then((m) => ({ default: m.RzeszowOverviewMap }))
)

const CACHE_TTL_MS = 60_000
let homeCache = null

function getFreshCache() {
  if (homeCache && Date.now() - homeCache.timestamp < CACHE_TTL_MS) {
    return homeCache.data
  }
  return null
}

function isCanceledError(err) {
  return err?.raw?.code === 'ERR_CANCELED' || err?.raw?.name === 'CanceledError'
}

export function HomePageView() {
  const { t } = useLanguage()
  const [state, setState] = useState(() => {
    const cached = getFreshCache()
    if (cached) {
      return { ...cached, loading: false, error: null }
    }
    return {
      loading: true,
      error: null,
      osiedla: [],
      totalOffers: null,
      latestOffers: [],
      spoldzielnie: [],
    }
  })

  const fetchAll = useCallback(async (signal) => {
    const [osiedla, ogloszeniaRes, spoldzielnie] = await Promise.all([
      fetchOsiedla({ signal }),
      fetchOgloszenia({ per_page: 6, sort_by: 'created_at', sort_dir: 'desc' }, { signal }),
      fetchSpoldzielnie({ signal }),
    ])
    const data = {
      osiedla,
      totalOffers: ogloszeniaRes.meta?.total ?? ogloszeniaRes.items.length,
      latestOffers: ogloszeniaRes.items,
      spoldzielnie,
    }
    homeCache = { data, timestamp: Date.now() }
    return {
      loading: false,
      error: null,
      ...data,
    }
  }, [])

  const handleRetry = useCallback(() => {
    homeCache = null
    setState((prev) => ({ ...prev, loading: true, error: null }))
    fetchAll()
      .then((nextState) => setState(nextState))
      .catch((err) => {
        if (!isCanceledError(err)) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: err?.message || 'FETCH_ERROR',
          }))
        }
      })
  }, [fetchAll])

  useEffect(() => {
    if (getFreshCache()) {
      return undefined
    }

    const controller = new AbortController()
    fetchAll(controller.signal)
      .then((nextState) => setState(nextState))
      .catch((err) => {
        if (!isCanceledError(err)) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: err?.message || 'FETCH_ERROR',
          }))
        }
      })

    return () => controller.abort()
  }, [fetchAll])

  if (state.error) {
    return (
      <Card>
        <EmptyState
          variant="error"
          title={t('home.errorTitle')}
          description={state.error === 'FETCH_ERROR' ? t('home.errorFallback') : state.error}
          onRetry={handleRetry}
        />
      </Card>
    )
  }

  const cenyM2 = state.osiedla
    .map((o) => Number(o.srednia_cena_m2))
    .filter((v) => Number.isFinite(v) && v > 0)
  const sredniaCenaM2 =
    cenyM2.length > 0 ? cenyM2.reduce((a, b) => a + b, 0) / cenyM2.length : null

  return (
    <div className="arn-home-stack">
      <section className="arn-hero-bar">
        <div>
          <h1>{t('home.heroTitle')}</h1>
          <p>{t('home.heroDesc')}</p>
        </div>
        <div className="arn-hero-actions">
          <Button variant="primary" to="/wycena">
            <Calculator size={16} aria-hidden="true" />
            {t('home.calcBtn')}
          </Button>
          <Button variant="secondary" to="/mapa">
            <Map size={16} aria-hidden="true" />
            {t('home.mapBtn')}
          </Button>
        </div>
      </section>

      {state.loading ? (
        <HomePageSkeleton label={t('home.loadingTitle')} />
      ) : (
        <>
          <section className="arn-stats-grid" aria-label={t('home.statsAria')}>
            <StatTile
              label={t('home.statOffersLabel')}
              value={state.totalOffers ?? '—'}
              meta={t('home.statOffersMeta')}
            />
            <StatTile
              label={t('home.statDistrictsLabel')}
              value={state.osiedla.length}
              meta={t('home.statDistrictsMeta')}
            />
            <StatTile
              label={t('home.statAvgLabel')}
              value={formatPricePerM2(sredniaCenaM2)}
              meta={`${t('home.statAvgMetaPrefix')} ${state.osiedla.length} ${t('home.statAvgMetaSuffix')}`}
            />
            <StatTile
              label={t('home.statCoopsLabel')}
              value={state.spoldzielnie.length}
              meta={t('home.statCoopsMeta')}
            />
          </section>

          <section className="arn-bento-main">
            <Card
              title={t('home.mapCardTitle')}
              subtitle={t('home.mapCardSub')}
              action={
                <Button variant="ghost" size="sm" to="/mapa">
                  {t('home.fullMapBtn')}
                  <ArrowRight size={15} aria-hidden="true" />
                </Button>
              }
            >
              <Suspense
                fallback={
                  <Skeleton className="arn-skeleton-map" width="100%" height="360px" />
                }
              >
                <RzeszowOverviewMap osiedla={state.osiedla} />
              </Suspense>
            </Card>

            <Card
              title={t('home.coopsCardTitle')}
              subtitle={t('home.coopsCardSub')}
            >
              <CooperativesTable spoldzielnie={state.spoldzielnie} />
            </Card>
          </section>

          <Card
            title={t('home.listingsTitle')}
            subtitle={t('home.listingsSub')}
            action={
              <Button variant="secondary" size="sm" to="/oferty">
                {t('home.allListingsBtn')}
                <ArrowRight size={15} aria-hidden="true" />
              </Button>
            }
          >
            {state.latestOffers.length > 0 ? (
              <div className="arn-listings-grid">
                {state.latestOffers.map((offer) => (
                  <ListingCard key={offer.id} listing={offer} />
                ))}
              </div>
            ) : (
              <EmptyState
                variant="empty"
                title={t('listings.emptyTitle')}
                description={t('listings.emptyDesc')}
              />
            )}
          </Card>
        </>
      )}
    </div>
  )
}
