import { motion, useReducedMotion } from 'framer-motion'
import { Outlet, useLocation } from 'react-router-dom'
import { useLanguage } from '../../context/useLanguage'
import { Navbar } from './Navbar'

export function AppLayout() {
  const location = useLocation()
  const reduceMotion = useReducedMotion()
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
        <div className="arn-footer-inner">
          <span>{t('nav.footerTitle')}</span>
          <span className="mono">{t('nav.footerTech')}</span>
        </div>
      </footer>
    </div>
  )
}
