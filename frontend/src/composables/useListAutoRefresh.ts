import { onMounted, onUnmounted, ref, watch } from 'vue'
import { runInBackground } from '@/api/http'

export const LIST_AUTO_REFRESH_OPTIONS = [
  { label: '5秒', value: 5 },
  { label: '10秒', value: 10 },
  { label: '20秒', value: 20 },
] as const

export type ListAutoRefreshSeconds = (typeof LIST_AUTO_REFRESH_OPTIONS)[number]['value']

const DEFAULT_SECONDS: ListAutoRefreshSeconds = 20

function isSeconds(n: number): n is ListAutoRefreshSeconds {
  return n === 5 || n === 10 || n === 20
}

function readStored(storageKey: string): { enabled: boolean; seconds: ListAutoRefreshSeconds } {
  const raw = localStorage.getItem(storageKey)
  if (!raw) return { enabled: false, seconds: DEFAULT_SECONDS }
  try {
    const parsed = JSON.parse(raw) as { enabled?: unknown; seconds?: unknown }
    if (typeof parsed === 'object' && parsed) {
      const seconds = Number(parsed.seconds)
      return {
        enabled: parsed.enabled === true,
        seconds: isSeconds(seconds) ? seconds : DEFAULT_SECONDS,
      }
    }
  } catch {
    /* 兼容旧版：直接存 0 / 5 / 10 / 20 */
  }
  const n = Number(raw)
  if (isSeconds(n)) return { enabled: true, seconds: n }
  return { enabled: false, seconds: DEFAULT_SECONDS }
}

/**
 * 列表自动刷新：默认关闭，档位默认 20 秒；切到后台标签页时暂停；上一轮未完成则跳过本次。
 */
export function useListAutoRefresh(storageKey: string, refresh: () => Promise<void> | void) {
  const stored = readStored(storageKey)
  const enabled = ref(stored.enabled)
  const intervalSeconds = ref<ListAutoRefreshSeconds>(stored.seconds)
  let timer: ReturnType<typeof setInterval> | null = null
  let inFlight = false

  function persist() {
    localStorage.setItem(storageKey, JSON.stringify({
      enabled: enabled.value,
      seconds: intervalSeconds.value,
    }))
  }

  function clearTimer() {
    if (timer == null) return
    clearInterval(timer)
    timer = null
  }

  async function tick() {
    if (document.visibilityState !== 'visible') return
    if (inFlight) return
    inFlight = true
    try {
      await runInBackground(refresh)
    } catch {
      /* 页面自己处理错误提示 */
    } finally {
      inFlight = false
    }
  }

  function startTimer() {
    clearTimer()
    if (!enabled.value) return
    timer = setInterval(() => { void tick() }, intervalSeconds.value * 1000)
  }

  function onVisibility() {
    if (document.visibilityState === 'visible') startTimer()
    else clearTimer()
  }

  watch([enabled, intervalSeconds], () => {
    persist()
    startTimer()
  })

  onMounted(() => {
    document.addEventListener('visibilitychange', onVisibility)
    startTimer()
  })

  onUnmounted(() => {
    document.removeEventListener('visibilitychange', onVisibility)
    clearTimer()
  })

  return { enabled, intervalSeconds }
}
