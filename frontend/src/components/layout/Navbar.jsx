import { ChevronDown, Heart, Home, LogOut, Menu, Shield, User, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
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
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const userMenuRef = useRef(null)
  const location = useLocation()
  const [lastPath, setLastPath] = useState(location.pathname)
  const { isAuthenticated, isAdmin, user, logout } = useAuth()
  const { t } = useLanguage()

  if (location.pathname !== lastPath) {
    setLastPath(location.pathname)
    setUserMenuOpen(false)
    setMobileOpen(false)
  }

  const closeMobile = () => setMobileOpen(false)
  const closeUserMenu = () => setUserMenuOpen(false)
  const firstName = user?.name?.split(' ')[0] || t('nav.accountFallback')

  useEffect(() => {
    if (!userMenuOpen) {
      return undefined
    }

    function handleClickOutside(event) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false)
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setUserMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [userMenuOpen])

  const publicLinks = [
    { to: '/oferty', label: t('nav.offers') },
    { to: '/mapa', label: t('nav.map') },
    { to: '/wycena', label: t('nav.valuation') },
  ]

  const accountLinks = [
    { to: '/profil', label: t('nav.profile'), icon: User },
    { to: '/moje-ogloszenia', label: t('nav.myListings'), icon: Home },
    { to: '/ulubione', label: t('nav.favorites'), icon: Heart },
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

          {isAdmin ? (
            <>
              <span className="arn-nav-divider" aria-hidden="true" />
              <NavLink to="/admin/zgloszenia-czynszu" className={linkClass}>
                {t('nav.adminPanel')}
              </NavLink>
            </>
          ) : null}
        </nav>

        <div className="arn-nav-actions">
          <LanguageToggle />
          <ThemeToggle />
          <div className="arn-nav-desktop arn-nav-auth-group">
            {isAuthenticated ? (
              <div className="arn-user-menu" ref={userMenuRef}>
                <button
                  type="button"
                  className={`arn-nav-user-pill ${userMenuOpen ? 'is-active' : ''}`.trim()}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                >
                  <User size={14} aria-hidden="true" />
                  <span>{firstName}</span>
                  <ChevronDown
                    size={14}
                    aria-hidden="true"
                    className={`arn-user-chevron ${userMenuOpen ? 'is-open' : ''}`.trim()}
                  />
                </button>

                {userMenuOpen ? (
                  <div className="arn-user-dropdown" role="menu">
                    <div className="arn-user-dropdown-head">
                      <strong>{user?.name || firstName}</strong>
                      {user?.email ? (
                        <span className="mono">{user.email}</span>
                      ) : null}
                    </div>
                    <div className="arn-user-dropdown-sep" aria-hidden="true" />
                    {accountLinks.map((item) => {
                      const Icon = item.icon
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          role="menuitem"
                          className="arn-user-dropdown-item"
                          onClick={closeUserMenu}
                        >
                          <Icon size={15} aria-hidden="true" />
                          <span>{item.label}</span>
                        </Link>
                      )
                    })}
                    {isAdmin ? (
                      <Link
                        to="/admin/zgloszenia-czynszu"
                        role="menuitem"
                        className="arn-user-dropdown-item"
                        onClick={closeUserMenu}
                      >
                        <Shield size={15} aria-hidden="true" />
                        <span>{t('nav.adminPanel')}</span>
                      </Link>
                    ) : null}
                    <div className="arn-user-dropdown-sep" aria-hidden="true" />
                    <button
                      type="button"
                      role="menuitem"
                      className="arn-user-dropdown-item is-danger"
                      onClick={() => {
                        closeUserMenu()
                        logout()
                      }}
                    >
                      <LogOut size={15} aria-hidden="true" />
                      <span>{t('nav.logout')}</span>
                    </button>
                  </div>
                ) : null}
              </div>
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
          <div className="arn-mobile-section">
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
          </div>

          <div className="arn-mobile-divider" aria-hidden="true" />

          {isAuthenticated ? (
            <div className="arn-mobile-section">
              {accountLinks.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={linkClass}
                    onClick={closeMobile}
                  >
                    <Icon size={15} aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                )
              })}
              {isAdmin && (
                <NavLink
                  to="/admin/zgloszenia-czynszu"
                  className={linkClass}
                  onClick={closeMobile}
                >
                  <Shield size={15} aria-hidden="true" />
                  <span>{t('nav.adminPanel')}</span>
                </NavLink>
              )}
              <div className="arn-mobile-divider" aria-hidden="true" />
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  closeMobile()
                  logout()
                }}
              >
                <LogOut size={15} aria-hidden="true" />
                {t('nav.logout')} ({user?.name || t('nav.accountFallback')})
              </Button>
            </div>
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
