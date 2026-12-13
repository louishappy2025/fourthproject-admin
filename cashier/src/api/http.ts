import axios, { type AxiosInstance, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import {
  cashierCryptoEnabled,
  cashierCryptoHeaders,
  cashierRequestPath,
  noteCashierServerTime,
  openCashierEnvelope,
  sealCashierJson,
} from '@/utils/cashierCrypto'

declare module 'axios' {
  interface AxiosRequestConfig {
    skipErrorToast?: boolean
    skipAuth?: boolean
    skipDateFormat?: boolean
    cashierApiRetried?: boolean
    /** 加密前的 JSON 原文。重试写请求时用它重新封装，避免把密文再加密一次。 */
    cashierPlainBody?: string
    cashierCryptoRetried?: boolean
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

function headerValue(headers: AxiosResponse['headers'] | undefined, name: string) {
  if (!headers) return ''
  const reader = headers as { get?: (key: string) => unknown }
  const value = typeof reader.get === 'function' ? reader.get(name) : headers[name]
  if (value == null) return ''
  return Array.isArray(value) ? String(value[0] ?? '') : String(value)
}

function isJsonPayload(config: InternalAxiosRequestConfig) {
  if (config.data == null || config.data instanceof FormData) return false
  const type = String(config.headers?.['Content-Type'] ?? config.headers?.['content-type'] ?? '')
  if (type.includes('multipart/form-data')) return false
  return type.includes('json') || typeof config.data === 'object'
}

http.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const path = cashierRequestPath(config.url)
  if (!path || !cashierCryptoEnabled()) return config
  const method = (config.method || 'get').toUpperCase()
  if (isJsonPayload(config)) {
    const plain = typeof config.cashierPlainBody === 'string'
      ? config.cashierPlainBody
      : typeof config.data === 'string'
        ? config.data
        : JSON.stringify(config.data)
    config.cashierPlainBody = plain
    config.data = await sealCashierJson(plain)
    config.headers.set('Content-Type', 'application/json')
  }
  const headers = await cashierCryptoHeaders(method, path)
  config.headers.set('X-Cashier-Key', headers['X-Cashier-Key'])
  config.headers.set('X-Cashier-Meta', headers['X-Cashier-Meta'])
  return config
})

http.interceptors.response.use(
  async (response: AxiosResponse) => {
    noteCashierServerTime(headerValue(response.headers, 'x-cashier-time'))
    if (headerValue(response.headers, 'x-cashier-enc') === '1' && response.data && typeof response.data === 'object') {
      response.data = await openCashierEnvelope(response.data as { iv?: string; data?: string; contentType?: string })
    }
    if (isCashierBusinessCall(response.config?.url)) cashierFailStreak = 0
    return response.data as AxiosResponse
  },
  async (error) => {
    const config = error?.config as InternalAxiosRequestConfig | undefined
    noteCashierServerTime(headerValue(error?.response?.headers, 'x-cashier-time'))
    const code = error?.response?.data?.code
    if (config && code === 'CASHIER_REQUEST_EXPIRED' && !config.cashierCryptoRetried) {
      config.cashierCryptoRetried = true
      return http.request(config)
    }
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
