export function Card({ title, subtitle, action, children, className = '' }) {
  return (
    <section className={`arn-card ${className}`.trim()}>
      {(title || subtitle || action) && (
        <header className="arn-card-header">
          <div>
            {title && <h2 className="arn-card-title">{title}</h2>}
            {subtitle && <p className="arn-card-subtitle">{subtitle}</p>}
          </div>
          {action ? <div>{action}</div> : null}
        </header>
      )}
      {children}
    </section>
  )
}
