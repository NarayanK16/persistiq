// @ts-nocheck
import axios from 'axios'
import { useAuthStore } from '../store'
import toast from 'react-hot-toast'

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30_000,
})

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().user?.access_token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) { useAuthStore.getState().logout(); window.location.href = '/login' }
    if (err.response?.status === 403) toast.error(err.response.data?.detail || 'Access denied.')
    return Promise.reject(err)
  }
)

export const predictApi = {
  single: (data) => api.post('/predict', data).then(r => r.data),
  batch: (students) => api.post('/predict/batch', { students }).then(r => r.data),
  train: () => api.post('/predict/train').then(r => r.data),
}

export const analyticsApi = {
  get: () => api.get('/analytics').then(r => r.data),
  getStudents: () => api.get('/analytics/students').then(r => r.data),
  updateStudent: (id, data) => api.patch(`/analytics/students/${id}`, data).then(r => r.data),
}

export const alertsApi = {
  get: () => api.get('/alerts').then(r => r.data),
  scan: () => api.post('/alerts/scan').then(r => r.data),
  markRead: (id) => api.patch(`/alerts/${id}/read`).then(r => r.data),
  markAllRead: () => api.post('/alerts/mark-all-read').then(r => r.data),
  getThresholds: () => api.get('/alerts/thresholds').then(r => r.data),
  setThresholds: (data) => api.post('/alerts/thresholds', data).then(r => r.data),
}

export const aiApi = {
  recommend: (data) => api.post('/ai/recommend', data).then(r => r.data),
  analyze: (data) => api.post('/ai/analyze', data).then(r => r.data),
}

export const interventionsApi = {
  list: () => api.get('/interventions').then(r => r.data),
  create: (data) => api.post('/interventions', data).then(r => r.data),
  update: (id, data) => api.patch(`/interventions/${id}`, data).then(r => r.data),
  delete: (id) => api.delete(`/interventions/${id}`).then(r => r.data),
  forStudent: (studentId) => api.get(`/interventions/student/${studentId}`).then(r => r.data),
}

export const auditApi = {
  getLogs: (params?) => api.get('/audit', { params }).then(r => r.data),
}

export const advancedApi = {
  cohorts: () => api.get('/advanced/cohorts').then(r => r.data),
  whatIf: (data) => api.post('/advanced/whatif', data).then(r => r.data),
  forecast: (data) => api.post('/advanced/forecast', data).then(r => r.data),
  studentForecast: (studentId) => api.get(`/advanced/forecast/student/${studentId}`).then(r => r.data),
  validate: (data) => api.post('/advanced/validate', data).then(r => r.data),
  explain: (data) => api.post('/advanced/explain', data).then(r => r.data),
  segments: () => api.get('/advanced/segments').then(r => r.data),
}

export const adminApi = {
  getUsers: () => api.get('/admin/users').then(r => r.data),
  approveUser: (id, is_approved) => api.patch(`/admin/approve/${id}`, { is_approved }).then(r => r.data),
  changeRole: (id, role) => api.patch(`/admin/role/${id}`, null, { params: { role } }).then(r => r.data),
  deleteUser: (id) => api.delete(`/admin/users/${id}`).then(r => r.data),
}

export const studentsApi = {
  getMe: () => api.get('/students/me').then(r => r.data),
  update: (id, updates) => api.patch(`/students/${id}`, updates).then(r => r.data),
}

export const authApi = {
  forgotPassword: (email: string) =>
    api.post('/auth/forgot-password', { email }).then(r => r.data),
  resetPassword: (access_token: string, new_password: string) =>
    api.post('/auth/reset-password', { access_token, new_password }).then(r => r.data),
}

export const healthApi = { check: () => api.get('/health').then(r => r.data) }
