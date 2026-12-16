import axios from 'axios'

export const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:8000/api'
export const TOKEN_STORAGE_KEY = 'arn_token'
export const UNAUTHORIZED_EVENT = 'arn:unauthorized'

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    Accept: 'application/json',
  },
  timeout: 15000,
})

apiClient.interceptors.request.use((config) => {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY)
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  } catch {
    //Ignorujemy brak dostepu do localStorage
  }
  return config
})

export function normalizeApiError(error) {
  const status = error?.response?.status ?? 0
  const data = error?.response?.data

  let message = 'Wystąpił błąd połączenia z serwerem.'
  if (typeof data?.message === 'string' && data.message.trim() !== '') {
    message = data.message
  } else if (typeof data?.error === 'string' && data.error.trim() !== '') {
    message = data.error
  } else if (status === 400) {
    message = 'Nieprawidłowe dane wejściowe żądania.'
  } else if (status === 401) {
    message = 'Sesja wygasła lub wymagane jest zalogowanie.'
  } else if (status === 403) {
    message = 'Brak uprawnień do wykonania tej operacji.'
  } else if (status === 404) {
    message = 'Nie znaleziono żądanego zasobu.'
  } else if (status === 405) {
    message = 'Niedozwolona metoda żądania HTTP.'
  } else if (status === 413) {
    message = 'Przesłany plik lub treść żądania przekracza dopuszczalny rozmiar.'
  } else if (status === 422) {
    message = 'Sprawdź poprawność pól formularza.'
  } else if (status === 429) {
    message = 'Zbyt wiele prób w krótkim czasie. Odczekaj chwilę i spróbuj ponownie.'
  } else if (status === 502) {
    message = 'Błąd bramy podczas komunikacji z usługą zewnętrzną.'
  } else if (status === 503) {
    message = 'Usługa API lub mikroserwis AI jest chwilowo niedostępny.'
  } else if (status === 504) {
    message = 'Przekroczono czas oczekiwania na odpowiedź serwera.'
  } else if (status >= 500) {
    message = 'Błąd po stronie serwera API.'
  }

  return {
    status,
    message,
    errors: data?.errors && typeof data.errors === 'object' ? data.errors : {},
    raw: error,
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const normalized = normalizeApiError(error)
    if (normalized.status === 401) {
      try {
        localStorage.removeItem(TOKEN_STORAGE_KEY)
      } catch {
        //Ignorujemy
      }
      window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT))
    }
    return Promise.reject(normalized)
  },
)
