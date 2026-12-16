import { useCallback, useEffect, useMemo, useState } from 'react'
import { translations } from '../i18n/translations'
import { LANGUAGE_STORAGE_KEY, LanguageContext } from './useLanguage'

function getInitialLanguage() {
  try {
    const attr = document.documentElement.lang
    if (attr === 'pl' || attr === 'en') {
      return attr
    }
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY)
    if (saved === 'pl' || saved === 'en') {
      return saved
    }
  } catch {
    //Domyslny jezyk polski
  }
  return 'pl'
}

function resolvePath(obj, path) {
  return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj)
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(getInitialLanguage)

  useEffect(() => {
    document.documentElement.lang = lang
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, lang)
    } catch {
      //Ignorujemy
    }
  }, [lang])

  const setLang = useCallback((nextLang) => {
    setLangState(nextLang === 'en' ? 'en' : 'pl')
  }, [])

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'pl' ? 'en' : 'pl'))
  }, [])

  const t = useCallback(
    (path) => {
      const val = resolvePath(translations[lang], path)
      if (val !== undefined) {
        return val
      }
      return resolvePath(translations.pl, path) ?? path
    },
    [lang],
  )

  const value = useMemo(
    () => ({
      lang,
      isEnglish: lang === 'en',
      setLang,
      toggleLang,
      t,
    }),
    [lang, setLang, toggleLang, t],
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}
