export const PRICE_BOUNDS = {
  min: 150000,
  max: 2500000,
  step: 25000,
}

export const AREA_BOUNDS = {
  min: 20,
  max: 120,
  step: 1,
}

export const PER_PAGE_OPTIONS = [12, 24, 36]

export const ALLOWED_SORTS = [
  'created_at:desc',
  'cena:asc',
  'cena:desc',
  'metraz:asc',
  'metraz:desc',
  'liczba_pokoi:desc',
]

export const DEFAULT_FILTERS = {
  q: '',
  osiedle_id: '',
  klastr_id: '',
  rooms: '',
  cena_min: PRICE_BOUNDS.min,
  cena_max: PRICE_BOUNDS.max,
  metraz_min: AREA_BOUNDS.min,
  metraz_max: AREA_BOUNDS.max,
  sort: 'created_at:desc',
  per_page: 12,
  page: 1,
}

function clampNumber(raw, fallback, min, max) {
  if (raw === null || raw === undefined || raw === '') {
    return fallback
  }
  const num = Number(raw)
  if (!Number.isFinite(num)) {
    return fallback
  }
  return Math.min(max, Math.max(min, num))
}

export function parseFiltersFromSearchParams(searchParams) {
  const q = searchParams.get('q') ?? ''
  const rawOsiedle = searchParams.get('osiedle_id')
  const parsedOsiedle = rawOsiedle !== null && rawOsiedle !== '' ? Number(rawOsiedle) : NaN
  const osiedleId =
    Number.isInteger(parsedOsiedle) && parsedOsiedle > 0 ? String(parsedOsiedle) : ''
  const rawKlastr = searchParams.get('klastr_id')
  const klastrId =
    rawKlastr !== null && ['-1', '0', '1', '2'].includes(rawKlastr) ? rawKlastr : ''

  let rooms = searchParams.get('rooms') ?? ''
  if (!rooms) {
    const exactRooms = searchParams.get('liczba_pokoi')
    const minRooms = searchParams.get('liczba_pokoi_min')
    if (exactRooms && ['1', '2', '3'].includes(exactRooms)) {
      rooms = exactRooms
    } else if (minRooms === '4' || exactRooms === '4') {
      rooms = '4+'
    }
  } else if (!['1', '2', '3', '4+'].includes(rooms)) {
    rooms = ''
  }

  let cenaMin = clampNumber(
    searchParams.get('cena_min'),
    DEFAULT_FILTERS.cena_min,
    PRICE_BOUNDS.min,
    PRICE_BOUNDS.max
  )
  let cenaMax = clampNumber(
    searchParams.get('cena_max'),
    DEFAULT_FILTERS.cena_max,
    PRICE_BOUNDS.min,
    PRICE_BOUNDS.max
  )
  if (cenaMin > cenaMax) {
    cenaMin = DEFAULT_FILTERS.cena_min
    cenaMax = DEFAULT_FILTERS.cena_max
  }

  let metrazMin = clampNumber(
    searchParams.get('metraz_min'),
    DEFAULT_FILTERS.metraz_min,
    AREA_BOUNDS.min,
    AREA_BOUNDS.max
  )
  let metrazMax = clampNumber(
    searchParams.get('metraz_max'),
    DEFAULT_FILTERS.metraz_max,
    AREA_BOUNDS.min,
    AREA_BOUNDS.max
  )
  if (metrazMin > metrazMax) {
    metrazMin = DEFAULT_FILTERS.metraz_min
    metrazMax = DEFAULT_FILTERS.metraz_max
  }

  let sort = searchParams.get('sort') ?? ''
  if (!sort) {
    const sortBy = searchParams.get('sort_by')
    const sortDir = searchParams.get('sort_dir')
    if (sortBy && sortDir) {
      sort = `${sortBy}:${sortDir}`
    }
  }
  if (!ALLOWED_SORTS.includes(sort)) {
    sort = DEFAULT_FILTERS.sort
  }

  const rawPerPage = Number(searchParams.get('per_page'))
  const perPage = PER_PAGE_OPTIONS.includes(rawPerPage)
    ? rawPerPage
    : DEFAULT_FILTERS.per_page

  const rawPage = Number(searchParams.get('page'))
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1

  return {
    q,
    osiedle_id: osiedleId,
    klastr_id: klastrId,
    rooms,
    cena_min: cenaMin,
    cena_max: cenaMax,
    metraz_min: metrazMin,
    metraz_max: metrazMax,
    sort,
    per_page: perPage,
    page,
  }
}

