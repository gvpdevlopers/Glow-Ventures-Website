import axios from 'axios'

// Ranking's API lives in the hub at /api/m/ranking and uses the hub login
// cookie. A lost session sends the person back to the hub login.
export const RANKING_BASE = '/m/ranking'

export const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || '/api'}/m/ranking`,
  withCredentials: true,
})

api.interceptors.response.use(response => response, error => {
  if (error.response?.status === 401) window.dispatchEvent(new Event('content-dashboard:unauthorized'))
  // Hub checks answer { message }; Ranking's own routes answer { error }. Pages read `error`.
  const data = error.response?.data
  if (data && !data.error && data.message) data.error = data.message
  return Promise.reject(error)
})
