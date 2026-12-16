import { FeatureScaffold } from '../../components/ui/FeatureScaffold'
import { useLanguage } from '../../context/useLanguage'

export function MapFeatureView() {
  const { t } = useLanguage()
  return (
    <FeatureScaffold
      issue="#53"
      owner="Kamil"
      title={t('starters.map.title')}
      description={t('starters.map.desc')}
      endpointInfo="GET /api/osiedla, GET /api/ogloszenia"
    />
  )
}
