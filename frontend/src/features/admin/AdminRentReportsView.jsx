import { Check, ChevronDown, ChevronUp, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import {
  approveZgloszenieCzynszu,
  fetchSpoldzielnie,
  fetchZgloszeniaCzynszu,
  rejectZgloszenieCzynszu,
} from '../../api/endpoints'
import { AdminNav } from '../../components/layout/AdminNav'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { DataTable } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { Form } from '../../components/ui/Form'
import { Input } from '../../components/ui/Input'
import { LoadingOverlay } from '../../components/ui/LoadingOverlay'
import { Select } from '../../components/ui/Select'
import { StatTile } from '../../components/ui/StatTile'
import { ValidationErrors } from '../../components/ui/ValidationErrors'
import { useLanguage } from '../../context/useLanguage'
import { formatDate, formatPercent, formatRentPerM2 } from '../../utils/formatters'
import { getFieldError } from '../../utils/formErrors'
import {
  DEFAULT_RENT_FILTERS,
  RENT_PER_PAGE_OPTIONS,
  buildRentApiParams,
  computeRateDelta,
  countActiveRentFilters,
  getDaysWaiting,
} from './rentReportsFilters'

function isCanceledError(err) {
  return err?.raw?.code === 'ERR_CANCELED' || err?.raw?.name === 'CanceledError'
}

export function AdminRentReportsView() {
  const { t, lang } = useLanguage()
  const filterPanelId = useId()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [filters, setFilters] = useState(DEFAULT_RENT_FILTERS)
  const [searchDraft, setSearchDraft] = useState('')
  const [spoldzielnie, setSpoldzielnie] = useState([])
  const [reloadTick, setReloadTick] = useState(0)
  const [state, setState] = useState({
    settledKey: '',
    hasLoadedOnce: false,
    items: [],
    meta: null,
    error: null,
  })

  //Inline decision bar state: { id, action: 'approve' | 'reject', row }
  const [decision, setDecision] = useState(null)
  const [decisionComment, setDecisionComment] = useState('')
  const [decisionSubmitting, setDecisionSubmitting] = useState(false)
  const [decisionError, setDecisionError] = useState(null)
  const [feedback, setFeedback] = useState(null)

  const apiParams = useMemo(() => buildRentApiParams(filters), [filters])
  const requestKey = useMemo(
    () => `${JSON.stringify(apiParams)}:${reloadTick}`,
    [apiParams, reloadTick]
  )
  const loading = state.settledKey !== requestKey
  const activeFilterCount = countActiveRentFilters(filters)

  const updateFilters = useCallback((patch) => {
    setFilters((prev) => ({ ...prev, ...patch }))
  }, [])

  const resetFilters = useCallback(() => {
    setSearchDraft('')
    setFilters(DEFAULT_RENT_FILTERS)
  }, [])

  useEffect(() => {
    if (searchDraft === filters.q) return undefined
    const timer = setTimeout(() => {
      updateFilters({ q: searchDraft, page: 1 })
    }, 350)
    return () => clearTimeout(timer)
  }, [searchDraft, filters.q, updateFilters])

  useEffect(() => {
    const controller = new AbortController()
    fetchSpoldzielnie({ signal: controller.signal })
      .then((list) => setSpoldzielnie(list))
      .catch(() => {})
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    fetchZgloszeniaCzynszu(apiParams, { signal: controller.signal })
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
        if (isCanceledError(err)) return
        setState((prev) => ({
          ...prev,
          settledKey: requestKey,
          hasLoadedOnce: true,
          error: err,
        }))
      })
    return () => controller.abort()
  }, [apiParams, requestKey])

  function openDecision(row, action) {
    setDecisionError(null)
    setFeedback(null)
    setDecisionComment('')
    setDecision({ id: row.id, action, row })
  }

  function closeDecision() {
    if (decisionSubmitting) return
    setDecision(null)
    setDecisionComment('')
    setDecisionError(null)
  }

  async function handleConfirmDecision(event) {
    event?.preventDefault?.()
    if (!decision || decisionSubmitting) return

    setDecisionSubmitting(true)
    setDecisionError(null)
    const payload = decisionComment.trim() ? { komentarz: decisionComment.trim() } : {}

    try {
      if (decision.action === 'approve') {
        const res = await approveZgloszenieCzynszu(decision.id, payload)
        setFeedback({
          type: 'success',
          text: `${t('adminRent.approvedMsg')} ${formatRentPerM2(res.poprzednia_stawka)} → ${formatRentPerM2(res.nowa_stawka)}`,
        })
      } else {
        await rejectZgloszenieCzynszu(decision.id, payload)
        setFeedback({
          type: 'info',
          text: t('adminRent.rejectedMsg'),
        })
      }
      setDecision(null)
      setDecisionComment('')
      setReloadTick((n) => n + 1)
    } catch (err) {
      setDecisionError(err)
    } finally {
      setDecisionSubmitting(false)
    }
  }

  const pendingOnPage = useMemo(
    () => state.items.filter((item) => item.status === 'oczekujace').length,
    [state.items]
  )
  const approvedOnPage = useMemo(
    () => state.items.filter((item) => item.status === 'zatwierdzone').length,
    [state.items]
  )

  const statusOptions = [
    { value: 'oczekujace', label: t('adminRent.statusPending') },
    { value: 'zatwierdzone', label: t('adminRent.statusApproved') },
    { value: 'odrzucone', label: t('adminRent.statusRejected') },
  ]
  const spoldzielniaOptions = spoldzielnie.map((sp) => ({
    value: String(sp.id),
    label: `${sp.skrot ? `${sp.skrot} · ` : ''}${sp.nazwa}`,
  }))
  const sortOptions = [
    { value: 'data_zgloszenia:desc', label: t('adminRent.sortDateDesc') },
    { value: 'data_zgloszenia:asc', label: t('adminRent.sortDateAsc') },
    { value: 'nowa_stawka:desc', label: t('adminRent.sortRateDesc') },
    { value: 'nowa_stawka:asc', label: t('adminRent.sortRateAsc') },
    { value: 'status:asc', label: t('adminRent.sortStatusAsc') },
  ]
  const perPageOptions = RENT_PER_PAGE_OPTIONS.map((count) => ({
    value: String(count),
    label: `${count} / ${t('adminRent.perPageUnit')}`,
  }))

  const columns = [
    {
      key: 'spoldzielnia',
      label: t('adminRent.colCooperative'),
      render: (row) => (
        <div className="arn-cell-stack">
          <strong>
            {row.spoldzielnia?.skrot ? `${row.spoldzielnia.skrot} · ` : ''}
            {row.spoldzielnia?.nazwa || '—'}
          </strong>
          {row.osiedle?.nazwa && (
            <span className="arn-cell-sub">{row.osiedle.nazwa}</span>
          )}
        </div>
      ),
    },
    {
      key: 'stawki',
      label: t('adminRent.colRates'),
      align: 'right',
      mono: true,
      nowrap: true,
      render: (row) => {
        const current = row.spoldzielnia?.aktualny_czynsz_m2
        const next = row.nowa_stawka
        const delta = computeRateDelta(current, next)
        return (
          <div className="arn-cell-stack arn-cell-stack--end">
            <span className="arn-rate-pair">
              <span className="arn-cell-sub">{formatRentPerM2(current)}</span>
              <span className="arn-rate-arrow">→</span>
              <strong>{formatRentPerM2(next)}</strong>
            </span>
            {delta && delta.direction !== 'same' && (
              <Badge variant={delta.direction === 'up' ? 'rent' : 'accent'}>
                <span className="mono">
                  {delta.diffPln > 0 ? '+' : ''}
                  {delta.diffPln.toFixed(2)} ({delta.diffPct > 0 ? '+' : ''}
                  {formatPercent(delta.diffPct, 1)})
                </span>
              </Badge>
            )}
          </div>
        )
      },
    },
    {
      key: 'autor',
      label: t('adminRent.colAuthor'),
      render: (row) => (
        <div className="arn-cell-stack">
          <span>{row.uzytkownik?.name || '—'}</span>
          {row.uzytkownik?.email && (
            <span className="arn-cell-sub mono">{row.uzytkownik.email}</span>
          )}
        </div>
      ),
    },
    {
      key: 'data',
      label: t('adminRent.colDate'),
      mono: true,
      nowrap: true,
      render: (row) => {
        const days = getDaysWaiting(row.data_zgloszenia)
        return (
          <div className="arn-cell-stack">
            <span>{formatDate(row.data_zgloszenia, lang)}</span>
            {row.status === 'oczekujace' && days !== null && (
              <span className="arn-cell-sub">
                {days} {t('adminRent.daysWaiting')}
              </span>
            )}
          </div>
        )
      },
    },
    {
      key: 'status',
      label: t('adminRent.colStatus'),
      nowrap: true,
      render: (row) => {
        const variant =
          row.status === 'zatwierdzone'
            ? 'accent'
            : row.status === 'odrzucone'
              ? 'seg-anomaly'
              : 'rent'
        const label =
          row.status === 'zatwierdzone'
            ? t('adminRent.statusApproved')
            : row.status === 'odrzucone'
              ? t('adminRent.statusRejected')
              : t('adminRent.statusPending')
        return <Badge variant={variant}>{label}</Badge>
      },
    },
    {
      key: 'komentarz',
      label: t('adminRent.colComment'),
      render: (row) => (
        <span className="arn-cell-comment">{row.komentarz || '—'}</span>
      ),
    },
    {
      key: 'akcje',
      label: t('adminRent.colActions'),
      align: 'right',
      nowrap: true,
      render: (row) => {
        if (row.status !== 'oczekujace') {
          return <span className="arn-cell-sub">{t('adminRent.resolvedLabel')}</span>
        }
        return (
          <div className="arn-row-actions">
            <Button
              variant="primary"
              size="sm"
              disabled={decisionSubmitting}
              onClick={() => openDecision(row, 'approve')}
            >
              <Check size={14} aria-hidden="true" />
              {t('adminRent.approveBtn')}
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={decisionSubmitting}
              onClick={() => openDecision(row, 'reject')}
            >
              <X size={14} aria-hidden="true" />
              {t('adminRent.rejectBtn')}
            </Button>
          </div>
        )
      },
    },
  ]

  const validationErrors = state.error?.status === 422 ? state.error.errors : {}
  const validationMessage = state.error?.status === 422 ? state.error.message : ''
  const isFatalError = Boolean(state.error && state.error.status !== 422)
  const meta = state.meta
  const currentPage = Number(meta?.current_page) || 1
  const lastPage = Number(meta?.last_page) || 1

  return (
    <div className="arn-admin-stack">
      <AdminNav />

      <section className="arn-hero-bar">
        <div>
          <h1>{t('adminRent.pageTitle')}</h1>
          <p>{t('adminRent.pageDesc')}</p>
        </div>
        <div className="arn-hero-actions">
          <Button
            variant="secondary"
            size="sm"
            loading={loading && state.hasLoadedOnce}
            onClick={() => setReloadTick((n) => n + 1)}
          >
            <RotateCcw size={15} aria-hidden="true" />
            {t('adminRent.refreshBtn')}
          </Button>
        </div>
      </section>

      <section className="arn-stats-grid" aria-label={t('adminRent.statsAria')}>
        <StatTile
          label={t('adminRent.statTotal')}
          value={meta?.total ?? '—'}
          meta={t('adminRent.statTotalMeta')}
        />
        <StatTile
          label={t('adminRent.statPending')}
          value={pendingOnPage}
          meta={t('adminRent.statPendingMeta')}
        />
        <StatTile
          label={t('adminRent.statApproved')}
          value={approvedOnPage}
          meta={t('adminRent.statApprovedMeta')}
        />
      </section>

      {feedback && (
        <div
          className={`arn-status-banner is-${feedback.type}`}
          role="status"
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            className="arn-banner-close"
            aria-label={t('adminRent.dismissBtn')}
            onClick={() => setFeedback(null)}
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      {decision && (
        <Card
          title={
            decision.action === 'approve'
              ? t('adminRent.confirmApproveTitle')
              : t('adminRent.confirmRejectTitle')
          }
          subtitle={`${decision.row.spoldzielnia?.skrot || decision.row.spoldzielnia?.nazwa || ''} · ${formatRentPerM2(decision.row.spoldzielnia?.aktualny_czynsz_m2)} → ${formatRentPerM2(decision.row.nowa_stawka)}`}
          className="arn-decision-card"
        >
          <Form onSubmit={handleConfirmDecision} loading={decisionSubmitting}>
            <div className="arn-decision-body">
              <ValidationErrors
                errors={decisionError?.status === 422 ? decisionError.errors : {}}
                message={decisionError?.message || ''}
              />
              <Input
                label={t('adminRent.decisionCommentLabel')}
                placeholder={t('adminRent.decisionCommentPlaceholder')}
                value={decisionComment}
                onChange={(e) => setDecisionComment(e.target.value)}
                error={getFieldError(decisionError?.errors, 'komentarz')}
              />
              <div className="arn-decision-actions">
                <Button
                  type="submit"
                  variant={decision.action === 'approve' ? 'primary' : 'danger'}
                  size="sm"
                  loading={decisionSubmitting}
                >
                  {decision.action === 'approve'
                    ? t('adminRent.confirmApproveBtn')
                    : t('adminRent.confirmRejectBtn')}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={decisionSubmitting}
                  onClick={closeDecision}
                >
                  {t('adminRent.cancelBtn')}
                </Button>
              </div>
            </div>
          </Form>
        </Card>
      )}

      <Card
        className={`arn-filters-card ${filtersOpen ? 'is-open' : 'is-collapsed'}`.trim()}
        title={
          <span className="arn-filters-title">
            <SlidersHorizontal size={17} aria-hidden="true" />
            {t('adminRent.filtersTitle')}
            {activeFilterCount > 0 ? (
              <span className="arn-badge arn-badge--accent mono">
                {activeFilterCount}
              </span>
            ) : null}
          </span>
        }
        action={
          <div className="arn-filters-head-actions">
            {meta?.total !== undefined && meta?.total !== null ? (
              <span className="arn-badge arn-badge--neutral mono">
                {meta.total} {t('adminRent.recordsUnit')}
              </span>
            ) : null}
            <button
              type="button"
              className={`arn-filters-toggle-btn ${filtersOpen ? 'is-open' : ''}`.trim()}
              aria-expanded={filtersOpen}
              aria-controls={filterPanelId}
              onClick={() => setFiltersOpen((prev) => !prev)}
            >
              <span>{filtersOpen ? t('map.hideFilters') : t('map.showFilters')}</span>
              {filtersOpen ? (
                <ChevronUp size={16} aria-hidden="true" />
              ) : (
                <ChevronDown size={16} aria-hidden="true" />
              )}
            </button>
          </div>
        }
      >
        {filtersOpen ? (
          <div id={filterPanelId} className="arn-filters-panel">
            <Form
              onSubmit={(e) => {
                e.preventDefault()
                updateFilters({ q: searchDraft, page: 1 })
              }}
              loading={false}
            >
          <div className="arn-filters-stack">
            <ValidationErrors errors={validationErrors} message={validationMessage} />

            <div className="arn-admin-filters-grid">
              <div className="arn-search-wrap">
                <Input
                  label={t('adminRent.searchLabel')}
                  placeholder={t('adminRent.searchPlaceholder')}
                  value={searchDraft}
                  onChange={(e) => setSearchDraft(e.target.value)}
                  error={getFieldError(validationErrors, 'q')}
                />
                {searchDraft ? (
                  <button
                    type="button"
                    className="arn-search-clear"
                    aria-label={t('adminRent.clearSearch')}
                    onClick={() => {
                      setSearchDraft('')
                      updateFilters({ q: '', page: 1 })
                    }}
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                ) : (
                  <Search size={15} className="arn-search-icon" aria-hidden="true" />
                )}
              </div>

              <Select
                label={t('adminRent.statusLabel')}
                placeholder={t('adminRent.allStatuses')}
                value={filters.status}
                options={statusOptions}
                onChange={(e) => updateFilters({ status: e.target.value, page: 1 })}
                error={getFieldError(validationErrors, 'status')}
              />

              <Select
                label={t('adminRent.cooperativeLabel')}
                placeholder={t('adminRent.allCooperatives')}
                value={filters.spoldzielnia_id}
                options={spoldzielniaOptions}
                onChange={(e) => updateFilters({ spoldzielnia_id: e.target.value, page: 1 })}
                error={getFieldError(validationErrors, 'spoldzielnia_id')}
              />

              <Input
                type="date"
                label={t('adminRent.dateFromLabel')}
                value={filters.data_od}
                onChange={(e) => updateFilters({ data_od: e.target.value, page: 1 })}
                error={getFieldError(validationErrors, 'data_od')}
              />

              <Input
                type="date"
                label={t('adminRent.dateToLabel')}
                value={filters.data_do}
                onChange={(e) => updateFilters({ data_do: e.target.value, page: 1 })}
                error={getFieldError(validationErrors, 'data_do')}
              />

              <Input
                type="number"
                step="0.01"
                label={t('adminRent.rateMinLabel')}
                placeholder="0.00"
                value={filters.stawka_min}
                onChange={(e) => updateFilters({ stawka_min: e.target.value, page: 1 })}
                error={getFieldError(validationErrors, 'stawka_min')}
              />

              <Input
                type="number"
                step="0.01"
                label={t('adminRent.rateMaxLabel')}
                placeholder="50.00"
                value={filters.stawka_max}
                onChange={(e) => updateFilters({ stawka_max: e.target.value, page: 1 })}
                error={getFieldError(validationErrors, 'stawka_max')}
              />
            </div>

            <div className="arn-filters-footer">
              <div className="arn-filters-sort-row">
                <Select
                  label={t('adminRent.sortLabel')}
                  value={filters.sort}
                  options={sortOptions}
                  onChange={(e) => updateFilters({ sort: e.target.value, page: 1 })}
                />
                <Select
                  label={t('adminRent.perPageLabel')}
                  value={String(filters.per_page)}
                  options={perPageOptions}
                  onChange={(e) =>
                    updateFilters({ per_page: Number(e.target.value), page: 1 })
                  }
                />
              </div>

              <div className="arn-filters-actions">
                <Button type="submit" variant="primary" size="sm" loading={loading && state.hasLoadedOnce}>
                  <Search size={15} aria-hidden="true" />
                  {t('adminRent.applyBtn')}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={activeFilterCount === 0}
                  onClick={resetFilters}
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  {t('adminRent.resetBtn')}
                  {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                </Button>
              </div>
            </div>
            </div>
        </Form>
          </div>
        ) : null}
      </Card>

      <Card title={t('adminRent.tableTitle')}>
        {loading && !state.hasLoadedOnce ? (
          <EmptyState
            variant="loading"
            title={t('adminRent.loadingTitle')}
            description={t('adminRent.loadingDesc')}
          />
        ) : isFatalError ? (
          <EmptyState
            variant="error"
            title={t('adminRent.errorTitle')}
            description={state.error?.message || t('adminRent.errorDesc')}
            onRetry={() => setReloadTick((n) => n + 1)}
          />
        ) : (
          <LoadingOverlay active={loading} label={t('adminRent.loadingTitle')}>
            <DataTable
              columns={columns}
              rows={state.items}
              emptyMessage={t('adminRent.emptyTable')}
            />
            {meta && lastPage > 1 && (
              <div className="arn-admin-pagination">
                <span className="arn-pagination-summary mono">
                  {t('adminRent.pageWord')} {currentPage} / {lastPage} · {meta.total} {t('adminRent.recordsUnit')}
                </span>
                <div className="arn-pagination-pages">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={currentPage <= 1 || loading}
                    onClick={() => updateFilters({ page: currentPage - 1 })}
                  >
                    {t('adminRent.prevBtn')}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={currentPage >= lastPage || loading}
                    onClick={() => updateFilters({ page: currentPage + 1 })}
                  >
                    {t('adminRent.nextBtn')}
                  </Button>
                </div>
              </div>
            )}
          </LoadingOverlay>
        )}
      </Card>
    </div>
  )
}
