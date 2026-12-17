import { Skeleton } from '../../components/ui/Skeleton'

export function ListingCardSkeleton() {
  return (
    <div className="arn-listing-card" aria-hidden="true">
      <div className="arn-listing-media">
        <Skeleton width="100%" height="100%" style={{ borderRadius: 0 }} />
      </div>
      <div className="arn-listing-body">
        <div className="arn-listing-top" style={{ display: 'grid', gap: '0.5rem' }}>
          <Skeleton width="86%" height="18px" />
          <Skeleton width="58%" height="13px" />
          <Skeleton width="46%" height="13px" />
        </div>
        <div style={{ display: 'grid', gap: '0.45rem', paddingTop: '0.45rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
            <Skeleton width="42%" height="20px" />
            <Skeleton width="28%" height="16px" />
          </div>
          <Skeleton width="64%" height="12px" />
        </div>
      </div>
    </div>
  )
}
