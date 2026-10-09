import { onMounted, onUnmounted, ref, watch } from 'vue'

export const LIST_AUTO_REFRESH_OPTIONS = [
  { label: '关闭', value: 0 },
  { label: '5秒', value: 5 },
  { label: '10秒', value: 10 },
  { label: '20秒', value: 20 },
] as const

export type ListAutoRefreshSeconds = (typeof LIST_AUTO_REFRESH_OPTIONS)[number]['value']

function parseSeconds(raw: string | null): ListAutoRefreshSeconds {
  const n = Number(raw)
  if (n === 5 || n === 10 || n === 20) return n
  return 0
}

/**
 * 列表自动刷新：档位写入 localStorage；切到后台标签页时暂停；上一轮未完成则跳过本次。
 */
export function useListAutoRefresh(storageKey: string, refresh: () => Promise<void> | void) {
  const intervalSeconds = ref<ListAutoRefreshSeconds>(parseSeconds(localStorage.getItem(storageKey)))
  let timer: ReturnType<typeof setInterval> | null = null
  let inFlight = false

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
      await refresh()
    } catch {
      /* 页面自己处理错误提示 */
    } finally {
      inFlight = false
    }
  }

  function startTimer() {
    clearTimer()
    const sec = intervalSeconds.value
    if (sec <= 0) return
    timer = setInterval(() => { void tick() }, sec * 1000)
  }

  function onVisibility() {
    if (document.visibilityState === 'visible') startTimer()
    else clearTimer()
  }

  watch(intervalSeconds, (sec) => {
    localStorage.setItem(storageKey, String(sec))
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

  return { intervalSeconds }
}
