import { FeatureScaffold } from '../../components/ui/FeatureScaffold'
import { useLanguage } from '../../context/useLanguage'

export function ListingsCatalogView() {
  const { t } = useLanguage()
  return (
    <FeatureScaffold
      issue="#52"
      owner="Nikolas"
      title={t('starters.listings.title')}
      description={t('starters.listings.desc')}
      endpointInfo="GET /api/ogloszenia"
    />
  )
}

export function MyListingsView() {
  const { t } = useLanguage()
  return (
    <FeatureScaffold
      issue="#57 / #58"
      owner="Nikolas / Dominik"
      title={t('starters.myListings.title')}
      description={t('starters.myListings.desc')}
      endpointInfo="POST / PUT / DELETE /api/ogloszenia"
    />
  )
}

export function FavoritesView() {
  const { t } = useLanguage()
  return (
    <FeatureScaffold
      issue="#89"
      owner="Nikolas"
      title={t('starters.favorites.title')}
      description={t('starters.favorites.desc')}
      endpointInfo="GET / POST / DELETE /api/ulubione"
    />
  )
}
