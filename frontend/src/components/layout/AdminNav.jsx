import { BarChart3, ReceiptText, ShieldCheck, Users } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useLanguage } from '../../context/useLanguage'

export function AdminNav() {
  const { t } = useLanguage()

  const adminTabs = [
    { to: '/admin/zgloszenia-czynszu', label: t('adminNav.rentReports'), icon: ReceiptText },
    { to: '/admin/analiza-ai', label: t('adminNav.aiAnalytics'), icon: BarChart3 },
    { to: '/admin/uzytkownicy', label: t('adminNav.users'), icon: Users },
    { to: '/admin/moderacja', label: t('adminNav.moderation'), icon: ShieldCheck },
  ]

  return (
    <nav className="arn-admin-nav" aria-label={t('adminNav.ariaLabel')}>
      {adminTabs.map((tab) => {
        const Icon = tab.icon
        return (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              `arn-admin-tab ${isActive ? 'is-active' : ''}`.trim()
            }
          >
            <Icon size={15} aria-hidden="true" />
            <span>{tab.label}</span>
          </NavLink>
        )
      })}
    </nav>
  )
}
