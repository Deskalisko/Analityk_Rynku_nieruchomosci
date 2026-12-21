import { AlertCircle } from 'lucide-react'
import { useLanguage } from '../../context/useLanguage'
import {
  flattenValidationErrors,
  formatValidationMessage,
  isGenericValidationSummary,
} from '../../utils/formErrors'

const KNOWN_HTTP_CODES = new Set([400, 401, 403, 404, 405, 413, 422, 429, 500, 502, 503, 504])

function resolveDefaultHeading({ title, error, t }) {
  if (title) {
    return title
  }

  const status = error?.status
  if (typeof status === 'number') {
    if (status === 0) {
      return t('common.networkErrorTitle')
    }
    if (status === 422) {
      return t('common.validationSummaryTitle')
    }
    if (KNOWN_HTTP_CODES.has(status)) {
      return t(`httpErrors.${status}.title`)
    }
    if (status >= 500) {
      return t('httpErrors.500.title')
    }
    if (status >= 400) {
      return t('httpErrors.400.title')
    }
  }

  return t('common.validationSummaryTitle')
}

export function ValidationErrors({
  error = null,
  errors = null,
  message = '',
  title = null,
  className = '',
}) {
  const { language, t } = useLanguage()

  const resolvedErrors = errors || error?.errors || null
  const rawMessage = message || error?.message || ''
  const resolvedMessage = formatValidationMessage(rawMessage, language)
  const items = flattenValidationErrors(resolvedErrors, language)

  const uniqueMessages = []
  for (const item of items) {
    if (item.message && !uniqueMessages.includes(item.message)) {
      uniqueMessages.push(item.message)
    }
  }

  if (!resolvedMessage && uniqueMessages.length === 0) {
    return null
  }

  const heading = resolveDefaultHeading({ title, error, t })
  const hideSummaryMessage =
    uniqueMessages.length > 0 &&
    (isGenericValidationSummary(resolvedMessage) || uniqueMessages.includes(resolvedMessage))

  const showMessageParagraph = Boolean(resolvedMessage) && !hideSummaryMessage

  return (
    <div
      className={`arn-alert arn-alert--danger ${className}`.trim()}
      role="alert"
    >
      <div className="arn-alert-head">
        <AlertCircle size={18} aria-hidden="true" />
        <strong>{heading}</strong>
      </div>
      {showMessageParagraph ? (
        <p className="arn-alert-message">{resolvedMessage}</p>
      ) : null}
      {uniqueMessages.length === 1 && !showMessageParagraph ? (
        <p className="arn-alert-message">{uniqueMessages[0]}</p>
      ) : uniqueMessages.length > 0 ? (
        <ul className="arn-alert-list">
          {uniqueMessages.map((msg, idx) => (
            <li key={`${idx}-${msg}`}>{msg}</li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
