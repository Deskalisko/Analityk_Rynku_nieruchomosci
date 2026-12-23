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

export async function createOgloszenie(payload, { isMultipart = false } = {}) {
  const config = isMultipart
    ? { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 30000 }
    : { timeout: 30000 }
  const { data } = await apiClient.post('/ogloszenia', payload, config)
  return data
}

export async function updateOgloszenie(id, payload, { isMultipart = false } = {}) {
  if (isMultipart) {
    const { data } = await apiClient.post(`/ogloszenia/${id}`, payload, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 30000,
    })
    return data
  }
  const { data } = await apiClient.put(`/ogloszenia/${id}`, payload, { timeout: 30000 })
  return data
}

export async function deleteOgloszenie(id) {
  await apiClient.delete(`/ogloszenia/${id}`)
}

export async function deleteOgloszenieObrazek(id) {
  const { data } = await apiClient.delete(`/ogloszenia/${id}/obrazek`)
  return data
}

export async function requestAiValuation(payload) {
  const { data } = await apiClient.post('/wycena', payload, { timeout: 30000 })
  return data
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

export async function registerUser(payload) {
  const { data } = await apiClient.post('/auth/register', payload)
  return data
}

export async function forgotPassword(payload) {
  const { data } = await apiClient.post('/auth/forgot-password', payload)
  return data
}

export async function resetPassword(payload) {
  const { data } = await apiClient.post('/auth/reset-password', payload)
  return data
}

export async function updateCurrentUser(payload) {
  const { data } = await apiClient.put('/user', payload)
  return data
}

export async function setupTotp() {
  const { data } = await apiClient.post('/auth/totp/setup')
  return data
}

export async function enableTotp(payload) {
  const { data } = await apiClient.post('/auth/totp/enable', payload)
  return data
}

export async function disableTotp(payload) {
  const { data } = await apiClient.post('/auth/totp/disable', payload)
  return data
}

export async function logoutUser() {
  const { data } = await apiClient.post('/auth/logout')
  return data
}

export async function fetchZgloszeniaCzynszu(params = {}, { signal } = {}) {
  const { data } = await apiClient.get('/zgloszenia-czynszu', { params, signal })
  return {
    items: data?.data ?? [],
    meta: data?.meta ?? null,
    links: data?.links ?? null,
  }
}

export async function approveZgloszenieCzynszu(id, payload = {}) {
  const { data } = await apiClient.post(`/zgloszenia-czynszu/${id}/zatwierdz`, payload)
  return data
}

export async function rejectZgloszenieCzynszu(id, payload = {}) {
  const { data } = await apiClient.post(`/zgloszenia-czynszu/${id}/odrzuc`, payload)
  return data
}

export async function fetchAdminAiStats({ signal } = {}) {
  const { data } = await apiClient.get('/admin/analiza/statystyki', { signal })
  return data
}

export async function recalculateAdminAi() {
  const { data } = await apiClient.post('/admin/analiza/przelicz', null, {
    timeout: 65000,
  })
  return data
}
