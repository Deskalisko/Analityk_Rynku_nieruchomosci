export function StatTile({ label, value, meta }) {
  return (
    <div className="arn-stat-tile">
      <span className="arn-stat-label">{label}</span>
      <span className="arn-stat-value">{value}</span>
      {meta ? <span className="arn-stat-meta">{meta}</span> : null}
    </div>
  )
}
