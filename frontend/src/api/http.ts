import axios, { type AxiosInstance, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { ElMessage } from 'element-plus'
import { trimOrderSearchParams } from '@/utils/query'
import { shiftBusinessDayParams } from '@/utils/settlement'
declare module 'axios' {
  interface AxiosRequestConfig {
    /** 为 true 时拦截器不弹全局错误提示（如公开接口 404） */
    skipErrorToast?: boolean
    /** 为 true 时不携带 JWT，避免公开页被 401 踢去登录 */
    skipAuth?: boolean
    /** 为 true 时保留接口原始日期字符串，供收银台倒计时解析 */
    skipDateFormat?: boolean
  }
}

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

const DEFAULT_API_BASE = import.meta.env.VITE_API_BASE_URL ?? ''
let apiBaseUrl = DEFAULT_API_BASE

const http: AxiosInstance = axios.create({
  baseURL: DEFAULT_API_BASE,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

/** 当前接口根地址。识别到专属网关后会改掉，导出也走这里。 */
export function getApiBaseUrl() {
  return apiBaseUrl
}

/** 登录前拿到 apiDomain 后，后续请求改走该域名。只接受 http(s)。 */
export function applyApiBaseUrl(next: string | null | undefined) {
  const trimmed = next?.trim().replace(/\/+$/, '') ?? ''
  if (!trimmed) return
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return
  apiBaseUrl = parsed.origin
  http.defaults.baseURL = apiBaseUrl
}

export const BACKGROUND_REQUEST_HEADER = 'X-Background-Request'

let backgroundDepth = 0

/**
 * 定时刷新、轮询等自动请求用它包起来，请求会带上 X-Background-Request: 1，不延长登录的空闲时间。
 * 标记是全局的：task 执行期间用户手动发出的请求也会带上，所以 task 只包自动刷新本身。
 */
export async function runInBackground<T>(task: () => Promise<T> | T): Promise<T> {
  backgroundDepth += 1
  try {
    return await task()
  } finally {
    backgroundDepth -= 1
  }
}

http.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (backgroundDepth > 0) config.headers.set(BACKGROUND_REQUEST_HEADER, '1')
  if (config.params) config.params = shiftBusinessDayParams(trimOrderSearchParams(config.params))
  // 域名识别必须是简单跨域 GET。带上 Content-Type 或旧登录令牌会触发预检，
  // iPad Safari 会沿用之前只允许 content-type 的预检缓存，把这次请求直接拦掉。
  if ((config.url ?? '').includes('/api/public/tenant-info')) {
    config.skipAuth = true
    config.headers.delete('Content-Type')
  }
  if (!config.skipAuth) {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  }
  return config
})

/** 防止同一批并发请求中多个 401 重复弹窗 + 重复跳转 */
let isHandling401 = false

http.interceptors.response.use(
  (response: AxiosResponse) => {
    if (response.config.responseType === 'blob' || response.data instanceof Blob) {
      return response.data as AxiosResponse
    }
    if (response.config.skipDateFormat) {
      return response.data as AxiosResponse
    }
    return formatDates(response.data) as AxiosResponse
  },
  (error) => {
    const status = error.response?.status
    const message = error.response?.data?.message || error.message || '请求失败'
    const skipToast = !!error.config?.skipErrorToast

    if (status === 401) {
      if (isHandling401) return Promise.reject(error)
      isHandling401 = true

      const loginPath = localStorage.getItem('userType') === 'agent_user' ? '/agent/login' : '/login'

      // 清除本地凭证
      localStorage.removeItem('token')
      localStorage.removeItem('tenantId')
      import('@/stores/auth')
        .then(({ useAuthStore }) => {
          try { useAuthStore().clearAuth() } catch { /* Pinia 未挂载时忽略 */ }
        })
        .catch(() => {})

      const msg = typeof message === 'string' && message ? message : '登录已过期，请重新登录'
      ElMessage.error(msg)

      const pathname = window.location.pathname
      // 已在登录页（含谷歌绑定流程）：只提示，不硬跳转，避免丢失绑定二维码状态
      if (pathname === '/login' || pathname === '/agent/login' || pathname.startsWith('/cashier/')) {
        isHandling401 = false
        return Promise.reject(error)
      }

      // 用 window.location 硬跳转，绕开 Vue Router 导航守卫竞态
      setTimeout(() => {
        isHandling401 = false
        const redirect = encodeURIComponent(pathname + window.location.search)
        window.location.replace(`${loginPath}?redirect=${redirect}`)
      }, 1500)
    } else if (skipToast) {
      return Promise.reject(error)
    } else if (status === 403) {
      ElMessage.error(typeof message === 'string' && message ? message : '无权限执行此操作')
      // 权限可能已被管理员修改，刷新 /api/auth/me 使 Pinia 内存同步最新权限，Vue 响应式自动隐藏失效的按钮/菜单
      import('@/stores/auth')
        .then(({ useAuthStore }) => {
          try { useAuthStore().fetchUserInfo() } catch { /* ignore */ }
        })
        .catch(() => {})
    } else if (status === 404) {
      ElMessage.error('请求的资源不存在')
    } else if (status === 400) {
      ElMessage.error(message)
    } else if (status === 503) {
      ElMessage.warning(typeof message === 'string' && message ? message : '系统正在维护中，请稍后再试')
    } else {
      ElMessage.error(message)
    }
    return Promise.reject(error)
  },
)

export default http
