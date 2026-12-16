import { GeoJSON, MapContainer, TileLayer, Tooltip } from 'react-leaflet'
import { useLanguage } from '../../context/useLanguage'
import { useTheme } from '../../context/useTheme'
import { formatPricePerM2 } from '../../utils/formatters'

const RZESZOW_CENTER = [50.035, 22.003]

function toGeoJsonFeature(osiedle) {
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

export function RzeszowOverviewMap({ osiedla = [] }) {
  const { isDark } = useTheme()
  const { t, lang } = useLanguage()
  const strokeColor = isDark ? '#34D399' : '#165B49'

  const features = osiedla
    .map((osiedle) => ({
      id: osiedle.id,
      data: toGeoJsonFeature(osiedle),
      osiedle,
    }))
    .filter((item) => item.data !== null)

  return (
    <div className="arn-map-box">
      <MapContainer
        center={RZESZOW_CENTER}
        zoom={12}
        scrollWheelZoom={false}
        style={{ width: '100%', height: '100%' }}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {features.map(({ id, data, osiedle }) => (
          <GeoJSON
            key={`${id}-${isDark ? 'dark' : 'light'}-${lang}`}
            data={data}
            style={{
              color: strokeColor,
              weight: 1.8,
              opacity: 0.9,
              fillColor: strokeColor,
              fillOpacity: isDark ? 0.16 : 0.13,
            }}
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
              </div>
            </Tooltip>
          </GeoJSON>
        ))}
      </MapContainer>
    </div>
  )
}
