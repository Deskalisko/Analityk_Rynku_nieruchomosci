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
