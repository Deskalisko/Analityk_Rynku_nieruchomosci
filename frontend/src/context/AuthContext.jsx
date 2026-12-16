import { useCallback, useEffect, useMemo, useState } from 'react'
import { TOKEN_STORAGE_KEY, UNAUTHORIZED_EVENT } from '../api/client'
import { fetchCurrentUser, logoutUser } from '../api/endpoints'
import { AuthContext } from './useAuth'

function readStoredToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(readStoredToken)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(readStoredToken()))

  const clearSession = useCallback(() => {
    try {
      localStorage.removeItem(TOKEN_STORAGE_KEY)
    } catch {
      //Ignorujemy
    }
    setToken(null)
    setUser(null)
    setLoading(false)
  }, [])

  const setSession = useCallback((nextUser, nextToken) => {
    try {
      if (nextToken) {
        localStorage.setItem(TOKEN_STORAGE_KEY, nextToken)
      }
    } catch {
      //Ignorujemy
    }
    setToken(nextToken || null)
    setUser(nextUser || null)
    setLoading(false)
  }, [])

  const logout = useCallback(async () => {
    try {
      if (token) {
        await logoutUser()
      }
    } catch {
      //Czyscimy lokalna sesje nawet jesli token juz wygasl
    } finally {
      clearSession()
    }
  }, [token, clearSession])

  useEffect(() => {
    if (!token) {
      return undefined
    }

    let active = true
    fetchCurrentUser()
      .then((userData) => {
        if (active) {
          setUser(userData)
          setLoading(false)
        }
      })
      .catch(() => {
        if (active) {
          clearSession()
        }
      })

    return () => {
      active = false
    }
  }, [token, clearSession])

  useEffect(() => {
    const onUnauthorized = () => {
      clearSession()
    }
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
  }, [clearSession])

  const effectiveUser = token ? user : null
  const effectiveLoading = token ? loading : false

  const value = useMemo(
    () => ({
      user: effectiveUser,
      token,
      loading: effectiveLoading,
      isAuthenticated: Boolean(token && effectiveUser),
      isAdmin: effectiveUser?.rola === 'admin',
      setSession,
      clearSession,
      logout,
    }),
    [effectiveUser, token, effectiveLoading, setSession, clearSession, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
