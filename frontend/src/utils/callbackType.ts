import type { CallbackTypeOption } from '@/types'

/** 兼容新旧两种 callback-types 响应：string[] 或 {code,label}[] */
export function normalizeCallbackTypes(res: unknown): CallbackTypeOption[] {
  if (!Array.isArray(res)) return []
  const out: CallbackTypeOption[] = []
  for (const item of res) {
    if (typeof item === 'string' && item) {
      out.push({ code: item, label: item })
      continue
    }
    if (item && typeof item === 'object' && 'code' in item) {
      const code = String((item as CallbackTypeOption).code ?? '')
      if (!code) continue
      const label = String((item as CallbackTypeOption).label || code)
      out.push({ code, label })
    }
  }
  return out
}

export function callbackTypeOptionLabel(
  code: string | null | undefined,
  options: CallbackTypeOption[],
  fallback?: Record<string, string>,
): string {
  if (!code) return '—'
  return options.find((t) => t.code === code)?.label || fallback?.[code] || code
}
