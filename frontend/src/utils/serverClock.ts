/**
 * 收银台倒计时对齐后端时钟：截止时间由后端按自身时钟生成，
 * 浏览器 / 代理时钟与之偏差几十秒时，剩余时间会偏短或直接为 0。
 */
let skewMs = 0
let bestRttMs = Number.POSITIVE_INFINITY

/** 解析接口东八区时间（无时区后缀），保留毫秒 */
export function parseCstMs(value?: string | null): number | null {
  if (!value) return null
  const m = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?$/)
  if (!m) return null
  const ms = m[7] ? Number(m[7].slice(0, 3).padEnd(3, '0')) : 0
  return Date.UTC(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]) - 8,
    Number(m[5]),
    m[6] ? Number(m[6]) : 0,
    ms,
  )
}

/**
 * 用一次请求的 serverNow 校正时钟。取请求往返中点估算，
 * 只在往返更短（更准）或偏差变化超过 2 秒时更新，避免每次轮询抖动导致倒计时跳秒。
 */
export function syncServerClock(serverNow: string | null | undefined, sentAt: number, receivedAt: number) {
  const serverMs = parseCstMs(serverNow)
  if (serverMs == null) return
  const rtt = Math.max(0, receivedAt - sentAt)
  const estimate = serverMs - (sentAt + rtt / 2)
  if (rtt < bestRttMs || Math.abs(estimate - skewMs) > 2000) {
    skewMs = estimate
    bestRttMs = rtt
  }
}

export function nowMsWithSkew(): number {
  return Date.now() + skewMs
}
