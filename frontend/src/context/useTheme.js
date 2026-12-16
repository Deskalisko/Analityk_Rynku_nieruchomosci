import { createContext, useContext } from 'react'

export const THEME_STORAGE_KEY = 'arn_theme'
export const ThemeContext = createContext(null)

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    throw new Error('useTheme musi być użyty wewnątrz ThemeProvider.')
  }
  return ctx
}
