export type AmountLimitType = 'range' | 'fixed'

export function normalizeAmountType(value?: string | null): AmountLimitType {
  return value === 'fixed' ? 'fixed' : 'range'
}

/** 把接口里的 JSON 数组展示成「100, 200, 500」 */
export function fixedAmountsToText(raw?: string | null): string {
  if (raw == null || String(raw).trim() === '') return ''
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) return parsed.map(item => String(item)).join(', ')
  } catch {
    return raw
  }
  return raw
}

/** 把逗号、空格或 JSON 数组整理成接口要求的 JSON 字符串 */
export function textToFixedAmounts(text: string): string {
  const trimmed = text.trim()
  if (!trimmed) throw new Error('请填写固定额度')
  const normalized = trimmed.replace(/，/g, ',')
  let parsed: unknown
  if (normalized.startsWith('[')) {
    try {
      parsed = JSON.parse(normalized)
    } catch {
      throw new Error('固定额度格式不正确，请用逗号分隔，如 100, 200, 500')
    }
  } else {
    parsed = normalized.split(/[,，\s]+/).filter(Boolean)
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('请填写至少一个固定额度')
  }
  const amounts = parsed.map(item => {
    const value = typeof item === 'number' ? item : Number(String(item).trim())
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error('固定额度须为大于 0 的数字')
    }
    return value
  })
  return JSON.stringify(amounts)
}

export function formatAmountLimit(row: {
  amountType?: string | null
  minAmount?: string | null
  maxAmount?: string | null
  fixedAmounts?: string | null
}): string {
  if (normalizeAmountType(row.amountType) === 'fixed') {
    return fixedAmountsToText(row.fixedAmounts) || '未设置'
  }
  if (row.minAmount || row.maxAmount) return `${row.minAmount ?? '—'} ~ ${row.maxAmount ?? '—'}`
  return '不限'
}

export function isOpenAmountLimit(row: {
  amountType?: string | null
  minAmount?: string | null
  maxAmount?: string | null
}): boolean {
  return normalizeAmountType(row.amountType) === 'range' && !row.minAmount && !row.maxAmount
}

export function applyAmountLimit<T extends {
  amountType?: string | null
  minAmount?: string | null
  maxAmount?: string | null
  fixedAmounts?: string | null
}>(target: T, fixedText: string) {
  if (normalizeAmountType(target.amountType) === 'fixed') {
    target.amountType = 'fixed'
    target.fixedAmounts = textToFixedAmounts(fixedText)
    target.minAmount = null
    target.maxAmount = null
    return
  }
  target.amountType = 'range'
  target.fixedAmounts = null
  target.minAmount = target.minAmount?.trim() ? target.minAmount.trim() : null
  target.maxAmount = target.maxAmount?.trim() ? target.maxAmount.trim() : null
}
