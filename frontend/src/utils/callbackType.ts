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

/** 编辑时当前类型可能已被币种过滤掉，仍要留在下拉里，不改类型才能保存。 */
export function withCurrentCallbackType(
  options: CallbackTypeOption[],
  current: string | null | undefined,
  currentLabel?: string | null,
): CallbackTypeOption[] {
  const code = current?.trim()
  if (!code || options.some((item) => item.code === code)) return options
  const label = currentLabel?.trim() || code
  return [{ code, label }, ...options]
}
