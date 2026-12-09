import axios, { type AxiosInstance, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'

declare module 'axios' {
  interface AxiosRequestConfig {
    skipErrorToast?: boolean
    skipAuth?: boolean
    skipDateFormat?: boolean
  }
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
  (response: AxiosResponse) => response.data as AxiosResponse,
  (error) => Promise.reject(error),
)

export default http