export function buildSearchParamsFromFilters(filters) {
  const params = new URLSearchParams()

  const trimmedQ = (filters.q ?? '').trim()
  if (trimmedQ) {
    params.set('q', trimmedQ)
  }
  if (filters.osiedle_id !== '' && filters.osiedle_id !== null && filters.osiedle_id !== undefined) {
    params.set('osiedle_id', String(filters.osiedle_id))
  }
  if (filters.klastr_id !== '' && filters.klastr_id !== null && filters.klastr_id !== undefined) {
    params.set('klastr_id', String(filters.klastr_id))
  }
  if (filters.rooms) {
    params.set('rooms', filters.rooms)
  }
  if (Number(filters.cena_min) > PRICE_BOUNDS.min) {
    params.set('cena_min', String(filters.cena_min))
  }
  if (Number(filters.cena_max) < PRICE_BOUNDS.max) {
    params.set('cena_max', String(filters.cena_max))
  }
  if (Number(filters.metraz_min) > AREA_BOUNDS.min) {
    params.set('metraz_min', String(filters.metraz_min))
  }
  if (Number(filters.metraz_max) < AREA_BOUNDS.max) {
    params.set('metraz_max', String(filters.metraz_max))
  }
  if (filters.sort && filters.sort !== DEFAULT_FILTERS.sort) {
    params.set('sort', filters.sort)
  }
  if (Number(filters.per_page) !== DEFAULT_FILTERS.per_page) {
    params.set('per_page', String(filters.per_page))
  }
  if (Number(filters.page) > 1) {
    params.set('page', String(filters.page))
  }

  return params
}

export function buildApiParamsFromFilters(filters) {
  const [sortBy, sortDir] = (filters.sort || DEFAULT_FILTERS.sort).split(':')
  const params = {
    sort_by: sortBy || 'created_at',
    sort_dir: sortDir || 'desc',
    per_page: Number(filters.per_page) || DEFAULT_FILTERS.per_page,
    page: Number(filters.page) || 1,
  }

  const trimmedQ = (filters.q ?? '').trim()
  if (trimmedQ) {
    params.q = trimmedQ
  }
  if (filters.osiedle_id !== '' && filters.osiedle_id !== null && filters.osiedle_id !== undefined) {
    params.osiedle_id = Number(filters.osiedle_id)
  }
  if (filters.klastr_id !== '' && filters.klastr_id !== null && filters.klastr_id !== undefined) {
    params.klastr_id = Number(filters.klastr_id)
  }

  if (filters.rooms === '4+') {
    params.liczba_pokoi_min = 4
  } else if (['1', '2', '3'].includes(filters.rooms)) {
    params.liczba_pokoi = Number(filters.rooms)
  }

  if (Number(filters.cena_min) > PRICE_BOUNDS.min) {
    params.cena_min = Number(filters.cena_min)
  }
  if (Number(filters.cena_max) < PRICE_BOUNDS.max) {
    params.cena_max = Number(filters.cena_max)
  }
  if (Number(filters.metraz_min) > AREA_BOUNDS.min) {
    params.metraz_min = Number(filters.metraz_min)
  }
  if (Number(filters.metraz_max) < AREA_BOUNDS.max) {
    params.metraz_max = Number(filters.metraz_max)
  }

  return params
}

export function countActiveFilters(filters) {
  let count = 0
  if ((filters.q ?? '').trim()) count += 1
  if (filters.osiedle_id !== '' && filters.osiedle_id !== null && filters.osiedle_id !== undefined) {
    count += 1
  }
  if (filters.klastr_id !== '' && filters.klastr_id !== null && filters.klastr_id !== undefined) {
    count += 1
  }
  if (filters.rooms) count += 1
  if (Number(filters.cena_min) > PRICE_BOUNDS.min || Number(filters.cena_max) < PRICE_BOUNDS.max) {
    count += 1
  }
  if (Number(filters.metraz_min) > AREA_BOUNDS.min || Number(filters.metraz_max) < AREA_BOUNDS.max) {
    count += 1
  }
  return count
}

export function extractFcmBars(fcm) {
  if (!fcm || typeof fcm !== 'object') {
    return []
  }

  const procMap = fcm.przynaleznosci_proc
  const rawArr = Array.isArray(fcm.przynaleznosci) ? fcm.przynaleznosci : null

  const getPct = (name, idx) => {
    if (procMap && typeof procMap[name] === 'number') {
      return Math.max(0, Math.min(100, procMap[name]))
    }
    if (rawArr && typeof rawArr[idx] === 'number') {
      return Math.max(0, Math.min(100, Number((rawArr[idx] * 100).toFixed(2))))
    }
    return 0
  }

  return [
    {
      id: 0,
      labelKey: 'clusters.0',
      tokenVar: '--seg-ekonomiczny',
      pct: getPct('Ekonomiczny', 0),
    },
    {
      id: 1,
      labelKey: 'clusters.1',
      tokenVar: '--seg-standardowy',
      pct: getPct('Standardowy', 1),
    },
    {
      id: 2,
      labelKey: 'clusters.2',
      tokenVar: '--seg-premium',
      pct: getPct('Premium', 2),
    },
  ]
}

export function computeAiDiff(cena, sugerowanaCenaAi) {
  if (
    cena === null ||
    cena === undefined ||
    sugerowanaCenaAi === null ||
    sugerowanaCenaAi === undefined
  ) {
    return null
  }
  const priceNum = Number(cena)
  const aiNum = Number(sugerowanaCenaAi)
  if (!Number.isFinite(priceNum) || !Number.isFinite(aiNum) || aiNum <= 0) {
    return null
  }

  const diffPln = priceNum - aiNum
  const diffPct = (diffPln / aiNum) * 100
  let status = 'fair'
  if (diffPct <= -5) {
    status = 'below'
  } else if (diffPct >= 5) {
    status = 'above'
  }

  return {
    diffPln,
    diffPct,
    status,
  }
}
