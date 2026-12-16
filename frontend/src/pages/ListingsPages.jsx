import {
  FavoritesView,
  ListingsCatalogView,
  MyListingsView,
} from '../features/listings/ListingsStarter'

export function ListingsPage() {
  return <ListingsCatalogView />
}

export function MyListingsPage() {
  return <MyListingsView />
}

export function FavoritesPage() {
  return <FavoritesView />
}
