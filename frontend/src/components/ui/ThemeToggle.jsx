import { Moon, Sun } from 'lucide-react'
import { useLanguage } from '../../context/useLanguage'
import { useTheme } from '../../context/useTheme'
import { Button } from './Button'

export function ThemeToggle() {
  const { isDark, toggleTheme } = useTheme()
  const { t } = useLanguage()

  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={toggleTheme}
      aria-label={isDark ? t('theme.toLight') : t('theme.toDark')}
      title={isDark ? t('theme.titleLight') : t('theme.titleDark')}
    >
      {isDark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
      <span>{isDark ? t('theme.light') : t('theme.dark')}</span>
    </Button>
  )
}
