import { FeatureScaffold } from '../../components/ui/FeatureScaffold'
import { useLanguage } from '../../context/useLanguage'

export function ValuationFeatureView() {
  const { t } = useLanguage()
  return (
    <FeatureScaffold
      issue="#54"
      owner="Nikolas"
      title={t('starters.valuation.title')}
      description={t('starters.valuation.desc')}
      endpointInfo="POST /api/wycena (noValidate)"
    />
  )
}
