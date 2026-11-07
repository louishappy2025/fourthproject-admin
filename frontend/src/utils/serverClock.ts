/** 用接口的东八区时间 / HTTP Date 校正浏览器时钟（Safari 手机时差会导致倒计时少几十秒） */
let skewMs = 0

export function applyServerClockMs(serverMs: number | null | undefined) {
  if (serverMs == null || Number.isNaN(serverMs)) return
  skewMs = serverMs - Date.now()
}

export function nowMsWithSkew(): number {
  return Date.now() + skewMs
}
