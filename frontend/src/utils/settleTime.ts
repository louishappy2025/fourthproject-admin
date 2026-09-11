/** 解析 settle-config GET 响应：可能是 `"22:00"`、`null` 或 `{ time: "22:00" }` */
export function parseSettleTime(raw: unknown): string {
  if (raw == null || raw === '') return ''
  if (typeof raw === 'string') {
    const t = raw.trim()
    if (!t || t === 'null') return ''
    return t
  }
  if (typeof raw === 'number') return String(raw)
  if (typeof raw === 'object' && 'time' in raw) {
    return parseSettleTime((raw as { time: unknown }).time)
  }
  return ''
}

export function parseSettleCount(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  if (typeof raw === 'string' && raw.trim() !== '') {
    const n = Number(raw)
    if (Number.isFinite(n)) return n
  }
  return 0
}
