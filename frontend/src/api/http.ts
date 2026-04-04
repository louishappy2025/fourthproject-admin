import axios, { type AxiosInstance, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { ElMessage } from 'element-plus'
import router from '@/router'

/** 递归将响应数据中 ISO 日期字符串（含 T 分隔符）格式化为 "YYYY-MM-DD HH:mm:ss" */
function formatDates(val: unknown): unknown {
  if (typeof val === 'string') {
    // 匹配 ISO 8601: 2024-01-15T14:32:00 / 2024-01-15T14:32:00.000Z / ...+08:00
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(val)) {
      return val.slice(0, 10) + ' ' + val.slice(11, 19)
    }
    return val
  }
  if (Array.isArray(val)) return val.map(formatDates)
  if (val !== null && typeof val === 'object') {
    return Object.fromEntries(Object.entries(val as Record<string, unknown>).map(([k, v]) => [k, formatDates(v)]))
  }
  return val
}

const http: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

http.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

http.interceptors.response.use(
  (response: AxiosResponse) => formatDates(response.data) as AxiosResponse,
  (error) => {
    const status = error.response?.status
    const message = error.response?.data?.message || error.message || '请求失败'

    if (status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('tenantId')
      import('@/stores/auth')
        .then(({ useAuthStore }) => {
          try {
            useAuthStore().clearAuth()
          } catch {
            /* Pinia 未挂载时仅依赖 localStorage */
          }
        })
        .catch(() => {})
      router.push('/login')
      const msg = typeof message === 'string' && message ? message : '登录已过期，请重新登录'
      ElMessage.error(msg)
    } else if (status === 403) {
      ElMessage.error('无权限执行此操作')
    } else if (status === 404) {
      ElMessage.error('请求的资源不存在')
    } else if (status === 400) {
      ElMessage.error(message)
    } else {
      ElMessage.error(message)
    }
    return Promise.reject(error)
  },
)

export default http
