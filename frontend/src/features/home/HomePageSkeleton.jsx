import { Card } from '../../components/ui/Card'
import { Skeleton } from '../../components/ui/Skeleton'
import { ListingCardSkeleton } from '../listings/ListingCardSkeleton'

const STAT_TILES = [0, 1, 2, 3]
const TABLE_ROWS = [0, 1, 2, 3, 4]
const LISTING_SKELETONS = [0, 1, 2]

export function HomePageSkeleton({ label }) {
  return (
    <div
      className="arn-home-stack"
      role="status"
      aria-busy="true"
      aria-label={label}
    >
      <section className="arn-stats-grid">
        {STAT_TILES.map((idx) => (
          <div key={idx} className="arn-stat-tile">
            <Skeleton width="55%" height="12px" />
            <Skeleton width="45%" height="28px" />
            <Skeleton width="72%" height="12px" />
          </div>
        ))}
      </section>

      <section className="arn-bento-main">
        <Card
          title={<Skeleton width="180px" height="18px" />}
          subtitle={<Skeleton width="240px" height="13px" />}
          action={<Skeleton width="118px" height="36px" />}
        >
          <Skeleton className="arn-skeleton-map" width="100%" height="360px" />
        </Card>

        <Card
          title={<Skeleton width="165px" height="18px" />}
          subtitle={<Skeleton width="210px" height="13px" />}
        >
          <div className="arn-skeleton-table">
            <div className="arn-skeleton-row arn-skeleton-row--head">
              <Skeleton width="60%" height="12px" />
              <Skeleton width="75%" height="12px" style={{ justifySelf: 'end' }} />
              <Skeleton width="70%" height="12px" style={{ justifySelf: 'end' }} />
            </div>
            {TABLE_ROWS.map((row) => (
              <div key={row} className="arn-skeleton-row">
                <Skeleton width={row % 2 === 0 ? '78%' : '62%'} height="14px" />
                <Skeleton width="68%" height="14px" style={{ justifySelf: 'end' }} />
                <Skeleton width="42%" height="14px" style={{ justifySelf: 'end' }} />
              </div>
            ))}
          </div>
        </Card>
      </section>

      <Card
        title={<Skeleton width="170px" height="18px" />}
        subtitle={<Skeleton width="260px" height="13px" />}
        action={<Skeleton width="128px" height="36px" />}
      >
        <div className="arn-listings-grid">
          {LISTING_SKELETONS.map((idx) => (
            <ListingCardSkeleton key={idx} />
          ))}
        </div>
      </Card>
    </div>
  )
}
