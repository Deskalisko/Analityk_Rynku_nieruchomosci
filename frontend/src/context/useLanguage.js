import { createContext, useContext } from 'react'

export const LANGUAGE_STORAGE_KEY = 'arn_lang'
export const LanguageContext = createContext(null)

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) {
    throw new Error('useLanguage musi być użyty wewnątrz LanguageProvider.')
  }
  return ctx
}
