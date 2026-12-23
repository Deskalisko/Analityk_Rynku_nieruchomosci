import L from 'leaflet'
import { Crosshair, MapPin } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { GeoJSON, MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet'
import { Button } from '../../components/ui/Button'
import { useLanguage } from '../../context/useLanguage'
import { useTheme } from '../../context/useTheme'
import {
  DEFAULT_MAP_ZOOM,
  DISTRICT_FOCUS_ZOOM,
  RZESZOW_CENTER,
  toGeoJsonFeature,
} from '../map/mapHelpers'

function createPinIcon(isDark) {
  const color = isDark ? '#34D399' : '#165B49'
  const ring = isDark ? '#0E1115' : '#FFFFFF'
  return L.divIcon({
    className: 'arn-picker-marker',
    html: `<span style="display:block;width:20px;height:20px;border-radius:999px;background:${color};border:3px solid ${ring};box-shadow:0 2px 8px rgba(0,0,0,0.28);"></span>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  })
}

function MapClickHandler({ onPick }) {
  useMapEvents({
    click(event) {
      const { lat, lng } = event.latlng
      onPick(Number(lat.toFixed(6)), Number(lng.toFixed(6)))
    },
  })
  return null
}

function MapFocusSync({ target }) {
  const map = useMap()
  const lastKeyRef = useRef('')

  useEffect(() => {
    if (!target) {
      return
    }
    const key = `${target.lat}:${target.lon}:${target.zoom}`
    if (key === lastKeyRef.current) {
      return
    }
    lastKeyRef.current = key
    map.setView([target.lat, target.lon], target.zoom, { animate: true })
  }, [map, target])

  return null
}

export function LocationPickerMap({
  osiedla = [],
  selectedOsiedleId,
  lat,
  lon,
  onChangeCoords,
  onSelectOsiedle,
}) {
  const { isDark } = useTheme()
  const { t } = useLanguage()

  const pinIcon = useMemo(() => createPinIcon(isDark), [isDark])
  const parsedLat = lat !== '' && lat !== null && lat !== undefined ? Number(lat) : NaN
  const parsedLon = lon !== '' && lon !== null && lon !== undefined ? Number(lon) : NaN
  const hasMarker = Number.isFinite(parsedLat) && Number.isFinite(parsedLon)

  const selectedDistrict = useMemo(
    () => osiedla.find((item) => String(item.id) === String(selectedOsiedleId)) || null,
    [osiedla, selectedOsiedleId],
  )

  const focusTarget = useMemo(() => {
    if (selectedDistrict) {
      const dLat = Number(selectedDistrict.centrum_lat)
      const dLon = Number(selectedDistrict.centrum_lon)
      if (Number.isFinite(dLat) && Number.isFinite(dLon)) {
        return { lat: dLat, lon: dLon, zoom: DISTRICT_FOCUS_ZOOM }
      }
    }
    if (hasMarker) {
      return { lat: parsedLat, lon: parsedLon, zoom: DISTRICT_FOCUS_ZOOM }
    }
    return { lat: RZESZOW_CENTER[0], lon: RZESZOW_CENTER[1], zoom: DEFAULT_MAP_ZOOM }
  }, [selectedDistrict, hasMarker, parsedLat, parsedLon])

  const features = useMemo(
    () =>
      osiedla
        .map((osiedle) => ({
          id: osiedle.id,
          data: toGeoJsonFeature(osiedle),
          osiedle,
        }))
        .filter((item) => item.data !== null),
    [osiedla],
  )

  function handleCenterDistrict() {
    if (!selectedDistrict) {
      return
    }
    const dLat = Number(selectedDistrict.centrum_lat)
    const dLon = Number(selectedDistrict.centrum_lon)
    if (Number.isFinite(dLat) && Number.isFinite(dLon)) {
      onChangeCoords(Number(dLat.toFixed(6)), Number(dLon.toFixed(6)))
    }
  }

  return (
    <div className="arn-picker-stack">
      <div className="arn-picker-head">
        <div>
          <h3 className="arn-picker-title">
            <MapPin size={16} aria-hidden="true" />
            {t('listingForm.map.title')}
          </h3>
          <p className="arn-field-hint">{t('listingForm.map.hint')}</p>
        </div>
        {selectedDistrict ? (
          <Button variant="secondary" size="sm" onClick={handleCenterDistrict}>
            <Crosshair size={14} aria-hidden="true" />
            {t('listingForm.map.centerBtn')}
          </Button>
        ) : null}
      </div>

      <div className="arn-picker-map-box">
        <MapContainer
          center={hasMarker ? [parsedLat, parsedLon] : RZESZOW_CENTER}
          zoom={hasMarker ? DISTRICT_FOCUS_ZOOM : DEFAULT_MAP_ZOOM}
          style={{ width: '100%', height: '100%' }}
        >
          <TileLayer
            attribution="&copy; OpenStreetMap"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapClickHandler onPick={onChangeCoords} />
          <MapFocusSync target={focusTarget} />

          {features.map(({ id, data, osiedle }) => {
            const isSelected = String(id) === String(selectedOsiedleId)
            const strokeColor = isDark ? '#34D399' : '#165B49'
            return (
              <GeoJSON
                key={`${id}-${isSelected ? 'sel' : 'def'}-${isDark ? 'dark' : 'light'}`}
                data={data}
                style={{
                  color: strokeColor,
                  weight: isSelected ? 2.6 : 1.2,
                  opacity: isSelected ? 0.95 : 0.55,
                  fillColor: strokeColor,
                  fillOpacity: isSelected ? 0.2 : 0.06,
                }}
                eventHandlers={{
                  click(event) {
                    if (onSelectOsiedle) {
                      onSelectOsiedle(String(osiedle.id))
                    }
                    const { lat: cLat, lng: cLng } = event.latlng
                    onChangeCoords(Number(cLat.toFixed(6)), Number(cLng.toFixed(6)))
                  },
                }}
              >
                <Tooltip sticky>{osiedle.nazwa}</Tooltip>
              </GeoJSON>
            )
          })}

          {hasMarker ? (
            <Marker
              position={[parsedLat, parsedLon]}
              icon={pinIcon}
              draggable
              eventHandlers={{
                dragend(event) {
                  const pos = event.target.getLatLng()
                  onChangeCoords(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)))
                },
              }}
            />
          ) : null}
        </MapContainer>
      </div>

      <div className="arn-picker-coords mono">
        <span>
          {t('listingForm.map.latLabel')}: <strong>{hasMarker ? parsedLat.toFixed(6) : '—'}</strong>
        </span>
        <span>
          {t('listingForm.map.lonLabel')}: <strong>{hasMarker ? parsedLon.toFixed(6) : '—'}</strong>
        </span>
      </div>
    </div>
  )
}
