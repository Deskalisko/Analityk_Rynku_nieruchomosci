import { NavLink } from 'react-router-dom'
import { useLanguage } from '../../context/useLanguage'

export function AdminNav() {
  const { t } = useLanguage()

  const adminTabs = [
    { to: '/admin/zgloszenia-czynszu', label: t('adminNav.rentReports') },
    { to: '/admin/analiza-ai', label: t('adminNav.aiAnalytics') },
    { to: '/admin/uzytkownicy', label: t('adminNav.users') },
    { to: '/admin/moderacja', label: t('adminNav.moderation') },
  ]

  return (
    <nav className="arn-admin-nav" aria-label={t('adminNav.ariaLabel')}>
      {adminTabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          className={({ isActive }) =>
            `arn-nav-link ${isActive ? 'is-active' : ''}`.trim()
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  )
}
