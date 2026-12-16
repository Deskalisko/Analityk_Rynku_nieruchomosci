import { HttpErrorView } from '../components/ui/HttpErrorView'

export function NotFoundPage() {
  return <HttpErrorView code={404} />
}
