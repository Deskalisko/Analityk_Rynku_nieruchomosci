import { AlertTriangle, ArrowUpRight, Building2, Layers, MapPin, Palette } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CircleMarker, GeoJSON, MapContainer, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet'
import { Link } from 'react-router-dom'
import { ClusterBadge } from '../../components/ui/Badge'
import { Card } from '../../components/ui/Card'
import { LoadingOverlay } from '../../components/ui/LoadingOverlay'
import { useLanguage } from '../../context/useLanguage'
import { useTheme } from '../../context/useTheme'
import {
  formatArea,
  formatCurrencyPln,
  formatPricePerM2,
} from '../../utils/formatters'
import {
  DEFAULT_MAP_ZOOM,
  DISTRICT_FOCUS_ZOOM,
  RZESZOW_CENTER,
  getLegendItems,
  getPinStyle,
  toGeoJsonFeature,
} from './mapHelpers'

function MapViewController({ osiedla, selectedOsiedleId }) {
  const map = useMap()
  const prevSelectionRef = useRef('')

  useEffect(() => {
    const nextId = selectedOsiedleId ? String(selectedOsiedleId) : ''
    if (nextId === prevSelectionRef.current) {
      return
    }

    if (!nextId) {
      prevSelectionRef.current = ''
      map.setView(RZESZOW_CENTER, DEFAULT_MAP_ZOOM, { animate: true })
      return
    }

    const match = osiedla.find((item) => String(item.id) === nextId)
    const lat = Number(match?.centrum_lat)
    const lon = Number(match?.centrum_lon)
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      prevSelectionRef.current = nextId
      map.setView([lat, lon], DISTRICT_FOCUS_ZOOM, { animate: true })
    }
  }, [map, osiedla, selectedOsiedleId])

  return null
}

