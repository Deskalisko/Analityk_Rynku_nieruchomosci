import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLanguage } from '../../context/useLanguage'

export function ListingGallery({ images = [], title = '' }) {
  const { t } = useLanguage()
  const [activeIndex, setActiveIndex] = useState(0)
  const [failedUrls, setFailedUrls] = useState(() => new Set())
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const touchStartX = useRef(null)
  const closeBtnRef = useRef(null)

  const uniqueImages = useMemo(() => {
    const out = []
    const seen = new Set()
    for (const raw of images) {
      if (typeof raw !== 'string') continue
      const trimmed = raw.trim()
      if (!trimmed || seen.has(trimmed)) continue
      seen.add(trimmed)
      out.push(trimmed)
    }
    return out
  }, [images])

  const validImages = useMemo(
    () => uniqueImages.filter((url) => !failedUrls.has(url)),
    [uniqueImages, failedUrls]
  )

  const total = validImages.length
  const safeIndex = total > 0 ? Math.min(activeIndex, total - 1) : 0
  const currentUrl = total > 0 ? validImages[safeIndex] : null

  const markFailed = useCallback((url) => {
    setFailedUrls((prev) => {
      if (prev.has(url)) return prev
      const next = new Set(prev)
      next.add(url)
      return next
    })
  }, [])

  const goPrev = useCallback(() => {
    if (total <= 1) return
    setActiveIndex((prev) => (prev - 1 + total) % total)
  }, [total])

  const goNext = useCallback(() => {
    if (total <= 1) return
    setActiveIndex((prev) => (prev + 1) % total)
  }, [total])

  const handleTouchStart = useCallback((e) => {
    touchStartX.current = e.touches?.[0]?.clientX ?? null
  }, [])

  const handleTouchEnd = useCallback(
    (e) => {
      if (touchStartX.current === null || total <= 1) return
      const endX = e.changedTouches?.[0]?.clientX
      if (typeof endX !== 'number') {
        touchStartX.current = null
        return
      }
      const delta = endX - touchStartX.current
      touchStartX.current = null
      if (Math.abs(delta) < 42) return
      if (delta > 0) {
        goPrev()
      } else {
        goNext()
      }
    },
    [goPrev, goNext, total]
  )

  useEffect(() => {
    if (!lightboxOpen) return undefined

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeBtnRef.current?.focus()

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setLightboxOpen(false)
      } else if (e.key === 'ArrowLeft') {
        goPrev()
      } else if (e.key === 'ArrowRight') {
        goNext()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [lightboxOpen, goPrev, goNext])

  if (total === 0) {
    return (
      <div className="arn-detail-media">
        <div className="arn-listing-placeholder arn-detail-placeholder">
          <Building2 size={40} aria-hidden="true" />
          <span>{t('listings.noImage')}</span>
        </div>
      </div>
    )
  }

  return (
    <div className="arn-gallery">
      <div
        className="arn-gallery-stage"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <button
          type="button"
          className="arn-gallery-main-btn"
          onClick={() => setLightboxOpen(true)}
          aria-label={t('listingDetail.gallery.openFullscreen')}
        >
          <img
            src={currentUrl}
            alt={`${title} — ${t('listingDetail.gallery.photoLabel')} ${safeIndex + 1} / ${total}`}
            className="arn-gallery-main-img"
            onError={() => markFailed(currentUrl)}
          />
        </button>

        {total > 1 ? (
          <>
            <button
              type="button"
              className="arn-gallery-nav arn-gallery-nav--prev"
              onClick={goPrev}
              aria-label={t('listingDetail.gallery.prev')}
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="arn-gallery-nav arn-gallery-nav--next"
              onClick={goNext}
              aria-label={t('listingDetail.gallery.next')}
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </>
        ) : null}

        <div className="arn-gallery-hud">
          <span className="arn-gallery-counter mono" aria-live="polite">
            {safeIndex + 1} / {total}
          </span>
          <button
            type="button"
            className="arn-gallery-expand-btn"
            onClick={() => setLightboxOpen(true)}
            aria-label={t('listingDetail.gallery.openFullscreen')}
          >
            <Maximize2 size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {total > 1 ? (
        <div
          className="arn-gallery-thumbs"
          role="tablist"
          aria-label={t('listingDetail.gallery.thumbnailsAria')}
        >
          {validImages.map((url, idx) => {
            const isActive = idx === safeIndex
            return (
              <button
                key={url}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`${t('listingDetail.gallery.photoLabel')} ${idx + 1}`}
                className={`arn-gallery-thumb ${isActive ? 'is-active' : ''}`.trim()}
                onClick={() => setActiveIndex(idx)}
              >
                <img
                  src={url}
                  alt=""
                  loading="lazy"
                  onError={() => markFailed(url)}
                />
              </button>
            )
          })}
        </div>
      ) : null}

      {lightboxOpen ? (
        <div
          className="arn-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={t('listingDetail.gallery.lightboxAria')}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setLightboxOpen(false)
            }
          }}
        >
          <div className="arn-lightbox-topbar">
            <span className="arn-lightbox-counter mono" aria-live="polite">
              {safeIndex + 1} / {total}
            </span>
            <button
              ref={closeBtnRef}
              type="button"
              className="arn-lightbox-close"
              onClick={() => setLightboxOpen(false)}
              aria-label={t('listingDetail.gallery.close')}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>

          <div
            className="arn-lightbox-body"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setLightboxOpen(false)
              }
            }}
          >
            {total > 1 ? (
              <button
                type="button"
                className="arn-lightbox-nav arn-lightbox-nav--prev"
                onClick={goPrev}
                aria-label={t('listingDetail.gallery.prev')}
              >
                <ChevronLeft size={24} aria-hidden="true" />
              </button>
            ) : null}

            <img
              src={currentUrl}
              alt={`${title} — ${t('listingDetail.gallery.photoLabel')} ${safeIndex + 1} / ${total}`}
              className="arn-lightbox-img"
              onError={() => markFailed(currentUrl)}
            />

            {total > 1 ? (
              <button
                type="button"
                className="arn-lightbox-nav arn-lightbox-nav--next"
                onClick={goNext}
                aria-label={t('listingDetail.gallery.next')}
              >
                <ChevronRight size={24} aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {total > 1 ? (
            <div className="arn-lightbox-thumbs">
              {validImages.map((url, idx) => (
                <button
                  key={`lb-${url}`}
                  type="button"
                  aria-label={`${t('listingDetail.gallery.photoLabel')} ${idx + 1}`}
                  className={`arn-lightbox-thumb ${idx === safeIndex ? 'is-active' : ''}`.trim()}
                  onClick={() => setActiveIndex(idx)}
                >
                  <img src={url} alt="" />
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
