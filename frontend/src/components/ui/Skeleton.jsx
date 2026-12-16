export function Skeleton({ width, height, radius, className = '', style }) {
  return (
    <span
      className={`arn-skeleton ${className}`.trim()}
      style={{
        width,
        height,
        borderRadius: radius,
        ...style,
      }}
      aria-hidden="true"
    />
  )
}
