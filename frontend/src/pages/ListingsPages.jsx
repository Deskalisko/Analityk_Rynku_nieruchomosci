import { ListingDetailView } from '../features/listings/ListingDetailView'
import { ListingsCatalogView } from '../features/listings/ListingsCatalogView'
import { FavoritesView, MyListingsView } from '../features/listings/ListingsStarter'

export function ListingsPage() {
  return <ListingsCatalogView />
}

export function ListingDetailPage() {
  return <ListingDetailView />
}

export function MyListingsPage() {
  return <MyListingsView />
}

export function FavoritesPage() {
  return <FavoritesView />
}
