import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { fetchOsiedla } from '../../api/endpoints'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { Skeleton } from '../../components/ui/Skeleton'
import { useLanguage } from '../../context/useLanguage'
import { ListingsFilterBar } from '../listings/ListingsFilterBar'
import {
  DEFAULT_FILTERS,
  buildApiParamsFromFilters,
  buildSearchParamsFromFilters,
  parseFiltersFromSearchParams,
} from '../listings/listingFilters'
import { RzeszowListingsMap } from './RzeszowListingsMap'
import { MAP_COLOR_MODES, fetchAllFilteredListings } from './mapHelpers'

function isCanceledError(err) {
  return err?.raw?.code === 'ERR_CANCELED' || err?.raw?.name === 'CanceledError'
}

export function RzeszowMapView() {
  const { t } = useLanguage()
  const [searchParams, setSearchParams] = useSearchParams()
  const [osiedla, setOsiedla] = useState([])
  const [showBoundaries, setShowBoundaries] = useState(true)
  const [reloadTick, setReloadTick] = useState(0)
  const [state, setState] = useState({
    settledKey: '',
    hasLoadedOnce: false,
    items: [],
    total: null,
    error: null,
  })

  const rawColorMode = searchParams.get('color')
  const colorMode = MAP_COLOR_MODES.includes(rawColorMode) ? rawColorMode : 'cena'
  const highlightedListingId = searchParams.get('oferta_id') || ''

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
    (patch, { clearHighlight = false } = {}) => {
      const next = { ...filters, ...patch }
      const nextParams = buildSearchParamsFromFilters(next)
      if (colorMode !== 'cena') {
        nextParams.set('color', colorMode)
      }
      if (!clearHighlight && highlightedListingId) {
        nextParams.set('oferta_id', highlightedListingId)
      }
      setSearchParams(nextParams, { replace: false })
    },
    [filters, colorMode, highlightedListingId, setSearchParams]
  )

  const resetFilters = useCallback(() => {
    const nextParams = buildSearchParamsFromFilters(DEFAULT_FILTERS)
    if (colorMode !== 'cena') {
      nextParams.set('color', colorMode)
    }
    setSearchParams(nextParams, { replace: false })
  }, [colorMode, setSearchParams])

  const handleClearHighlight = useCallback(() => {
    const nextParams = buildSearchParamsFromFilters(filters)
    if (colorMode !== 'cena') {
      nextParams.set('color', colorMode)
    }
    setSearchParams(nextParams, { replace: true })
  }, [filters, colorMode, setSearchParams])

  const handleColorModeChange = useCallback(
    (nextMode) => {
      const nextParams = buildSearchParamsFromFilters(filters)
      if (nextMode !== 'cena') {
        nextParams.set('color', nextMode)
      }
      if (highlightedListingId) {
        nextParams.set('oferta_id', highlightedListingId)
      }
      setSearchParams(nextParams, { replace: false })
    },
    [filters, highlightedListingId, setSearchParams]
  )

  const listQueryString = useMemo(() => {
    const params = buildSearchParamsFromFilters(filters)
    const str = params.toString()
    return str ? `?${str}` : ''
  }, [filters])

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

    fetchAllFilteredListings(apiParams, { signal: controller.signal })
      .then((res) => {
        setState({
          settledKey: requestKey,
          hasLoadedOnce: true,
          items: res.items,
          total: res.total,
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
          <h1>{t('map.pageTitle')}</h1>
          <p>{t('map.pageDesc')}</p>
        </div>
        <div className="arn-hero-actions">
          <Button variant="secondary" to={`/oferty${listQueryString}`}>
            {t('listingDetail.allOffersBtn')}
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
        totalCount={state.total}
        validationErrors={validationErrors}
        validationMessage={validationMessage}
        onUpdateFilters={updateFilters}
        onResetFilters={resetFilters}
        hidePerPage
        hideSort
        defaultOpen={false}
      />

      {loading && !state.hasLoadedOnce ? (
        <Card>
          <Skeleton className="arn-skeleton-map arn-skeleton-map--tall" />
        </Card>
      ) : isFatalError ? (
        <Card>
          <EmptyState
            variant="error"
            title={t('listings.errorTitle')}
            description={state.error?.message || t('listings.errorDesc')}
            onRetry={() => setReloadTick((n) => n + 1)}
          />
        </Card>
      ) : (
        <>
          <RzeszowListingsMap
            listings={state.items}
            osiedla={osiedla}
            selectedOsiedleId={filters.osiedle_id}
            highlightedListingId={highlightedListingId}
            onSelectOsiedle={(nextOsiedleId) =>
              updateFilters({ osiedle_id: nextOsiedleId, page: 1 }, { clearHighlight: true })
            }
            onClearHighlight={handleClearHighlight}
            colorMode={colorMode}
            onColorModeChange={handleColorModeChange}
            showBoundaries={showBoundaries}
            onToggleBoundaries={() => setShowBoundaries((prev) => !prev)}
            loading={loading}
            tall
          />

          {state.items.length === 0 && (
            <Card>
              <EmptyState
                variant="empty"
                title={t('map.emptyMapTitle')}
                description={t('map.emptyMapDesc')}
                onRetry={resetFilters}
              />
            </Card>
          )}
        </>
      )}
    </div>
  )
}
