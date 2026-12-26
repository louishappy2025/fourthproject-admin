import http, { getApiBaseUrl } from '@/api/http'
import { cashierFetch } from '@/utils/cashierCrypto'

/** 只上报页面操作。打开、下单、上传、取消等由后台接口自己记录。 */
export type CashierClientEventType =
  | 'copy_name'
  | 'copy_account'
  | 'copy_amount'
  | 'copy_order_no'
  | 'save_qr'
  | 'view_tutorial'
  | 'open_alipay'
  | 'alipay_jumped'
  | 'page_hide'
  | 'page_show'
  | 'page_close'
  | 'receipt_guide'
  | 'view_receipt_tutorial'
  | 'copy_receipt_email'
  | 'open_alipay_receipt'
  | 'receipt_sent'

interface QueuedEvent {
  id: string
  type: CashierClientEventType
  at: number
  durationMs?: number
}

const FLUSH_MS = 5000
const FLUSH_AT = 10
const MAX_BATCH = 20
const TERMINAL_GRACE_MS = 2 * 60 * 1000
const ALIPAY_JUMP_MS = 3000
const TERMINAL_PHASES = new Set(['success', 'failed', 'order_expired', 'cancelled', 'expired'])

let token = ''
let queue: QueuedEvent[] = []
let timer = 0
let flushing = false
let stopped = false
let installed = false
let pageOpenedAt = 0
let hiddenAt = 0
let alipayClickAt = 0
let terminalSeenAt = 0

function newId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

function reportingOpen() {
  if (!token || stopped) return false
  if (terminalSeenAt && Date.now() - terminalSeenAt >= TERMINAL_GRACE_MS) {
    stopped = true
    queue = []
    if (timer) window.clearInterval(timer)
    timer = 0
    return false
  }
  return true
}

function armTimer() {
  if (timer) window.clearInterval(timer)
  timer = window.setInterval(() => {
    void flushHttp()
  }, FLUSH_MS)
}

export function noteCashierPhase(phase: string | null | undefined) {
  if (!phase || !TERMINAL_PHASES.has(phase)) {
    if (terminalSeenAt || stopped) {
      terminalSeenAt = 0
      stopped = false
      if (token) armTimer()
    }
    return
  }
  if (!terminalSeenAt) terminalSeenAt = Date.now()
}

export function startCashierEvents(nextToken: string) {
  const next = nextToken.trim()
  if (!next) return
  if (token && token !== next) flushBeacon()
  token = next
  queue = []
  stopped = false
  pageOpenedAt = Date.now()
  hiddenAt = 0
  alipayClickAt = 0
  terminalSeenAt = 0
  if (!installed) {
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onPageHide)
    installed = true
  }
  armTimer()
}

export function stopCashierEvents() {
  flushBeacon()
  token = ''
  queue = []
  stopped = true
  if (timer) window.clearInterval(timer)
  timer = 0
  if (installed) {
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('pagehide', onPageHide)
    installed = false
  }
}

export function trackCashierEvent(type: CashierClientEventType, durationMs?: number) {
  if (!reportingOpen()) return
  const item: QueuedEvent = { id: newId(), type, at: Date.now() }
  if ((type === 'page_show' || type === 'page_close') && durationMs != null && Number.isFinite(durationMs) && durationMs >= 0) {
    item.durationMs = Math.min(Math.round(durationMs), 2_147_483_647)
  }
  if (type === 'open_alipay') alipayClickAt = item.at
  queue.push(item)
  if (queue.length >= FLUSH_AT) void flushHttp()
}

function onVisibility() {
  if (!reportingOpen()) return
  const now = Date.now()
  if (document.visibilityState === 'hidden') {
    hiddenAt = now
    if (alipayClickAt && now - alipayClickAt <= ALIPAY_JUMP_MS) trackCashierEvent('alipay_jumped')
    trackCashierEvent('page_hide')
    flushBeacon()
    return
  }
  if (!hiddenAt) return
  const away = now - hiddenAt
  hiddenAt = 0
  trackCashierEvent('page_show', away)
}

function onPageHide() {
  if (!reportingOpen()) return
  const stay = pageOpenedAt ? Date.now() - pageOpenedAt : 0
  trackCashierEvent('page_close', stay)
  flushBeacon()
}

function eventsUrl() {
  return `/api/public/cashier/${encodeURIComponent(token)}/events`
}

function payload(events: QueuedEvent[]) {
  return {
    sentAt: Date.now(),
    events: events.map(item => ({
      id: item.id,
      type: item.type,
      at: item.at,
      ...(item.durationMs != null ? { durationMs: item.durationMs } : {}),
    })),
  }
}

function flushBeacon() {
  if (!queue.length || !token) return
  const batch = queue.splice(0, MAX_BATCH)
  const path = eventsUrl()
  void cashierFetch(getApiBaseUrl(), path, { method: 'POST', json: payload(batch), keepalive: true }).catch(() => {
    queue.unshift(...batch)
  })
}

async function flushHttp() {
  if (flushing || !queue.length || !reportingOpen()) return
  flushing = true
  const batch = queue.splice(0, MAX_BATCH)
  try {
    const base = getApiBaseUrl().trim()
    await http.post(eventsUrl(), payload(batch), {
      ...(base ? { baseURL: base } : {}),
      skipAuth: true,
      skipErrorToast: true,
      skipDateFormat: true,
    })
  } catch {
    queue.unshift(...batch)
  } finally {
    flushing = false
  }
}
