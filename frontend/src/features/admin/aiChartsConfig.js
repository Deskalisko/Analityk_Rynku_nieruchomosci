import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  PointElement,
  Title,
  Tooltip,
} from 'chart.js'
import { formatCurrencyPln } from '../../utils/formatters'

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  Title,
  Tooltip,
  Legend
)

export function readThemeChartColors() {
  if (typeof window === 'undefined' || !document?.documentElement) {
    return {
      textPrimary: '#14181C',
      textSecondary: '#5A626A',
      borderDefault: '#DDD8CE',
      bgSurface: '#FFFFFF',
      accentPrimary: '#165B49',
      accentRent: '#B9541C',
      seg0: '#0F766E',
      seg1: '#334155',
      seg2: '#9A3412',
      segAnomaly: '#B91C1C',
    }
  }

  const cs = getComputedStyle(document.documentElement)
  const get = (name, fallback) => cs.getPropertyValue(name).trim() || fallback

  return {
    textPrimary: get('--text-primary', '#14181C'),
    textSecondary: get('--text-secondary', '#5A626A'),
    borderDefault: get('--border-default', '#DDD8CE'),
    bgSurface: get('--bg-surface', '#FFFFFF'),
    accentPrimary: get('--accent-primary', '#165B49'),
    accentRent: get('--accent-rent', '#B9541C'),
    seg0: get('--seg-ekonomiczny', '#0F766E'),
    seg1: get('--seg-standardowy', '#334155'),
    seg2: get('--seg-premium', '#9A3412'),
    segAnomaly: get('--seg-anomalia', '#B91C1C'),
  }
}

export function buildRegressionBarData(modele, colors, t) {
  const entries = Object.entries(modele || {})
  return {
    labels: entries.map(([name]) => name),
    datasets: [
      {
        label: t('adminAi.chartMaeLabel'),
        data: entries.map(([, m]) => Number(m?.mae ?? 0)),
        backgroundColor: colors.accentPrimary,
        borderRadius: 4,
        maxBarThickness: 42,
      },
      {
        label: t('adminAi.chartRmseLabel'),
        data: entries.map(([, m]) => Number(m?.rmse ?? 0)),
        backgroundColor: colors.accentRent,
        borderRadius: 4,
        maxBarThickness: 42,
      },
    ],
  }
}

export function buildRegressionBarOptions(colors) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'index',
      intersect: false,
    },
    plugins: {
      legend: {
        position: 'top',
        align: 'end',
        labels: {
          color: colors.textPrimary,
          boxWidth: 12,
          boxHeight: 12,
          usePointStyle: false,
        },
      },
      tooltip: {
        backgroundColor: colors.bgSurface,
        titleColor: colors.textPrimary,
        bodyColor: colors.textSecondary,
        borderColor: colors.borderDefault,
        borderWidth: 1,
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${formatCurrencyPln(ctx.parsed.y)}`,
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: colors.textSecondary },
      },
      y: {
        beginAtZero: true,
        grid: { color: colors.borderDefault },
        ticks: {
          color: colors.textSecondary,
          callback: (value) => `${Math.round(Number(value) / 1000)}k`,
        },
      },
    },
  }
}

export function buildClustersScatterData(offers, colors, t) {
  const buckets = { 0: [], 1: [], 2: [], [-1]: [] }

  for (const offer of offers || []) {
    const metraz = Number(offer?.metraz)
    const cena = Number(offer?.cena)
    if (!Number.isFinite(metraz) || !Number.isFinite(cena)) continue
    const kid = offer?.klastr_id === null || offer?.klastr_id === undefined ? 1 : Number(offer.klastr_id)
    const target = buckets[kid] ? kid : 1
    buckets[target].push({
      x: metraz,
      y: cena,
      title: offer.tytul || '',
      osiedle: offer.osiedle?.nazwa || '',
      cenaM2: offer.cena_m2,
    })
  }

  return {
    datasets: [
      {
        label: `${t('clusters.0')} (${buckets[0].length})`,
        data: buckets[0],
        backgroundColor: colors.seg0,
        borderColor: colors.bgSurface,
        borderWidth: 1,
        pointRadius: 5,
        pointHoverRadius: 7,
      },
      {
        label: `${t('clusters.1')} (${buckets[1].length})`,
        data: buckets[1],
        backgroundColor: colors.seg1,
        borderColor: colors.bgSurface,
        borderWidth: 1,
        pointRadius: 5,
        pointHoverRadius: 7,
      },
      {
        label: `${t('clusters.2')} (${buckets[2].length})`,
        data: buckets[2],
        backgroundColor: colors.seg2,
        borderColor: colors.bgSurface,
        borderWidth: 1,
        pointRadius: 5.5,
        pointHoverRadius: 7.5,
      },
      {
        label: `${t('clusters.anomaly')} (${buckets[-1].length})`,
        data: buckets[-1],
        backgroundColor: colors.segAnomaly,
        borderColor: colors.bgSurface,
        borderWidth: 1.5,
        pointRadius: 7,
        pointHoverRadius: 9,
      },
    ],
  }
}

export function buildClustersScatterOptions(colors, t) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        align: 'end',
        labels: {
          color: colors.textPrimary,
          usePointStyle: true,
          pointStyle: 'circle',
          boxWidth: 10,
        },
      },
      tooltip: {
        backgroundColor: colors.bgSurface,
        titleColor: colors.textPrimary,
        bodyColor: colors.textSecondary,
        borderColor: colors.borderDefault,
        borderWidth: 1,
        callbacks: {
          title: (items) => {
            const raw = items[0]?.raw
            return raw?.title || t('adminAi.scatterPointTitle')
          },
          label: (ctx) => {
            const raw = ctx.raw
            const parts = [
              `${raw.x.toFixed(1)} m²`,
              formatCurrencyPln(raw.y),
            ]
            if (raw.osiedle) parts.push(raw.osiedle)
            return parts.join(' · ')
          },
        },
      },
    },
    scales: {
      x: {
        title: {
          display: true,
          text: t('adminAi.scatterAxisX'),
          color: colors.textSecondary,
        },
        grid: { color: colors.borderDefault },
        ticks: { color: colors.textSecondary },
      },
      y: {
        title: {
          display: true,
          text: t('adminAi.scatterAxisY'),
          color: colors.textSecondary,
        },
        grid: { color: colors.borderDefault },
        ticks: {
          color: colors.textSecondary,
          callback: (value) => `${Math.round(Number(value) / 1000)}k`,
        },
      },
    },
  }
}
