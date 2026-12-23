import { fetchOgloszenia } from '../../api/endpoints'

export const RZESZOW_CENTER = [50.035, 22.003]
export const DEFAULT_MAP_ZOOM = 12
export const DISTRICT_FOCUS_ZOOM = 14
export const LISTING_FOCUS_ZOOM = 15

export const MAP_COLOR_MODES = ['cena', 'klaster', 'dbscan']

export const PRICE_M2_LOW_THRESHOLD = 9500
export const PRICE_M2_HIGH_THRESHOLD = 12000

export function toGeoJsonFeature(osiedle) {
  const geo = osiedle?.geojson
  if (!geo || typeof geo !== 'object') {
    return null
  }
  if (geo.type === 'Feature') {
    return {
      ...geo,
      properties: { ...(geo.properties || {}), ...osiedle },
    }
  }
  if (geo.type === 'FeatureCollection') {
    return geo
  }
  return {
    type: 'Feature',
    geometry: geo,
    properties: {
      id: osiedle.id,
      nazwa: osiedle.nazwa,
      srednia_cena_m2: osiedle.srednia_cena_m2,
      ogloszenia_count: osiedle.ogloszenia_count,
    },
  }
}

export async function fetchAllFilteredListings(apiParams = {}, { signal } = {}) {
  const baseParams = {
    ...apiParams,
    per_page: 100,
    page: 1,
  }

  const firstPage = await fetchOgloszenia(baseParams, { signal })
  const lastPage = Math.min(Number(firstPage.meta?.last_page || 1), 10)

  if (lastPage <= 1) {
    return {
      items: firstPage.items,
      total: firstPage.meta?.total ?? firstPage.items.length,
    }
  }

  const extraRequests = []
  for (let page = 2; page <= lastPage; page += 1) {
    extraRequests.push(fetchOgloszenia({ ...baseParams, page }, { signal }))
  }

  const extraResults = await Promise.all(extraRequests)
  const allItems = [
    ...firstPage.items,
    ...extraResults.flatMap((res) => res.items),
  ]

  return {
    items: allItems,
    total: firstPage.meta?.total ?? allItems.length,
  }
}

export function getListingPricePerM2(listing) {
  if (listing?.cena_m2 !== null && listing?.cena_m2 !== undefined) {
    const val = Number(listing.cena_m2)
    if (Number.isFinite(val) && val > 0) {
      return val
    }
  }
  const cena = Number(listing?.cena)
  const metraz = Number(listing?.metraz)
  if (Number.isFinite(cena) && Number.isFinite(metraz) && metraz > 0) {
    return cena / metraz
  }
  return null
}

export function getPinStyle(listing, colorMode, isDark) {
  if (colorMode === 'dbscan') {
    const isAnomaly = Number(listing?.klastr_id) === -1
    if (isAnomaly) {
      return {
        color: isDark ? '#FCA5A5' : '#991B1B',
        fillColor: isDark ? '#F87171' : '#DC2626',
        fillOpacity: 0.92,
        weight: 2.5,
        radius: 9,
      }
    }
    return {
      color: isDark ? '#34D399' : '#165B49',
      fillColor: isDark ? '#10B981' : '#165B49',
      fillOpacity: 0.62,
      weight: 1.5,
      radius: 6,
    }
  }

  if (colorMode === 'klaster') {
    const klastr = listing?.klastr_id
    const num = klastr === null || klastr === undefined ? null : Number(klastr)
    if (num === 0) {
      return {
        color: isDark ? '#5EEAD4' : '#0F766E',
        fillColor: isDark ? '#2DD4BF' : '#0F766E',
        fillOpacity: 0.84,
        weight: 1.8,
        radius: 7,
      }
    }
    if (num === 1) {
      return {
        color: isDark ? '#E2E8F0' : '#1E293B',
        fillColor: isDark ? '#94A3B8' : '#334155',
        fillOpacity: 0.84,
        weight: 1.8,
        radius: 7,
      }
    }
    if (num === 2) {
      return {
        color: isDark ? '#FDBA74' : '#7C2D12',
        fillColor: isDark ? '#FB923C' : '#9A3412',
        fillOpacity: 0.86,
        weight: 1.8,
        radius: 7.5,
      }
    }
    if (num === -1) {
      return {
        color: isDark ? '#FCA5A5' : '#991B1B',
        fillColor: isDark ? '#F87171' : '#B91C1C',
        fillOpacity: 0.92,
        weight: 2.2,
        radius: 8.5,
      }
    }
    return {
      color: isDark ? '#CBD5E1' : '#475569',
      fillColor: '#64748B',
      fillOpacity: 0.72,
      weight: 1.5,
      radius: 6.5,
    }
  }

  // Tryb 'cena' (cena za m2)
  const priceM2 = getListingPricePerM2(listing)
  if (priceM2 === null) {
    return {
      color: isDark ? '#CBD5E1' : '#475569',
      fillColor: '#64748B',
      fillOpacity: 0.7,
      weight: 1.5,
      radius: 6.5,
    }
  }
  if (priceM2 < PRICE_M2_LOW_THRESHOLD) {
    return {
      color: isDark ? '#5EEAD4' : '#0F766E',
      fillColor: isDark ? '#2DD4BF' : '#0F766E',
      fillOpacity: 0.84,
      weight: 1.8,
      radius: 7,
    }
  }
  if (priceM2 <= PRICE_M2_HIGH_THRESHOLD) {
    return {
      color: isDark ? '#FCD34D' : '#92400E',
      fillColor: isDark ? '#F59E0B' : '#B9541C',
      fillOpacity: 0.84,
      weight: 1.8,
      radius: 7,
    }
  }
  return {
    color: isDark ? '#FCA5A5' : '#991B1B',
    fillColor: isDark ? '#F87171' : '#B91C1C',
    fillOpacity: 0.88,
    weight: 2,
    radius: 7.5,
  }
}

export function getLegendItems(colorMode, isDark, t) {
  if (colorMode === 'dbscan') {
    return [
      {
        key: 'standard',
        color: isDark ? '#10B981' : '#165B49',
        label: t('map.legendDbscanNormal'),
      },
      {
        key: 'anomaly',
        color: isDark ? '#F87171' : '#DC2626',
        label: t('map.legendDbscanAnomaly'),
      },
    ]
  }

  if (colorMode === 'klaster') {
    return [
      {
        key: '0',
        color: isDark ? '#2DD4BF' : '#0F766E',
        label: t('clusters.0'),
      },
      {
        key: '1',
        color: isDark ? '#94A3B8' : '#334155',
        label: t('clusters.1'),
      },
      {
        key: '2',
        color: isDark ? '#FB923C' : '#9A3412',
        label: t('clusters.2'),
      },
      {
        key: '-1',
        color: isDark ? '#F87171' : '#B91C1C',
        label: t('clusters.anomaly'),
      },
      {
        key: 'none',
        color: '#64748B',
        label: t('clusters.none'),
      },
    ]
  }

  return [
    {
      key: 'low',
      color: isDark ? '#2DD4BF' : '#0F766E',
      label: t('map.legendPriceLow'),
    },
    {
      key: 'mid',
      color: isDark ? '#F59E0B' : '#B9541C',
      label: t('map.legendPriceMid'),
    },
    {
      key: 'high',
      color: isDark ? '#F87171' : '#B91C1C',
      label: t('map.legendPriceHigh'),
    },
  ]
}
