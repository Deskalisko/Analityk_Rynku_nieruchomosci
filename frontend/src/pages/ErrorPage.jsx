import { useParams } from 'react-router-dom'
import { HttpErrorView } from '../components/ui/HttpErrorView'

const ALLOWED_CODES = [400, 401, 403, 404, 405, 413, 422, 429, 500, 502, 503, 504]

export function ErrorPage() {
  const { code } = useParams()
  const parsed = Number(code)
  const resolvedCode = ALLOWED_CODES.includes(parsed) ? parsed : 404

  return <HttpErrorView code={resolvedCode} />
}
