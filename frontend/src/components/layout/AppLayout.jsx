import { motion, useReducedMotion } from 'framer-motion'
import { ExternalLink, MapPin } from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import { useLanguage } from '../../context/useLanguage'
import { Navbar } from './Navbar'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'
const DOCS_URL = API_BASE.replace(/\/$/, '') + '/documentation'
const CURRENT_YEAR = new Date().getFullYear()

export function AppLayout() {
  const location = useLocation()
  const reduceMotion = useReducedMotion()
  const { isAuthenticated, isAdmin } = useAuth()
  const { t } = useLanguage()

  return (
    <div className="arn-shell">
      <Navbar />
      <motion.main
        key={location.pathname}
        className="arn-main"
        initial={reduceMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.16, ease: 'easeOut' }}
      >
        <Outlet />
      </motion.main>
      <footer className="arn-footer">
        <div className="arn-footer-grid">
          <div className="arn-footer-brand">
            <Link to="/" className="arn-footer-wordmark">
              <strong>{t('nav.brandTitle')}</strong>
              <span className="mono">{t('nav.brandSub')}</span>
            </Link>
            <p className="arn-footer-desc">{t('nav.footerDesc')}</p>
            <span className="arn-footer-location mono">
              <MapPin size={13} aria-hidden="true" />
              50.0413° N, 21.9990° E · Rzeszów
            </span>
          </div>

          <nav className="arn-footer-col" aria-label={t('nav.footerExplore')}>
            <h2 className="arn-footer-heading">{t('nav.footerExplore')}</h2>
            <ul className="arn-footer-links">
              <li>
                <Link to="/">{t('nav.footerHome')}</Link>
              </li>
              <li>
                <Link to="/oferty">{t('nav.offers')}</Link>
              </li>
              <li>
                <Link to="/mapa">{t('nav.map')}</Link>
              </li>
              <li>
                <Link to="/wycena">{t('nav.valuation')}</Link>
              </li>
            </ul>
          </nav>

          <nav className="arn-footer-col" aria-label={t('nav.footerAccount')}>
            <h2 className="arn-footer-heading">{t('nav.footerAccount')}</h2>
            <ul className="arn-footer-links">
              {isAuthenticated ? (
                <>
                  <li>
                    <Link to="/moje-ogloszenia">{t('nav.myListings')}</Link>
                  </li>
                  <li>
                    <Link to="/ulubione">{t('nav.favorites')}</Link>
                  </li>
                  <li>
                    <Link to="/profil">{t('nav.profile')}</Link>
                  </li>
                  {isAdmin ? (
                    <li>
                      <Link to="/admin/analiza-ai">{t('nav.adminPanel')}</Link>
                    </li>
                  ) : null}
                </>
              ) : (
                <>
                  <li>
                    <Link to="/logowanie">{t('nav.login')}</Link>
                  </li>
                  <li>
                    <Link to="/rejestracja">{t('nav.footerRegister')}</Link>
                  </li>
                </>
              )}
              <li>
                <a
                  href={DOCS_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="arn-footer-ext"
                >
                  {t('nav.footerApiDocs')}
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              </li>
            </ul>
          </nav>
        </div>

        <div className="arn-footer-bottom">
          <div className="arn-footer-bottom-inner">
            <span>
              © {CURRENT_YEAR} {t('nav.footerTitle')}
            </span>
            <span className="mono">{t('nav.footerTech')}</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
