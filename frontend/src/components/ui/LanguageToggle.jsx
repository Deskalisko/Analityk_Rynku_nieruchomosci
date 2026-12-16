import { Languages } from 'lucide-react'
import { useLanguage } from '../../context/useLanguage'
import { Button } from './Button'

export function LanguageToggle() {
  const { lang, toggleLang, t } = useLanguage()

  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={toggleLang}
      aria-label={t('lang.switchLabel')}
      title={lang === 'pl' ? 'Polski / English' : 'English / Polski'}
    >
      <Languages size={15} aria-hidden="true" />
      <span className="mono">{lang.toUpperCase()}</span>
    </Button>
  )
}
