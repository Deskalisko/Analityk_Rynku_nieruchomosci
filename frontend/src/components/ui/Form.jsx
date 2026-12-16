import { LoadingOverlay } from './LoadingOverlay'

export function Form({
  onSubmit,
  loading = false,
  loadingLabel = null,
  className = '',
  children,
  ...rest
}) {
  function handleSubmit(event) {
    event.preventDefault()
    if (loading) {
      return
    }
    if (typeof onSubmit === 'function') {
      onSubmit(event)
    }
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className={className}
      {...rest}
    >
      <LoadingOverlay active={loading} label={loadingLabel}>
        <fieldset className="arn-fieldset" disabled={loading}>
          {children}
        </fieldset>
      </LoadingOverlay>
    </form>
  )
}
