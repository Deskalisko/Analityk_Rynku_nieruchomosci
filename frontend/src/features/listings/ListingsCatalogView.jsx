import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { fetchOgloszenia, fetchOsiedla } from '../../api/endpoints'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { LoadingOverlay } from '../../components/ui/LoadingOverlay'
import { useLanguage } from '../../context/useLanguage'
import { ListingCard } from './ListingCard'
import { ListingCardSkeleton } from './ListingCardSkeleton'
import { ListingsFilterBar } from './ListingsFilterBar'
import { ListingsPagination } from './ListingsPagination'
import {
  DEFAULT_FILTERS,
  buildApiParamsFromFilters,
  buildSearchParamsFromFilters,
  parseFiltersFromSearchParams,
} from './listingFilters'

const SKELETON_ITEMS = [0, 1, 2, 3, 4, 5]

function isCanceledError(err) {
  return err?.raw?.code === 'ERR_CANCELED' || err?.raw?.name === 'CanceledError'
}

export function ListingsCatalogView() {
  const { t } = useLanguage()
  const [searchParams, setSearchParams] = useSearchParams()
  const [osiedla, setOsiedla] = useState([])
  const [state, setState] = useState({
    settledKey: '',
    hasLoadedOnce: false,
    items: [],
    meta: null,
    error: null,
  })
  const [reloadTick, setReloadTick] = useState(0)

  const filters = useMemo(
    () => parseFiltersFromSearchParams(searchParams),
    [searchParams]
  )

  const apiParams = useMemo(() => buildApiParamsFromFilters(filters), [filters])
  const requestKey = useMemo(
    () => `${JSON.stringify(apiParams)}:${reloadTick}`,
    [apiParams, reloadTick]
  )
  const loading = state.settledKey !== requestKey

  const updateFilters = useCallback(
    (patch) => {
      const next = { ...filters, ...patch }
      const nextParams = buildSearchParamsFromFilters(next)
      setSearchParams(nextParams, { replace: false })
    },
    [filters, setSearchParams]
  )

  const resetFilters = useCallback(() => {
    setSearchParams(buildSearchParamsFromFilters(DEFAULT_FILTERS), { replace: false })
  }, [setSearchParams])

  const handlePageChange = useCallback(
    (nextPage) => {
      updateFilters({ page: nextPage })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    },
    [updateFilters]
  )

  useEffect(() => {
    const controller = new AbortController()
    fetchOsiedla({ signal: controller.signal })
      .then((list) => setOsiedla(list))
      .catch((err) => {
        if (!isCanceledError(err)) {
          setOsiedla([])
        }
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    fetchOgloszenia(apiParams, { signal: controller.signal })
      .then((res) => {
        setState({
          settledKey: requestKey,
          hasLoadedOnce: true,
          items: res.items,
          meta: res.meta,
          error: null,
        })
      })
      .catch((err) => {
        if (isCanceledError(err)) {
          return
        }
        setState((prev) => ({
          ...prev,
          settledKey: requestKey,
          hasLoadedOnce: true,
          error: err,
        }))
      })

    return () => controller.abort()
  }, [apiParams, requestKey])

  const validationErrors = state.error?.status === 422 ? state.error.errors : {}
  const validationMessage = state.error?.status === 422 ? state.error.message : ''
  const isFatalError = Boolean(state.error && state.error.status !== 422)

  return (
    <div className="arn-catalog-stack">
      <section className="arn-hero-bar">
        <div>
          <h1>{t('listings.pageTitle')}</h1>
          <p>{t('listings.pageDesc')}</p>
        </div>
        <div className="arn-hero-actions">
          <Button variant="secondary" to="/mapa">
            {t('home.mapBtn')}
          </Button>
          <Button variant="primary" to="/wycena">
            {t('home.calcBtn')}
          </Button>
        </div>
      </section>

      <ListingsFilterBar
        filters={filters}
        osiedla={osiedla}
        loading={loading && state.hasLoadedOnce}
        totalCount={state.meta?.total ?? null}
        validationErrors={validationErrors}
        validationMessage={validationMessage}
        onUpdateFilters={updateFilters}
        onResetFilters={resetFilters}
      />

      {loading && !state.hasLoadedOnce ? (
        <section className="arn-listings-grid" aria-label={t('listings.loadingLabel')}>
          {SKELETON_ITEMS.map((idx) => (
            <ListingCardSkeleton key={idx} />
          ))}
        </section>
      ) : isFatalError ? (
        <Card>
          <EmptyState
            variant="error"
            title={t('listings.errorTitle')}
            description={state.error?.message || t('listings.errorDesc')}
            onRetry={() => setReloadTick((n) => n + 1)}
          />
        </Card>
      ) : state.items.length === 0 ? (
        <Card>
          <EmptyState
            variant="empty"
            title={t('listings.emptyTitle')}
            description={t('listings.emptyDesc')}
            onRetry={resetFilters}
          />
        </Card>
      ) : (
        <LoadingOverlay active={loading} label={t('listings.loadingLabel')}>
          <section className="arn-listings-grid" aria-label={t('listings.gridAria')}>
            {state.items.map((item) => (
              <ListingCard key={item.id} listing={item} />
            ))}
          </section>
        </LoadingOverlay>
      )}

      {!isFatalError && (
        <ListingsPagination meta={state.meta} onPageChange={handlePageChange} />
      )}
    </div>
  )
}
