import http, { applyApiBaseUrl, getApiBaseUrl, setCashierTransportFailover } from '@/api/http'

const PROBE_TIMEOUT_MS = 10000
const MAX_DOMAINS = 10

/** 配置文件缺失或不是域名列表时使用。站点上的 /api-domains.json 能解析出域名时，以文件为准。 */
const DEFAULT_API_DOMAINS = [
  'https://api.huixinpay.com',
  'https://api.fydidi.com',
  'https://api.haorenfu.com',
]

export class CashierApiUnreachableError extends Error {
  constructor() {
    super('网络异常，请切换网络后刷新重试')
  }
}

interface ProbeResult {
  domain: string
  ok: boolean
  latencyMs?: number
}

function normalizeDomain(raw: string): string | null {
  const text = raw.trim()
  if (!text) return null
  const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text}`
  try {
    const url = new URL(withScheme)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.origin
  } catch {
    return null
  }
}

function parseDomains(data: unknown): string[] {
  const list = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && Array.isArray((data as { domains?: unknown }).domains)
      ? (data as { domains: unknown[] }).domains
      : []
  const out: string[] = []
  for (const item of list) {
    const raw = typeof item === 'string'
      ? item
      : item && typeof item === 'object' && typeof (item as { domain?: unknown }).domain === 'string'
        ? (item as { domain: string }).domain
        : ''
    const domain = normalizeDomain(raw)
    if (domain && !out.includes(domain)) out.push(domain)
    if (out.length >= MAX_DOMAINS) break
  }
  return out
}

async function loadApiDomains(): Promise<string[]> {
  try {
    const res = await fetch(`/api-domains.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return DEFAULT_API_DOMAINS
    const parsed = parseDomains(await res.json())
    return parsed.length ? parsed : DEFAULT_API_DOMAINS
  } catch {
    return DEFAULT_API_DOMAINS
  }
}

function probeOne(domain: string): Promise<ProbeResult> {
  const started = performance.now()
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS)
  return fetch(`${domain}/api/public/cashier/ping?t=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store',
    signal: controller.signal,
  }).then(async (res) => {
    const latencyMs = Math.min(60000, Math.round(performance.now() - started))
    if (!res.ok) return { domain, ok: false }
    return { domain, ok: true, latencyMs }
  }).catch(() => ({ domain, ok: false })).finally(() => {
    window.clearTimeout(timer)
  })
}

function firstOk(tasks: Promise<ProbeResult>[]): Promise<ProbeResult | null> {
  if (!tasks.length) return Promise.resolve(null)
  return new Promise((resolve) => {
    let pending = tasks.length
    let settled = false
    for (const task of tasks) {
      task.then((result) => {
        if (!settled && result.ok) {
          settled = true
          resolve(result)
        }
      }).finally(() => {
        pending -= 1
        if (pending === 0 && !settled) resolve(null)
      })
    }
  })
}

function reportKey(token: string) {
  return `cashier-api-reported:${token}`
}

async function reportProbe(token: string, selectedDomain: string, results: ProbeResult[]) {
  const key = reportKey(token)
  try {
    if (sessionStorage.getItem(key)) return
  } catch {
    /* 隐私模式写不了存储时仍上报，后台会忽略重复 */
  }
  try {
    await http.post(
      `/api/public/cashier/${encodeURIComponent(token)}/api-probe`,
      {
        selectedDomain,
        results: results.map(item => ({
          domain: item.domain,
          ok: item.ok,
          ...(item.ok && item.latencyMs != null ? { latencyMs: item.latencyMs } : {}),
        })),
      },
      { baseURL: selectedDomain, skipAuth: true, skipErrorToast: true, skipDateFormat: true },
    )
    try {
      sessionStorage.setItem(key, '1')
    } catch {
      /* ignore */
    }
  } catch {
    /* 上报失败不影响付款 */
  }
}

/** 测速并切换到第一个能通的接口域名。 */
export async function ensureCashierApi(token: string): Promise<void> {
  const domains = await loadApiDomains()
  if (!domains.length) return
  const tasks = domains.map(probeOne)
  const winner = await firstOk(tasks)
  if (!winner) throw new CashierApiUnreachableError()
  applyApiBaseUrl(winner.domain)
  void Promise.all(tasks).then(results => reportProbe(token, winner.domain, results))
}

let switching = false

async function switchCashierApi(): Promise<boolean> {
  if (switching) return false
  switching = true
  try {
    const domains = await loadApiDomains()
    if (!domains.length) return false
    const current = getApiBaseUrl()
    const tasks = domains.map(probeOne)
    const winner = await firstOk(tasks)
    if (!winner || winner.domain === current) return false
    applyApiBaseUrl(winner.domain)
    return true
  } finally {
    switching = false
  }
}

export function installCashierApiFailover() {
  setCashierTransportFailover(() => switchCashierApi())
}
