import { RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Bar, Scatter } from 'react-chartjs-2'
import { Link } from 'react-router-dom'
import { fetchAdminAiStats, fetchOgloszenia, recalculateAdminAi } from '../../api/endpoints'
import { AdminNav } from '../../components/layout/AdminNav'
import { Badge, ClusterBadge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { DataTable } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { LoadingOverlay } from '../../components/ui/LoadingOverlay'
import { StatTile } from '../../components/ui/StatTile'
import { useLanguage } from '../../context/useLanguage'
import { useTheme } from '../../context/useTheme'
import {
  formatArea,
  formatCurrencyPln,
  formatDate,
  formatPercent,
  formatPricePerM2,
} from '../../utils/formatters'
import {
  buildClustersScatterData,
  buildClustersScatterOptions,
  buildRegressionBarData,
  buildRegressionBarOptions,
  readThemeChartColors,
} from './aiChartsConfig'

function isCanceledError(err) {
  return err?.raw?.code === 'ERR_CANCELED' || err?.raw?.name === 'CanceledError'
}

async function fetchAllActiveOffers(signal) {
  const first = await fetchOgloszenia({ per_page: 100, page: 1 }, { signal })
  const lastPage = Math.min(Number(first.meta?.last_page || 1), 10)
  if (lastPage <= 1) return first.items

  const extra = []
  for (let p = 2; p <= lastPage; p += 1) {
    extra.push(fetchOgloszenia({ per_page: 100, page: p }, { signal }))
  }
  const rest = await Promise.all(extra)
  return [...first.items, ...rest.flatMap((res) => res.items)]
}

function formatParams(params) {
  if (!params || typeof params !== 'object' || Array.isArray(params)) return '—'
  const entries = Object.entries(params)
  if (entries.length === 0) return '—'
  return entries.map(([k, v]) => `${k}=${v}`).join(', ')
}

export function AdminAiAnalyticsView() {
  const { t, lang } = useLanguage()
  const { isDark } = useTheme()
  const [reloadTick, setReloadTick] = useState(0)
  const [recalculating, setRecalculating] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [state, setState] = useState({
    loading: true,
    error: null,
    stats: null,
    offers: [],
  })

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      fetchAdminAiStats({ signal: controller.signal }),
      fetchAllActiveOffers(controller.signal).catch(() => []),
    ])
      .then(([stats, offers]) => {
        setState({
          loading: false,
          error: null,
          stats,
          offers,
        })
      })
      .catch((err) => {
        if (isCanceledError(err)) return
        setState({
          loading: false,
          error: err,
          stats: null,
          offers: [],
        })
      })
    return () => controller.abort()
  }, [reloadTick])

  const handleRecalculate = useCallback(async () => {
    if (recalculating) return
    setRecalculating(true)
    setFeedback(null)
    try {
      const res = await recalculateAdminAi()
      setFeedback({
        type: 'success',
        text: `${t('adminAi.recalcSuccess')} (${res.zaktualizowane_oferty ?? res.liczba_ofert ?? 0} ${t('adminAi.offersUnit')})`,
      })
      setReloadTick((n) => n + 1)
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || t('adminAi.recalcError'),
      })
    } finally {
      setRecalculating(false)
    }
  }, [recalculating, t])

  const chartColors = useMemo(() => {
    // Re-read CSS variables whenever theme switches.
    void isDark
    return readThemeChartColors()
  }, [isDark])

  const stats = state.stats
  const baza = stats?.baza
  const last = stats?.ostatnie_przeliczenie
  const regression = last?.regresja
  const clustering = last?.klastrowanie
  const comparison = last?.porownanie_fcm_vs_kmeans

  const regressionRows = useMemo(() => {
    const modele = regression?.modele || {}
    return Object.entries(modele).map(([name, m]) => ({
      name,
      isBest: name === regression?.best_model,
      mae: m?.mae,
      rmse: m?.rmse,
      maeWithAnomalies: m?.mae_z_anomaliami,
      parametry: formatParams(m?.parametry),
    }))
  }, [regression])

  const barData = useMemo(
    () => buildRegressionBarData(regression?.modele, chartColors, t),
    [regression, chartColors, t]
  )
  const barOptions = useMemo(
    () => buildRegressionBarOptions(chartColors),
    [chartColors]
  )
  const scatterData = useMemo(
    () => buildClustersScatterData(state.offers, chartColors, t),
    [state.offers, chartColors, t]
  )
  const scatterOptions = useMemo(
    () => buildClustersScatterOptions(chartColors, t),
    [chartColors, t]
  )

  const regressionColumns = [
    {
      key: 'name',
      label: t('adminAi.colModel'),
      render: (row) => (
        <div className="arn-model-cell">
          <strong>{row.name}</strong>
          {row.isBest && <Badge variant="accent">{t('adminAi.bestBadge')}</Badge>}
        </div>
      ),
    },
    {
      key: 'mae',
      label: 'MAE',
      align: 'right',
      mono: true,
      render: (row) => formatCurrencyPln(row.mae),
    },
    {
      key: 'rmse',
      label: 'RMSE',
      align: 'right',
      mono: true,
      render: (row) => formatCurrencyPln(row.rmse),
    },
    {
      key: 'maeWithAnomalies',
      label: t('adminAi.colMaeAll'),
      align: 'right',
      mono: true,
      render: (row) => formatCurrencyPln(row.maeWithAnomalies),
    },
    {
      key: 'parametry',
      label: t('adminAi.colParams'),
      mono: true,
    },
  ]

  const distributionColumns = [
    {
      key: 'segment',
      label: t('adminAi.colSegment'),
      render: (row) => <ClusterBadge klastrId={row.klastr_id} label={row.nazwa} />,
    },
    {
      key: 'liczba_ofert',
      label: t('adminAi.colCount'),
      align: 'right',
      mono: true,
    },
    {
      key: 'share',
      label: t('adminAi.colShare'),
      align: 'right',
      mono: true,
      render: (row) => {
        const total = Number(baza?.liczba_ofert_aktywnych || 0)
        return total > 0 ? formatPercent((row.liczba_ofert / total) * 100, 1) : '—'
      },
    },
  ]

  const anomalyColumns = [
    {
      key: 'tytul',
      label: t('adminAi.colListing'),
      render: (row) => (
        <Link to={`/oferty/${row.id}`} className="arn-table-link">
          {row.tytul}
        </Link>
      ),
    },
    { key: 'osiedle', label: t('adminAi.colDistrict') },
    {
      key: 'metraz',
      label: t('adminAi.colArea'),
      align: 'right',
      mono: true,
      render: (row) => formatArea(row.metraz),
    },
    {
      key: 'cena',
      label: t('adminAi.colPrice'),
      align: 'right',
      mono: true,
      render: (row) => formatCurrencyPln(row.cena),
    },
    {
      key: 'cena_m2',
      label: t('adminAi.colPriceM2'),
      align: 'right',
      mono: true,
      render: (row) => formatPricePerM2(row.cena_m2),
    },
    {
      key: 'liczba_pokoi',
      label: t('adminAi.colRooms'),
      align: 'right',
      mono: true,
    },
  ]

  const anomalyPct =
    baza?.liczba_ofert_aktywnych > 0
      ? (baza.liczba_anomalii / baza.liczba_ofert_aktywnych) * 100
      : 0

  return (
    <div className="arn-admin-stack">
      <AdminNav />

      <section className="arn-hero-bar">
        <div>
          <h1>{t('adminAi.pageTitle')}</h1>
          <p>
            {last?.przeliczono_o
              ? `${t('adminAi.lastRunPrefix')} ${formatDate(last.przeliczono_o, lang)}`
              : t('adminAi.pageDesc')}
          </p>
        </div>
        <div className="arn-hero-actions">
          <Button
            variant="primary"
            size="sm"
            loading={recalculating}
            disabled={state.loading}
            onClick={handleRecalculate}
          >
            <RefreshCw size={15} aria-hidden="true" />
            {recalculating ? t('adminAi.recalcLoading') : t('adminAi.recalcBtn')}
          </Button>
        </div>
      </section>

      {feedback && (
        <div className={`arn-status-banner is-${feedback.type}`} role="status">
          <span>{feedback.text}</span>
        </div>
      )}

      {state.loading ? (
        <Card>
          <EmptyState
            variant="loading"
            title={t('adminAi.loadingTitle')}
            description={t('adminAi.loadingDesc')}
          />
        </Card>
      ) : state.error ? (
        <Card>
          <EmptyState
            variant="error"
            title={t('adminAi.errorTitle')}
            description={state.error?.message || t('adminAi.errorDesc')}
            onRetry={() => setReloadTick((n) => n + 1)}
          />
        </Card>
      ) : (
        <LoadingOverlay active={recalculating} label={t('adminAi.recalcLoading')}>
          <div className="arn-admin-stack">
            <section className="arn-stats-grid" aria-label={t('adminAi.statsAria')}>
              <StatTile
                label={t('adminAi.statBestModel')}
                value={regression?.best_model || '—'}
                meta={
                  regression
                    ? `RMSE ${formatCurrencyPln(regression.rmse)}`
                    : t('adminAi.notRunYet')
                }
              />
              <StatTile
                label={t('adminAi.statClustered')}
                value={`${baza?.liczba_ofert_z_klastrem ?? 0} / ${baza?.liczba_ofert_aktywnych ?? 0}`}
                meta={t('adminAi.statClusteredMeta')}
              />
              <StatTile
                label={t('adminAi.statAnomalies')}
                value={baza?.liczba_anomalii ?? 0}
                meta={`${formatPercent(anomalyPct, 1)} ${t('adminAi.statAnomaliesMeta')}`}
              />
              <StatTile
                label={t('adminAi.statAgreement')}
                value={
                  comparison?.zgodnosc_etykiet_proc !== undefined
                    ? formatPercent(comparison.zgodnosc_etykiet_proc, 1)
                    : '—'
                }
                meta={
                  comparison?.adjusted_rand_index !== undefined
                    ? `ARI ${comparison.adjusted_rand_index}`
                    : t('adminAi.notRunYet')
                }
              />
            </section>

            {!stats?.czy_przeliczono ? (
              <Card title={t('adminAi.emptyReportTitle')}>
                <p className="arn-field-hint">{t('adminAi.emptyReportDesc')}</p>
              </Card>
            ) : (
              <>
                <div className="arn-admin-split">
                  <Card
                    title={t('adminAi.regChartTitle')}
                    subtitle={t('adminAi.regChartSub')}
                  >
                    <div className="arn-chart-box">
                      <Bar data={barData} options={barOptions} />
                    </div>
                  </Card>

                  <Card
                    title={t('adminAi.regTableTitle')}
                    subtitle={`${t('adminAi.trainTestInfo')} ${regression?.train_size ?? 0} / ${regression?.test_size ?? 0}`}
                  >
                    <DataTable
                      columns={regressionColumns}
                      rows={regressionRows}
                      rowKey="name"
                      emptyMessage={t('adminAi.notRunYet')}
                    />
                  </Card>
                </div>

                <Card
                  title={t('adminAi.scatterTitle')}
                  subtitle={t('adminAi.scatterSub')}
                >
                  <div className="arn-chart-box arn-chart-box--tall">
                    <Scatter data={scatterData} options={scatterOptions} />
                  </div>
                </Card>

                <div className="arn-admin-split">
                  <Card
                    title={t('adminAi.metricsTitle')}
                    subtitle={t('adminAi.metricsSub')}
                  >
                    <div className="arn-algo-grid">
                      <div className="arn-algo-box">
                        <h3>Fuzzy C-Means</h3>
                        <dl className="arn-algo-dl mono">
                          <div><dt>Silhouette</dt><dd>{clustering?.fcm?.silhouette_score ?? '—'}</dd></div>
                          <div><dt>FPC</dt><dd>{clustering?.fcm?.fpc ?? '—'}</dd></div>
                          <div><dt>{t('adminAi.borderlineLabel')}</dt><dd>{clustering?.fcm?.liczba_granicznych ?? '—'}</dd></div>
                        </dl>
                      </div>
                      <div className="arn-algo-box">
                        <h3>K-Means (k={clustering?.kmeans?.n_clusters ?? 3})</h3>
                        <dl className="arn-algo-dl mono">
                          <div><dt>Silhouette</dt><dd>{clustering?.kmeans?.silhouette_score ?? '—'}</dd></div>
                          <div><dt>Inertia</dt><dd>{clustering?.kmeans?.inertia ?? '—'}</dd></div>
                        </dl>
                      </div>
                      <div className="arn-algo-box">
                        <h3>DBSCAN</h3>
                        <dl className="arn-algo-dl mono">
                          <div><dt>Silhouette ({t('adminAi.noNoise')})</dt><dd>{clustering?.dbscan?.silhouette_score ?? '—'}</dd></div>
                          <div><dt>eps / min_samples</dt><dd>{clustering?.dbscan?.eps ?? '—'} / {clustering?.dbscan?.min_samples ?? '—'}</dd></div>
                          <div><dt>{t('adminAi.anomaliesShort')}</dt><dd>{clustering?.dbscan?.liczba_anomalii ?? '—'}</dd></div>
                        </dl>
                      </div>
                    </div>
                  </Card>

                  <Card title={t('adminAi.distTitle')}>
                    <DataTable
                      columns={distributionColumns}
                      rows={baza?.rozklad_klastrow || []}
                      rowKey="nazwa"
                      emptyMessage={t('adminAi.notRunYet')}
                    />
                  </Card>
                </div>
              </>
            )}

            <Card
              title={t('adminAi.anomaliesTitle')}
              subtitle={t('adminAi.anomaliesSub')}
            >
              <DataTable
                columns={anomalyColumns}
                rows={baza?.anomalie_w_bazie || []}
                emptyMessage={t('adminAi.noAnomalies')}
              />
            </Card>
          </div>
        </LoadingOverlay>
      )}
    </div>
  )
}
