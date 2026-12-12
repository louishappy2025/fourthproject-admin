import axios, { type AxiosInstance, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'

declare module 'axios' {
  interface AxiosRequestConfig {
    skipErrorToast?: boolean
    skipAuth?: boolean
    skipDateFormat?: boolean
    cashierApiRetried?: boolean
  }
}

type CashierFailover = () => Promise<boolean>
let cashierFailover: CashierFailover | null = null
let cashierFailStreak = 0

export function setCashierTransportFailover(fn: CashierFailover) {
  cashierFailover = fn
}

function isCashierBusinessCall(url?: string) {
  const path = url ?? ''
  return path.includes('/api/public/cashier/') && !path.includes('/ping') && !path.includes('/api-probe')
}

function isTransportFailure(error: { response?: { status?: number } }) {
  const status = error.response?.status
  return status == null || status >= 500
}

const DEFAULT_API_BASE = import.meta.env.VITE_API_BASE_URL ?? ''
let apiBaseUrl = DEFAULT_API_BASE

const http: AxiosInstance = axios.create({
  baseURL: DEFAULT_API_BASE,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

/** 当前接口根地址。按域名识别到专属网关后会改掉。 */
export function getApiBaseUrl() {
  return apiBaseUrl
}

/** 只接受 http(s) 的接口根地址。 */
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

http.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  // 域名识别必须是简单跨域 GET，带上 Content-Type 会触发预检。
  if ((config.url ?? '').includes('/api/public/tenant-info')) {
    config.headers.delete('Content-Type')
  }
  return config
})

http.interceptors.response.use(
  (response: AxiosResponse) => {
    if (isCashierBusinessCall(response.config?.url)) cashierFailStreak = 0
    return response.data as AxiosResponse
  },
  async (error) => {
    const config = error?.config as InternalAxiosRequestConfig | undefined
    if (
      config
      && isCashierBusinessCall(config.url)
      && isTransportFailure(error)
      && !config.cashierApiRetried
      && cashierFailover
    ) {
      cashierFailStreak += 1
      if (cashierFailStreak >= 2) {
        cashierFailStreak = 0
        const switched = await cashierFailover().catch(() => false)
        if (switched) {
          config.cashierApiRetried = true
          config.baseURL = getApiBaseUrl()
          return http.request(config)
        }
      }
    } else if (config && isCashierBusinessCall(config.url)) {
      cashierFailStreak = 0
    }
    return Promise.reject(error)
  },
)

export default http
