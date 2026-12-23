import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import { useLanguage } from '../../context/useLanguage'
import { formatRentPerM2 } from '../../utils/formatters'
import { computeRentComparison } from './rentNotice'

export function RentChangeNotice({ czynsz, metraz, spoldzielnia }) {
  const { t } = useLanguage()
  const info = computeRentComparison(czynsz, metraz, spoldzielnia)

  if (info.state === 'no_coop') {
    return (
      <div className="arn-rent-notice is-neutral" role="status">
        <Info size={16} aria-hidden="true" />
        <div className="arn-rent-notice-body">
          <strong>{t('listingForm.rentNotice.noCoopTitle')}</strong>
          <span>
            {info.wyliczonaM2 !== null
              ? `${t('listingForm.rentNotice.computedLabel')} ${formatRentPerM2(info.wyliczonaM2)}. ${t('listingForm.rentNotice.noCoopWithRent')}`
              : t('listingForm.rentNotice.noCoopHint')}
          </span>
        </div>
      </div>
    )
  }

  if (info.state === 'awaiting_rent') {
    return (
      <div className="arn-rent-notice is-neutral" role="status">
        <Info size={16} aria-hidden="true" />
        <div className="arn-rent-notice-body">
          <strong>
            {info.spoldzielniaLabel}: {formatRentPerM2(info.aktualnaM2)}
          </strong>
          <span>{t('listingForm.rentNotice.awaitingRent')}</span>
        </div>
      </div>
    )
  }

  const maxRate = Math.max(info.aktualnaM2, info.wyliczonaM2, 1)
  const basePct = Math.round((info.aktualnaM2 / maxRate) * 100)
  const nextPct = Math.round((info.wyliczonaM2 / maxRate) * 100)
  const sign = info.roznicaM2 > 0 ? '+' : ''
  const isChanged = info.state === 'changed'

  return (
    <div
      className={`arn-rent-notice ${isChanged ? 'is-changed' : 'is-match'}`}
      role={isChanged ? 'alert' : 'status'}
    >
      {isChanged ? (
        <AlertTriangle size={17} aria-hidden="true" />
      ) : (
        <CheckCircle2 size={17} aria-hidden="true" />
      )}
      <div className="arn-rent-notice-body">
        <div className="arn-rent-notice-head">
          <strong>
            {isChanged
              ? t('listingForm.rentNotice.changedTitle')
              : t('listingForm.rentNotice.matchTitle')}
          </strong>
          <span className="mono arn-rent-delta">
            {sign}
            {formatRentPerM2(info.roznicaM2)}
            {info.pct !== null ? ` (${sign}${info.pct}%)` : ''}
          </span>
        </div>

        <div className="arn-rent-compare-bars">
          <div className="arn-rent-bar-row">
            <span className="arn-rent-bar-label">
              {t('listingForm.rentNotice.baseRateLabel')} ({info.spoldzielniaLabel})
            </span>
            <div className="arn-rent-bar-track" aria-hidden="true">
              <div className="arn-rent-bar-fill is-base" style={{ width: `${basePct}%` }} />
            </div>
            <span className="mono arn-rent-bar-val">{formatRentPerM2(info.aktualnaM2)}</span>
          </div>
          <div className="arn-rent-bar-row">
            <span className="arn-rent-bar-label">{t('listingForm.rentNotice.yourRateLabel')}</span>
            <div className="arn-rent-bar-track" aria-hidden="true">
              <div
                className={`arn-rent-bar-fill ${isChanged ? 'is-changed' : 'is-match'}`}
                style={{ width: `${nextPct}%` }}
              />
            </div>
            <span className="mono arn-rent-bar-val">{formatRentPerM2(info.wyliczonaM2)}</span>
          </div>
        </div>

        <p className="arn-rent-notice-desc">
          {isChanged
            ? t('listingForm.rentNotice.changedDesc')
            : t('listingForm.rentNotice.matchDesc')}
        </p>
      </div>
    </div>
  )
}
