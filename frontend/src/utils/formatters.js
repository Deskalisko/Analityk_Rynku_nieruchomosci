const intFormatter = new Intl.NumberFormat('pl-PL', {
  maximumFractionDigits: 0,
})

const decFormatter = new Intl.NumberFormat('pl-PL', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatCurrencyPln(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—'
  }
  return `${intFormatter.format(Math.round(Number(value)))} zł`
}

export function formatPricePerM2(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—'
  }
  return `${intFormatter.format(Math.round(Number(value)))} zł/m²`
}

export function formatRentPerM2(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—'
  }
  return `${decFormatter.format(Number(value))} zł/m²`
}

export function formatArea(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—'
  }
  return `${decFormatter.format(Number(value))} m²`
}

export function formatPercent(value, digits = 1) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—'
  }
  return `${new Intl.NumberFormat('pl-PL', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number(value))}%`
}

export function formatDate(isoString, lang = 'pl') {
  if (!isoString) {
    return '—'
  }
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) {
    return '—'
  }
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'pl-PL', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date)
}