function ListingMapPopup({ listing }) {
  const { t } = useLanguage()
  const [imgFailed, setImgFailed] = useState(false)
  const imageUrl = listing.obrazek_url || null
  const showImage = Boolean(imageUrl) && !imgFailed

  return (
    <div className="arn-map-popup">
      <div className="arn-map-popup-media">
        {showImage ? (
          <img
            src={imageUrl}
            alt={listing.tytul}
            loading="lazy"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className="arn-map-popup-placeholder">
            <Building2 size={20} aria-hidden="true" />
          </div>
        )}
        <div className="arn-map-popup-badge">
          <ClusterBadge klastrId={listing.klastr_id} label={listing.nazwa_klastra} />
        </div>
      </div>

      <div className="arn-map-popup-body">
        <Link to={`/oferty/${listing.id}`} className="arn-map-popup-title">
          {listing.tytul}
        </Link>

        {listing.osiedle?.nazwa && (
          <div className="arn-map-popup-district">
            <MapPin size={12} aria-hidden="true" />
            <span>
              {listing.osiedle.nazwa}
              {listing.spoldzielnia?.skrot ? ` · ${listing.spoldzielnia.skrot}` : ''}
            </span>
          </div>
        )}

        <div className="arn-map-popup-prices mono">
          <strong>{formatCurrencyPln(listing.cena)}</strong>
          <span>{formatPricePerM2(listing.cena_m2)}</span>
        </div>

        <div className="arn-map-popup-specs mono">
          <span>{formatArea(listing.metraz)}</span>
          <span>·</span>
          <span>
            {listing.liczba_pokoi} {t('listings.roomsShort')}
          </span>
          {listing.sugerowana_cena_ai !== null && listing.sugerowana_cena_ai !== undefined && (
            <>
              <span>·</span>
              <span>
                {t('map.popupAiPrice')} {formatCurrencyPln(listing.sugerowana_cena_ai)}
              </span>
            </>
          )}
        </div>

        <Link to={`/oferty/${listing.id}`} className="arn-map-popup-cta">
          {t('map.popupDetailsBtn')}
          <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}

export function RzeszowListingsMap({
  listings = [],
  osiedla = [],
  selectedOsiedleId = '',
  onSelectOsiedle = null,
  colorMode = 'cena',
  onColorModeChange,
  showBoundaries = true,
  onToggleBoundaries,
  loading = false,
  tall = true,
}) {
  const { isDark } = useTheme()
  const { t, lang } = useLanguage()

  const features = useMemo(
    () =>
      osiedla
        .map((osiedle) => ({
          id: osiedle.id,
          data: toGeoJsonFeature(osiedle),
          osiedle,
        }))
        .filter((item) => item.data !== null),
    [osiedla]
  )

  const validListings = useMemo(
    () =>
      listings.filter((item) => {
        const lat = Number(item?.lat)
        const lon = Number(item?.lon)
        return Number.isFinite(lat) && Number.isFinite(lon) && lat !== 0 && lon !== 0
      }),
    [listings]
  )

  const anomalyCount = useMemo(
    () => validListings.filter((item) => Number(item?.klastr_id) === -1).length,
    [validListings]
  )

  const legendItems = useMemo(
    () => getLegendItems(colorMode, isDark, t),
    [colorMode, isDark, t]
  )

  const baseStroke = isDark ? '#34D399' : '#165B49'
  const activeStroke = isDark ? '#F59E0B' : '#B9541C'

  const modeChoices = [
    { id: 'cena', label: t('map.modePrice'), icon: Palette },
    { id: 'klaster', label: t('map.modeCluster'), icon: Layers },
    { id: 'dbscan', label: t('map.modeDbscan'), icon: AlertTriangle },
  ]

  return (
    <Card>
      <div className="arn-map-toolbar">
        <div className="arn-map-toolbar-group">
          <span className="arn-map-toolbar-label">{t('map.colorModeLabel')}</span>
          <div className="arn-segmented" role="group" aria-label={t('map.colorModeAria')}>
            {modeChoices.map((choice) => {
              const Icon = choice.icon
              const active = colorMode === choice.id
              return (
                <button
                  key={choice.id}
                  type="button"
                  className={`arn-segmented-btn ${active ? 'is-active' : ''}`.trim()}
                  aria-pressed={active}
                  onClick={() => onColorModeChange?.(choice.id)}
                >
                  <Icon size={14} aria-hidden="true" />
                  {choice.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="arn-map-toolbar-meta">
          {typeof onToggleBoundaries === 'function' && (
            <button
              type="button"
              className={`arn-room-pill arn-map-boundaries-btn ${showBoundaries ? 'is-active' : ''}`.trim()}
              aria-pressed={showBoundaries}
              onClick={onToggleBoundaries}
            >
              <Layers size={14} aria-hidden="true" />
              {t('map.toggleBoundaries')}
            </button>
          )}

          <span className="arn-badge arn-badge--accent mono">
            {validListings.length} {t('map.pinsCount')}
          </span>

          {anomalyCount > 0 && (
            <span className="arn-badge arn-badge--seg-anomaly mono">
              {anomalyCount} {t('map.anomaliesBadge')}
            </span>
          )}
        </div>
      </div>

      <LoadingOverlay active={loading} label={t('map.loadingMap')}>
        <div className={`arn-map-box ${tall ? 'arn-map-box--tall' : ''}`.trim()}>
          <MapContainer
            center={RZESZOW_CENTER}
            zoom={DEFAULT_MAP_ZOOM}
            minZoom={11}
            maxZoom={18}
            zoomSnap={1}
            zoomDelta={1}
            scrollWheelZoom
            style={{ width: '100%', height: '100%' }}
          >
            <MapViewController osiedla={osiedla} selectedOsiedleId={selectedOsiedleId} />
            <TileLayer
              attribution="&copy; OpenStreetMap"
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              detectRetina
              maxZoom={18}
              maxNativeZoom={19}
              keepBuffer={4}
              updateWhenIdle={false}
            />

            {showBoundaries &&
              features.map(({ id, data, osiedle }) => {
                const isSelected =
                  selectedOsiedleId !== '' && String(id) === String(selectedOsiedleId)
                const stroke = isSelected ? activeStroke : baseStroke

                return (
                  <GeoJSON
                    key={`${id}-${isSelected ? 'sel' : 'base'}-${isDark ? 'dark' : 'light'}-${lang}`}
                    data={data}
                    style={{
                      color: stroke,
                      weight: isSelected ? 3 : 1.7,
                      opacity: isSelected ? 1 : 0.8,
                      fillColor: stroke,
                      fillOpacity: isSelected ? 0.24 : isDark ? 0.12 : 0.1,
                    }}
                    eventHandlers={
                      onSelectOsiedle
                        ? {
                            click: () =>
                              onSelectOsiedle(isSelected ? '' : String(osiedle.id)),
                          }
                        : undefined
                    }
                  >
                    <Tooltip sticky>
                      <div>
                        <strong>{osiedle.nazwa}</strong>
                        <div>
                          {t('home.tooltipAvg')} {formatPricePerM2(osiedle.srednia_cena_m2)}
                        </div>
                        {typeof osiedle.ogloszenia_count === 'number' && (
                          <div>
                            {t('home.tooltipOffers')} {osiedle.ogloszenia_count}
                          </div>
                        )}
                        {onSelectOsiedle && (
                          <div style={{ marginTop: 2, opacity: 0.78 }}>
                            {t('map.districtClickHint')}
                          </div>
                        )}
                      </div>
                    </Tooltip>
                  </GeoJSON>
                )
              })}

            {validListings.map((listing) => {
              const pinStyle = getPinStyle(listing, colorMode, isDark)
              return (
                <CircleMarker
                  key={`${listing.id}-${colorMode}-${isDark ? 'd' : 'l'}`}
                  center={[Number(listing.lat), Number(listing.lon)]}
                  pathOptions={pinStyle}
                  radius={pinStyle.radius}
                >
                  <Popup minWidth={255} maxWidth={290}>
                    <ListingMapPopup listing={listing} />
                  </Popup>
                </CircleMarker>
              )
            })}
          </MapContainer>
        </div>
      </LoadingOverlay>

      <div className="arn-map-legend" aria-label={t('map.colorModeAria')}>
        {legendItems.map((item) => (
          <span key={item.key} className="arn-map-legend-item">
            <span
              className="arn-map-legend-dot"
              style={{ backgroundColor: item.color }}
              aria-hidden="true"
            />
            <span>{item.label}</span>
          </span>
        ))}
      </div>
    </Card>
  )
}
