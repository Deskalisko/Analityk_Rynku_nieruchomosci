import { ListingDetailView } from '../features/listings/ListingDetailView'
import { ListingFormView } from '../features/listings/ListingFormView'
import { ListingsCatalogView } from '../features/listings/ListingsCatalogView'
import { FavoritesView } from '../features/listings/ListingsStarter'
import { MyListingsView } from '../features/listings/MyListingsView'

export function ListingsPage() {
  return <ListingsCatalogView />
}

export function ListingDetailPage() {
  return <ListingDetailView />
}

export function MyListingsPage() {
  return <MyListingsView />
}

export function ListingFormPage() {
  return <ListingFormView />
}

export function FavoritesPage() {
  return <FavoritesView />
}
