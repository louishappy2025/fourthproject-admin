import { pctInputToRate, rateToPctInput } from '@/utils/payMerchantRate'
import type { PayAmountTier } from '@/types'

export type AmountLimitType = 'range' | 'fixed'
export type PayAmountLimitType = AmountLimitType | 'tiered'

export function normalizeAmountType(value?: string | null): AmountLimitType {
  return value === 'fixed' ? 'fixed' : 'range'
}

/** 代收产品保留分档；通道和代付仍只认区间、固定额度。 */
export function normalizePayAmountType(value?: string | null): PayAmountLimitType {
  if (value === 'fixed') return 'fixed'
  if (value === 'tiered') return 'tiered'
  return 'range'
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
  amountTiers?: PayAmountTier[] | null
}): string {
  if (row.amountType === 'tiered') return formatAmountTiers(row.amountTiers)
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
  if (row.amountType === 'tiered' || row.amountType === 'fixed') return false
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

/** 商户在产品上的下单金额：跟随产品，或单独区间 / 固定金额 / 分档 */
export type MerchantAmountMode = 'follow' | 'range' | 'fixed' | 'tiered'

export interface MerchantAmountLimitInput {
  mode: MerchantAmountMode
  minAmount?: number | string | null
  maxAmount?: number | string | null
  fixedText: string
  tiers?: AmountTierDraft[]
}

export interface MerchantAmountLimitPayload {
  amountType?: string | null
  minAmount?: number | null
  maxAmount?: number | null
  fixedAmounts?: string | null
  amountTiers?: PayAmountTier[] | null
}

export function merchantAmountMode(amountType?: string | null): MerchantAmountMode {
  if (amountType === 'fixed') return 'fixed'
  if (amountType === 'range') return 'range'
  if (amountType === 'tiered') return 'tiered'
  return 'follow'
}

/** 列表展示。amountType 为空表示跟随产品，不要当成区间。 */
export function formatMerchantAmountLimit(row: {
  amountType?: string | null
  minAmount?: number | string | null
  maxAmount?: number | string | null
  fixedAmounts?: string | null
  amountTiers?: PayAmountTier[] | null
}): string {
  if (row.amountType !== 'range' && row.amountType !== 'fixed' && row.amountType !== 'tiered') return '跟随产品'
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
  if (input.mode === 'tiered') {
    return {
      amountType: 'tiered',
      minAmount: null,
      maxAmount: null,
      fixedAmounts: null,
      amountTiers: normalizeAmountTiers(input.tiers ?? []),
    }
  }
  if (input.mode !== 'range') {
    throw new Error('金额限制类型仅支持区间（range）、固定金额（fixed）或分档（tiered）')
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

/** 表单里的一档。费率按百分比填写，留空表示用默认费率。 */
export interface AmountTierDraft {
  kind: 'fixed' | 'range'
  amount: string
  minAmount: string
  maxAmount: string
  ratePct: string
}

export function emptyAmountTierDraft(): AmountTierDraft {
  return { kind: 'fixed', amount: '', minAmount: '', maxAmount: '', ratePct: '' }
}

export function amountTiersToDrafts(tiers?: PayAmountTier[] | null): AmountTierDraft[] {
  if (!tiers?.length) return [emptyAmountTierDraft()]
  return tiers.map(tier => ({
    kind: tier.amount != null ? 'fixed' : 'range',
    amount: tier.amount == null ? '' : plainAmount(tier.amount),
    minAmount: tier.minAmount == null ? '' : plainAmount(tier.minAmount),
    maxAmount: tier.maxAmount == null ? '' : plainAmount(tier.maxAmount),
    ratePct: tier.rate == null ? '' : String(rateToPctInput(tier.rate) ?? ''),
  }))
}

/** 分档且每个档位都填了费率时，商户费率不再参与计费，编辑框应锁定。 */
export function merchantRateLockedByTiers(
  mode: string | null | undefined,
  tiers?: AmountTierDraft[] | null,
): boolean {
  if (mode !== 'tiered' || !tiers?.length) return false
  return tiers.every(tier => tier.ratePct.trim() !== '')
}

/** 代收产品保存。非分档时清空档位，避免沿用上一次的分档。 */
export function applyPayProductAmountLimit<T extends {
  amountType?: string | null
  minAmount?: number | string | null
  maxAmount?: number | string | null
  fixedAmounts?: string | null
  amountTiers?: PayAmountTier[] | null
}>(target: T, fixedText: string, drafts: AmountTierDraft[]) {
  if (target.amountType === 'tiered') {
    target.amountType = 'tiered'
    target.amountTiers = normalizeAmountTiers(drafts)
    target.fixedAmounts = null
    target.minAmount = null
    target.maxAmount = null
    return
  }
  applyAmountLimit(target, fixedText)
  target.amountTiers = []
}

export function normalizeAmountTiers(drafts: AmountTierDraft[]): PayAmountTier[] {
  if (!drafts.length) throw new Error('分档模式请至少添加一个金额档位')
  if (drafts.length > 50) throw new Error('金额档位最多 50 个')
  const fixed: { no: number; amount: number; rate?: number }[] = []
  const ranges: { no: number; minAmount: number; maxAmount: number; rate?: number }[] = []
  drafts.forEach((draft, index) => {
    const no = index + 1
    const amountInvalid = `第 ${no} 个档位金额填写有误：固定金额填金额，范围填最低和最高，金额须大于 0 且最低不能大于最高`
    const rateInvalid = `第 ${no} 个档位费率须大于等于 0 且小于 100%`
    const rate = parseTierRate(draft.ratePct, rateInvalid)
    if (draft.kind === 'fixed') {
      const amount = parseTierAmount(draft.amount, amountInvalid)
      if (fixed.some(item => item.amount === amount)) {
        throw new Error(`第 ${no} 个档位的固定金额与前面的档位重复`)
      }
      fixed.push({ no, amount, rate })
      return
    }
    const minAmount = parseTierAmount(draft.minAmount, amountInvalid)
    const maxAmount = parseTierAmount(draft.maxAmount, amountInvalid)
    if (minAmount > maxAmount) throw new Error(amountInvalid)
    const overlap = ranges.find(item => minAmount <= item.maxAmount && item.minAmount <= maxAmount)
    if (overlap) throw new Error(`第 ${no} 个档位的金额范围与第 ${overlap.no} 个档位重叠`)
    ranges.push({ no, minAmount, maxAmount, rate })
  })
  fixed.sort((a, b) => a.amount - b.amount)
  ranges.sort((a, b) => a.minAmount - b.minAmount)
  return [
    ...fixed.map(item => tierPayload({ amount: item.amount }, item.rate)),
    ...ranges.map(item => tierPayload({ minAmount: item.minAmount, maxAmount: item.maxAmount }, item.rate)),
  ]
}

function formatAmountTiers(tiers?: PayAmountTier[] | null): string {
  if (!tiers?.length) return '未设置'
  return tiers.map(tier => {
    const amount = tier.amount != null
      ? plainAmount(tier.amount)
      : `${plainAmount(tier.minAmount)}~${plainAmount(tier.maxAmount)}`
    if (tier.rate == null) return amount
    const pct = rateToPctInput(tier.rate)
    return pct == null ? amount : `${amount}(${pct}%)`
  }).join('、')
}

function tierPayload(amounts: Pick<PayAmountTier, 'amount' | 'minAmount' | 'maxAmount'>, rate?: number): PayAmountTier {
  return rate == null ? amounts : { ...amounts, rate }
}

function parseTierAmount(text: string, invalid: string): number {
  const trimmed = text.trim()
  if (!trimmed) throw new Error(invalid)
  const value = Number(trimmed)
  if (!Number.isFinite(value) || value <= 0) throw new Error(invalid)
  return Math.round(value * 100) / 100
}

function parseTierRate(text: string, invalid: string): number | undefined {
  const trimmed = text.trim()
  if (!trimmed) return undefined
  const pct = Number(trimmed)
  if (!Number.isFinite(pct) || pct < 0 || pct >= 100) throw new Error(invalid)
  const rate = pctInputToRate(pct)
  if (rate == null || rate < 0 || rate >= 1) throw new Error(invalid)
  return rate
}

function plainAmount(value: number | string | null | undefined): string {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return ''
  return String(Math.round(amount * 100) / 100)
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
