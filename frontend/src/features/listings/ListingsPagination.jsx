import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useLanguage } from '../../context/useLanguage'

function buildPageList(current, last) {
  if (last <= 7) {
    return Array.from({ length: last }, (_, idx) => idx + 1)
  }

  const pages = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(last - 1, current + 1)

  if (start > 2) {
    pages.push('ellipsis-left')
  }
  for (let p = start; p <= end; p += 1) {
    pages.push(p)
  }
  if (end < last - 1) {
    pages.push('ellipsis-right')
  }
  pages.push(last)

  return pages
}

export function ListingsPagination({ meta, onPageChange }) {
  const { t } = useLanguage()

  if (!meta || !meta.total || meta.total <= 0) {
    return null
  }

  const current = Number(meta.current_page) || 1
  const last = Number(meta.last_page) || 1
  const from = meta.from ?? 0
  const to = meta.to ?? 0
  const total = meta.total ?? 0
  const pages = buildPageList(current, last)

  return (
    <nav className="arn-pagination" aria-label={t('listings.paginationAria')}>
      <span className="arn-pagination-summary mono">
        {t('listings.showingRange')} {from}–{to} {t('listings.ofTotal')} {total}
      </span>

      {last > 1 && (
        <div className="arn-pagination-pages">
          <button
            type="button"
            className="arn-page-btn"
            disabled={current <= 1}
            onClick={() => onPageChange(current - 1)}
            aria-label={t('listings.prevPage')}
          >
            <ChevronLeft size={16} aria-hidden="true" />
            <span>{t('listings.prevPage')}</span>
          </button>

          {pages.map((item) => {
            if (typeof item === 'string') {
              return (
                <span key={item} className="arn-page-ellipsis mono" aria-hidden="true">
                  …
                </span>
              )
            }
            const isCurrent = item === current
            return (
              <button
                key={item}
                type="button"
                className={`arn-page-btn mono ${isCurrent ? 'is-active' : ''}`.trim()}
                aria-current={isCurrent ? 'page' : undefined}
                onClick={() => onPageChange(item)}
              >
                {item}
              </button>
            )
          })}

          <button
            type="button"
            className="arn-page-btn"
            disabled={current >= last}
            onClick={() => onPageChange(current + 1)}
            aria-label={t('listings.nextPage')}
          >
            <span>{t('listings.nextPage')}</span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </nav>
  )
}
