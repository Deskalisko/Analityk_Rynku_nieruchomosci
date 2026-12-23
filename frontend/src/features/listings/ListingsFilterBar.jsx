import { ChevronDown, ChevronUp, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Form } from '../../components/ui/Form'
import { Input } from '../../components/ui/Input'
import { RangeSlider } from '../../components/ui/RangeSlider'
import { Select } from '../../components/ui/Select'
import { ValidationErrors } from '../../components/ui/ValidationErrors'
import { useLanguage } from '../../context/useLanguage'
import { formatArea, formatCurrencyPln } from '../../utils/formatters'
import { getFieldError } from '../../utils/formErrors'
import {
  AREA_BOUNDS,
  PER_PAGE_OPTIONS,
  PRICE_BOUNDS,
  countActiveFilters,
} from './listingFilters'

const ROOM_CHOICES = ['', '1', '2', '3', '4+']

export function ListingsFilterBar({
  filters,
  osiedla = [],
  loading = false,
  totalCount = null,
  validationErrors = {},
  validationMessage = '',
  onUpdateFilters,
  onResetFilters,
  hidePerPage = false,
  hideSort = false,
  defaultOpen = false,
}) {
  const { t } = useLanguage()
  const panelId = useId()
  const [isOpen, setIsOpen] = useState(defaultOpen)
  const [searchDraft, setSearchDraft] = useState(filters.q)
  const [syncedPropQ, setSyncedPropQ] = useState(filters.q)
  const activeCount = countActiveFilters(filters)

  if (filters.q !== syncedPropQ) {
    setSyncedPropQ(filters.q)
    setSearchDraft(filters.q)
  }

  //Debounce wyszukiwarki tekstowej, zeby nie wysylac zapytania przy kazdym znaku.
  useEffect(() => {
    if (searchDraft === filters.q) {
      return undefined
    }
    const timer = setTimeout(() => {
      onUpdateFilters({ q: searchDraft, page: 1 })
    }, 350)
    return () => clearTimeout(timer)
  }, [searchDraft, filters.q, onUpdateFilters])

  function handleSubmit(event) {
    event?.preventDefault?.()
    onUpdateFilters({ q: searchDraft, page: 1 })
  }

  const osiedlaOptions = osiedla.map((o) => ({
    value: String(o.id),
    label: o.nazwa,
  }))

  const clusterOptions = [
    { value: '0', label: t('clusters.0') },
    { value: '1', label: t('clusters.1') },
    { value: '2', label: t('clusters.2') },
    { value: '-1', label: t('clusters.anomaly') },
  ]

  const sortOptions = [
    { value: 'created_at:desc', label: t('listings.sortNewest') },
    { value: 'cena:asc', label: t('listings.sortPriceAsc') },
    { value: 'cena:desc', label: t('listings.sortPriceDesc') },
    { value: 'metraz:asc', label: t('listings.sortAreaAsc') },
    { value: 'metraz:desc', label: t('listings.sortAreaDesc') },
    { value: 'liczba_pokoi:desc', label: t('listings.sortRoomsDesc') },
  ]

  const perPageOptions = PER_PAGE_OPTIONS.map((count) => ({
    value: String(count),
    label: `${count} ${t('listings.perPageSuffix')}`,
  }))

  return (
    <Card
      className={`arn-filters-card ${isOpen ? 'is-open' : 'is-collapsed'}`.trim()}
      title={
        <span className="arn-filters-title">
          <SlidersHorizontal size={17} aria-hidden="true" />
          {t('listings.filtersTitle')}
          {activeCount > 0 ? (
            <span className="arn-badge arn-badge--accent mono">
              {activeCount}
            </span>
          ) : null}
        </span>
      }
      subtitle={isOpen ? t('listings.filtersSubtitle') : undefined}
      action={
        <div className="arn-filters-head-actions">
          {totalCount !== null ? (
            <span className="arn-badge arn-badge--neutral mono">
              {totalCount} {t('listings.resultsUnit')}
            </span>
          ) : null}
          <button
            type="button"
            className={`arn-filters-toggle-btn ${isOpen ? 'is-open' : ''}`.trim()}
            aria-expanded={isOpen}
            aria-controls={panelId}
            onClick={() => setIsOpen((prev) => !prev)}
          >
            <span>{isOpen ? t('map.hideFilters') : t('map.showFilters')}</span>
            {isOpen ? (
              <ChevronUp size={16} aria-hidden="true" />
            ) : (
              <ChevronDown size={16} aria-hidden="true" />
            )}
          </button>
        </div>
      }
    >
      {isOpen ? (
        <div id={panelId} className="arn-filters-panel">
          <Form onSubmit={handleSubmit} loading={false}>
            <div className="arn-filters-stack">
          <ValidationErrors errors={validationErrors} message={validationMessage} />

          <div className="arn-filters-grid">
            <div className="arn-search-wrap">
              <Input
                label={t('listings.searchLabel')}
                placeholder={t('listings.searchPlaceholder')}
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                error={getFieldError(validationErrors, 'q')}
              />
              {searchDraft ? (
                <button
                  type="button"
                  className="arn-search-clear"
                  onClick={() => {
                    setSearchDraft('')
                    onUpdateFilters({ q: '', page: 1 })
                  }}
                  aria-label={t('listings.clearSearch')}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              ) : (
                <Search size={15} className="arn-search-icon" aria-hidden="true" />
              )}
            </div>

            <Select
              label={t('listings.districtLabel')}
              placeholder={t('listings.allDistricts')}
              value={filters.osiedle_id}
              options={osiedlaOptions}
              onChange={(e) => onUpdateFilters({ osiedle_id: e.target.value, page: 1 })}
              error={getFieldError(validationErrors, 'osiedle_id')}
            />

            <Select
              label={t('listings.segmentLabel')}
              placeholder={t('listings.allSegments')}
              value={filters.klastr_id}
              options={clusterOptions}
              onChange={(e) => onUpdateFilters({ klastr_id: e.target.value, page: 1 })}
              error={getFieldError(validationErrors, 'klastr_id')}
            />

            <div className="arn-field">
              <span className="arn-label">{t('listings.roomsLabel')}</span>
              <div className="arn-rooms-group" role="group" aria-label={t('listings.roomsLabel')}>
                {ROOM_CHOICES.map((choice) => {
                  const isActive = filters.rooms === choice
                  return (
                    <button
                      key={choice || 'all'}
                      type="button"
                      className={`arn-room-pill mono ${isActive ? 'is-active' : ''}`.trim()}
                      aria-pressed={isActive}
                      onClick={() => onUpdateFilters({ rooms: choice, page: 1 })}
                    >
                      {choice === '' ? t('listings.roomsAll') : choice}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="arn-filters-ranges">
            <RangeSlider
              label={t('listings.priceRangeLabel')}
              min={PRICE_BOUNDS.min}
              max={PRICE_BOUNDS.max}
              step={PRICE_BOUNDS.step}
              valueMin={filters.cena_min}
              valueMax={filters.cena_max}
              formatValue={formatCurrencyPln}
              ariaLabelMin={t('listings.priceMinAria')}
              ariaLabelMax={t('listings.priceMaxAria')}
              errorMin={getFieldError(validationErrors, 'cena_min')}
              errorMax={getFieldError(validationErrors, 'cena_max')}
              onChange={(nextMin, nextMax) =>
                onUpdateFilters({ cena_min: nextMin, cena_max: nextMax, page: 1 })
              }
            />

            <RangeSlider
              label={t('listings.areaRangeLabel')}
              min={AREA_BOUNDS.min}
              max={AREA_BOUNDS.max}
              step={AREA_BOUNDS.step}
              valueMin={filters.metraz_min}
              valueMax={filters.metraz_max}
              formatValue={formatArea}
              ariaLabelMin={t('listings.areaMinAria')}
              ariaLabelMax={t('listings.areaMaxAria')}
              errorMin={getFieldError(validationErrors, 'metraz_min')}
              errorMax={getFieldError(validationErrors, 'metraz_max')}
              onChange={(nextMin, nextMax) =>
                onUpdateFilters({ metraz_min: nextMin, metraz_max: nextMax, page: 1 })
              }
            />
          </div>

          <div className="arn-filters-footer">
            <div className="arn-filters-sort-row">
              {!hideSort && (
                <Select
                  label={t('listings.sortLabel')}
                  value={filters.sort}
                  options={sortOptions}
                  onChange={(e) => onUpdateFilters({ sort: e.target.value, page: 1 })}
                />
              )}
              {!hidePerPage && (
                <Select
                  label={t('listings.perPageLabel')}
                  value={String(filters.per_page)}
                  options={perPageOptions}
                  onChange={(e) =>
                    onUpdateFilters({ per_page: Number(e.target.value), page: 1 })
                  }
                />
              )}
            </div>

            <div className="arn-filters-actions">
              <Button
                type="submit"
                variant="primary"
                size="sm"
                loading={loading}
              >
                <Search size={15} aria-hidden="true" />
                {t('listings.applyBtn')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={activeCount === 0}
                onClick={onResetFilters}
              >
                <RotateCcw size={15} aria-hidden="true" />
                {t('listings.resetBtn')}
                {activeCount > 0 ? ` (${activeCount})` : ''}
              </Button>
            </div>
          </div>
            </div>
          </Form>
        </div>
      ) : null}
    </Card>
  )
}
