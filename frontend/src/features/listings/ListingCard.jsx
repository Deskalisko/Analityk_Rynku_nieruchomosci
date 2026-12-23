import { ArrowUpRight, Building2, Camera, MapPin } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../../context/useLanguage'
import { formatArea, formatCurrencyPln, formatPercent, formatPricePerM2 } from '../../utils/formatters'
import { ClusterBadge } from '../../components/ui/Badge'
import { computeAiDiff } from './listingFilters'

export function ListingCard({ listing, mediaAction = null }) {
  const { t } = useLanguage()
  const [failedImageUrl, setFailedImageUrl] = useState(null)

  const imageUrl = listing.obrazek_url || null
  const photoCount = Array.isArray(listing.galeria_urls)
    ? listing.galeria_urls.length
    : imageUrl
      ? 1
      : 0
  const showImage = Boolean(imageUrl) && failedImageUrl !== imageUrl
  const aiDiff = computeAiDiff(listing.cena, listing.sugerowana_cena_ai)

  return (
    <article className="arn-listing-card">
      <div className="arn-listing-media">
        <Link
          to={`/oferty/${listing.id}`}
          className="arn-listing-media-link"
          aria-label={listing.tytul}
        >
          {showImage ? (
            <img
              src={imageUrl}
              alt={listing.tytul}
              loading="lazy"
              onError={() => setFailedImageUrl(imageUrl)}
            />
          ) : (
            <div className="arn-listing-placeholder">
              <Building2 size={28} aria-hidden="true" />
              <span>{t('listings.noImage')}</span>
            </div>
          )}
        </Link>

        <div className="arn-listing-badge-pos">
          <ClusterBadge klastrId={listing.klastr_id} label={listing.nazwa_klastra} />
        </div>

        {mediaAction ? <div className="arn-listing-action-pos">{mediaAction}</div> : null}

        {photoCount > 1 ? (
          <span
            className="arn-listing-photo-count mono"
            aria-label={`${photoCount} ${t('listingDetail.gallery.photosUnit')}`}
          >
            <Camera size={12} aria-hidden="true" />
            {photoCount}
          </span>
        ) : null}
      </div>

      <div className="arn-listing-body">
        <div className="arn-listing-top">
          <h3 className="arn-listing-title">
            <Link to={`/oferty/${listing.id}`} className="arn-listing-title-link">
              {listing.tytul}
            </Link>
          </h3>

          <div className="arn-listing-meta">
            {listing.osiedle?.nazwa && (
              <span className="arn-listing-meta-item">
                <MapPin size={13} aria-hidden="true" />
                {listing.osiedle.nazwa}
                {listing.spoldzielnia?.skrot ? ` · ${listing.spoldzielnia.skrot}` : ''}
              </span>
            )}
          </div>

          <div className="arn-listing-specs mono">
            <span>{formatArea(listing.metraz)}</span>
            <span>·</span>
            <span>
              {listing.liczba_pokoi} {t('listings.roomsShort')}
            </span>
            {listing.pietro !== null && listing.pietro !== undefined && (
              <>
                <span>·</span>
                <span>
                  {t('listings.floorShort')} {listing.pietro}
                </span>
              </>
            )}
          </div>
        </div>

        <div>
          <div className="arn-listing-price">
            <strong className="arn-listing-price-main mono">
              {formatCurrencyPln(listing.cena)}
            </strong>
            <span className="arn-listing-price-m2 mono">
              {formatPricePerM2(listing.cena_m2)}
            </span>
          </div>

          <div className="arn-listing-footer-row">
            {aiDiff ? (
              <span className={`arn-listing-ai-row mono is-${aiDiff.status}`}>
                {t('listings.aiLabel')}: {formatCurrencyPln(listing.sugerowana_cena_ai)} (
                {aiDiff.diffPct > 0 ? '+' : ''}
                {formatPercent(aiDiff.diffPct, 1)})
              </span>
            ) : (
              <span className="arn-listing-ai-row">{t('listings.noAiEstimate')}</span>
            )}

            <Link to={`/oferty/${listing.id}`} className="arn-listing-details-link">
              {t('listings.detailsBtn')}
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  )
}
