export const RENT_PER_PAGE_OPTIONS = [10, 20, 50]

export const DEFAULT_RENT_FILTERS = {
  q: '',
  status: '',
  spoldzielnia_id: '',
  data_od: '',
  data_do: '',
  stawka_min: '',
  stawka_max: '',
  sort: 'data_zgloszenia:desc',
  per_page: 10,
  page: 1,
}

export function buildRentApiParams(filters) {
  const [sortBy, sortDir] = (filters.sort || DEFAULT_RENT_FILTERS.sort).split(':')
  const params = {
    sort_by: sortBy || 'data_zgloszenia',
    sort_dir: sortDir || 'desc',
    per_page: Number(filters.per_page) || DEFAULT_RENT_FILTERS.per_page,
    page: Number(filters.page) || 1,
  }

  const trimmedQ = (filters.q ?? '').trim()
  if (trimmedQ) params.q = trimmedQ
  if (filters.status) params.status = filters.status
  if (filters.spoldzielnia_id) params.spoldzielnia_id = Number(filters.spoldzielnia_id)
  if (filters.data_od) params.data_od = filters.data_od
  if (filters.data_do) params.data_do = filters.data_do
  if (filters.stawka_min !== '' && filters.stawka_min !== null && filters.stawka_min !== undefined) {
    params.stawka_min = filters.stawka_min
  }
  if (filters.stawka_max !== '' && filters.stawka_max !== null && filters.stawka_max !== undefined) {
    params.stawka_max = filters.stawka_max
  }

  return params
}

export function countActiveRentFilters(filters) {
  let count = 0
  if ((filters.q ?? '').trim()) count += 1
  if (filters.status) count += 1
  if (filters.spoldzielnia_id) count += 1
  if (filters.data_od || filters.data_do) count += 1
  if (filters.stawka_min !== '' || filters.stawka_max !== '') count += 1
  return count
}

export function computeRateDelta(currentRate, nextRate) {
  const curr = Number(currentRate)
  const next = Number(nextRate)
  if (!Number.isFinite(curr) || !Number.isFinite(next) || curr <= 0) {
    return null
  }
  const diffPln = next - curr
  const diffPct = (diffPln / curr) * 100
  let direction = 'same'
  if (diffPln > 0.005) direction = 'up'
  else if (diffPln < -0.005) direction = 'down'
  return { diffPln, diffPct, direction }
}

export function getDaysWaiting(isoDate) {
  if (!isoDate) return null
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return null
  const diffMs = Date.now() - date.getTime()
  return Math.max(0, Math.floor(diffMs / 86_400_000))
}
