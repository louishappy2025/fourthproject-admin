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
  minAmount?: number | string | null
  maxAmount?: number | string | null
  fixedAmounts?: string | null
}): string {
  if (normalizeAmountType(row.amountType) === 'fixed') {
    return fixedAmountsToText(row.fixedAmounts) || '未设置'
  }
  const minBlank = isBlankLimitAmount(row.minAmount)
  const maxBlank = isBlankLimitAmount(row.maxAmount)
  if (minBlank && maxBlank) return '不限'
  return `${minBlank ? '—' : row.minAmount} ~ ${maxBlank ? '—' : row.maxAmount}`
}

export function isOpenAmountLimit(row: {
  amountType?: string | null
  minAmount?: number | string | null
  maxAmount?: number | string | null
}): boolean {
  return normalizeAmountType(row.amountType) === 'range'
    && isBlankLimitAmount(row.minAmount)
    && isBlankLimitAmount(row.maxAmount)
}

function isBlankLimitAmount(value: unknown): boolean {
  return value == null || value === ''
}

/** 区间限额提交为 JSON 数字；空值表示不限。数字不能调用 trim。 */
export function toLimitAmount(value: unknown): number | null {
  if (isBlankLimitAmount(value)) return null
  const text = typeof value === 'number' ? String(value) : String(value).trim()
  if (text === '') return null
  const amount = Number(text)
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error('限额须为大于或等于 0 的数字')
  }
  return amount
}

export function applyAmountLimit<T extends {
  amountType?: string | null
  minAmount?: number | string | null
  maxAmount?: number | string | null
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
  target.minAmount = toLimitAmount(target.minAmount)
  target.maxAmount = toLimitAmount(target.maxAmount)
}

/** 商户在产品上的下单金额：跟随产品，或单独区间/固定金额 */
export type MerchantAmountMode = 'follow' | 'range' | 'fixed'

export interface MerchantAmountLimitInput {
  mode: MerchantAmountMode
  minAmount?: number | string | null
  maxAmount?: number | string | null
  fixedText: string
}

export interface MerchantAmountLimitPayload {
  amountType?: string | null
  minAmount?: number | null
  maxAmount?: number | null
  fixedAmounts?: string | null
}

export function merchantAmountMode(amountType?: string | null): MerchantAmountMode {
  if (amountType === 'fixed') return 'fixed'
  if (amountType === 'range') return 'range'
  return 'follow'
}

/** 列表展示。amountType 为空表示跟随产品，不要当成区间。 */
export function formatMerchantAmountLimit(row: {
  amountType?: string | null
  minAmount?: number | string | null
  maxAmount?: number | string | null
  fixedAmounts?: string | null
}): string {
  if (row.amountType !== 'range' && row.amountType !== 'fixed') return '跟随产品'
  return formatAmountLimit(row)
}

/** 跟随产品时返回空对象，保存即清除单独限额。 */
export function buildMerchantAmountLimit(input: MerchantAmountLimitInput): MerchantAmountLimitPayload {
  if (input.mode === 'follow') return {}
  if (input.mode === 'fixed') {
    let amounts: number[]
    try {
      amounts = JSON.parse(textToFixedAmounts(input.fixedText)) as number[]
    } catch {
      throw new Error('固定金额请填写 1~50 个大于 0 的金额')
    }
    const distinct: number[] = []
    for (const amount of amounts) {
      if (!distinct.some(item => item === amount)) distinct.push(amount)
    }
    if (distinct.length < 1 || distinct.length > 50) {
      throw new Error('固定金额请填写 1~50 个大于 0 的金额')
    }
    return { amountType: 'fixed', minAmount: null, maxAmount: null, fixedAmounts: JSON.stringify(distinct) }
  }
  if (input.mode !== 'range') {
    throw new Error('金额限制类型仅支持区间（range）或固定金额（fixed）')
  }
  const minAmount = parseMerchantLimitAmount(input.minAmount)
  const maxAmount = parseMerchantLimitAmount(input.maxAmount)
  if (minAmount == null && maxAmount == null) {
    throw new Error('区间限额请至少填写最小金额或最大金额')
  }
  if (minAmount != null && maxAmount != null && minAmount > maxAmount) {
    throw new Error('金额须大于 0，且最小金额不能大于最大金额')
  }
  return { amountType: 'range', minAmount, maxAmount, fixedAmounts: null }
}

function parseMerchantLimitAmount(value: unknown): number | null {
  if (isBlankLimitAmount(value)) return null
  const text = typeof value === 'number' ? String(value) : String(value).trim()
  if (!text) return null
  const amount = Number(text)
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('金额须大于 0，且最小金额不能大于最大金额')
  }
  return amount
}
