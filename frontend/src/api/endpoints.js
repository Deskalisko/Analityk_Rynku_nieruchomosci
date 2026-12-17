import { apiClient } from './client'

export async function fetchOsiedla({ signal } = {}) {
  const { data } = await apiClient.get('/osiedla', { signal })
  return data?.data ?? []
}

export async function fetchOgloszenia(params = {}, { signal } = {}) {
  const { data } = await apiClient.get('/ogloszenia', { params, signal })
  return {
    items: data?.data ?? [],
    meta: data?.meta ?? null,
    links: data?.links ?? null,
  }
}

export async function fetchOgloszenieById(id, { signal } = {}) {
  const { data } = await apiClient.get(`/ogloszenia/${id}`, { signal })
  return data?.data ?? null
}

export async function fetchSpoldzielnie({ signal } = {}) {
  const { data } = await apiClient.get('/spoldzielnie', { signal })
  return data?.data ?? []
}

export async function fetchCurrentUser() {
  const { data } = await apiClient.get('/user')
  return data
}

export async function loginUser(payload) {
  const { data } = await apiClient.post('/auth/login', payload)
  return data
}

export async function logoutUser() {
  const { data } = await apiClient.post('/auth/logout')
  return data
}
