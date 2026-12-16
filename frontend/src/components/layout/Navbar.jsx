import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import { useLanguage } from '../../context/useLanguage'
import { Button } from '../ui/Button'
import { LanguageToggle } from '../ui/LanguageToggle'
import { ThemeToggle } from '../ui/ThemeToggle'

function LogoMark() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="1.5"
        y="1.5"
        width="25"
        height="25"
        rx="5"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M9 2v24M19 2v24M2 10h24M2 18h24"
        stroke="currentColor"
        strokeOpacity="0.28"
        strokeWidth="1.1"
      />
      <rect
        x="9"
        y="10"
        width="10"
        height="8"
        fill="var(--accent-primary)"
        fillOpacity="0.88"
      />
    </svg>
  )
}

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { isAuthenticated, isAdmin, user, logout } = useAuth()
  const { t } = useLanguage()

  const closeMobile = () => setMobileOpen(false)

  const publicLinks = [
    { to: '/oferty', label: t('nav.offers') },
    { to: '/mapa', label: t('nav.map') },
    { to: '/wycena', label: t('nav.valuation') },
  ]

  const userLinks = [
    { to: '/moje-ogloszenia', label: t('nav.myListings') },
    { to: '/ulubione', label: t('nav.favorites') },
    { to: '/profil', label: t('nav.profile') },
  ]

  const linkClass = ({ isActive }) =>
    `arn-nav-link ${isActive ? 'is-active' : ''}`.trim()

  return (
    <header className="arn-header">
      <div className="arn-nav-inner">
        <NavLink to="/" className="arn-brand" onClick={closeMobile}>
          <LogoMark />
          <span className="arn-brand-title">
            <strong>{t('nav.brandTitle')}</strong>
            <span>{t('nav.brandSub')}</span>
          </span>
        </NavLink>

        <nav className="arn-nav-desktop" aria-label={t('nav.mainNavLabel')}>
          {publicLinks.map((item) => (
            <NavLink key={item.to} to={item.to} className={linkClass}>
              {item.label}
            </NavLink>
          ))}
          {isAuthenticated &&
            userLinks.map((item) => (
              <NavLink key={item.to} to={item.to} className={linkClass}>
                {item.label}
              </NavLink>
            ))}
          {isAdmin && (
            <NavLink to="/admin/zgloszenia-czynszu" className={linkClass}>
              {t('nav.adminPanel')}
            </NavLink>
          )}
        </nav>

        <div className="arn-nav-actions">
          <LanguageToggle />
          <ThemeToggle />
          <div className="arn-nav-desktop">
            {isAuthenticated ? (
              <Button variant="ghost" size="sm" onClick={logout}>
                {t('nav.logout')} ({user?.name?.split(' ')[0] || t('nav.accountFallback')})
              </Button>
            ) : (
              <Button variant="primary" size="sm" to="/logowanie">
                {t('nav.login')}
              </Button>
            )}
          </div>
          <button
            type="button"
            className="arn-mobile-toggle"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? t('nav.closeMenu') : t('nav.openMenu')}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="arn-mobile-drawer" aria-label={t('nav.mobileNavLabel')}>
          {publicLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={linkClass}
              onClick={closeMobile}
            >
              {item.label}
            </NavLink>
          ))}
          {isAuthenticated ? (
            <>
              {userLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={linkClass}
                  onClick={closeMobile}
                >
                  {item.label}
                </NavLink>
              ))}
              {isAdmin && (
                <NavLink
                  to="/admin/zgloszenia-czynszu"
                  className={linkClass}
                  onClick={closeMobile}
                >
                  {t('nav.adminPanel')}
                </NavLink>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  closeMobile()
                  logout()
                }}
              >
                {t('nav.logout')} ({user?.name || t('nav.accountFallback')})
              </Button>
            </>
          ) : (
            <Button variant="primary" size="sm" to="/logowanie" onClick={closeMobile}>
              {t('nav.login')}
            </Button>
          )}
        </nav>
      )}
    </header>
  )
}
