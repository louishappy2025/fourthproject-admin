import { parsePositiveDecimal } from '@/utils/financeValidation'

export type AmountCalcDriver = 'usdt' | 'cny'

function tryPositive(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const r = parsePositiveDecimal(trimmed, '金额')
  return r.ok ? Number(r.value) : null
}

/** USDT 最多 6 位小数，去掉末尾 0 */
export function formatUsdtAmount(n: number): string {
  return n.toFixed(6).replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '')
}

export function formatCnyAmount(n: number): string {
  return n.toFixed(2)
}

/** USDT × 汇率 → CNY */
export function calcCnyFromUsdt(usdtStr: string, rateStr: string): string {
  const usdt = tryPositive(usdtStr)
  const rate = tryPositive(rateStr)
  if (usdt == null || rate == null) return ''
  return formatCnyAmount(usdt * rate)
}

function formatRate(n: number): string {
  return n.toFixed(4).replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '')
}

/** 基础汇率 + 商户上浮 → 实际汇率 */
export function calcEffectiveRate(baseRateStr: string, markup?: number | null): string {
  const base = tryPositive(baseRateStr)
  if (base == null) return ''
  return formatRate(base + (markup ?? 0))
}

/** USDT × (基础汇率 + 商户上浮) → CNY */
export function calcCnyFromUsdtWithMarkup(usdtStr: string, baseRateStr: string, markup?: number | null): string {
  const effective = calcEffectiveRate(baseRateStr, markup)
  if (!effective) return ''
  return calcCnyFromUsdt(usdtStr, effective)
}

/** CNY ÷ 汇率 → USDT */
export function calcUsdtFromCny(cnyStr: string, rateStr: string): string {
  const cny = tryPositive(cnyStr)
  const rate = tryPositive(rateStr)
  if (cny == null || rate == null) return ''
  return formatUsdtAmount(cny / rate)
}

/** 汇率变更时，按最近编辑的金额字段重算另一项 */
export function recalcOnRateChange(
  usdtStr: string,
  cnyStr: string,
  rateStr: string,
  driver: AmountCalcDriver,
): { usdt: string; cny: string } {
  const rate = tryPositive(rateStr)
  if (rate == null) return { usdt: usdtStr, cny: cnyStr }

  const cny = tryPositive(cnyStr)
  const usdt = tryPositive(usdtStr)

  if (driver === 'cny' && cny != null) {
    return { usdt: formatUsdtAmount(cny / rate), cny: cnyStr }
  }
  if (usdt != null) {
    return { usdt: usdtStr, cny: formatCnyAmount(usdt * rate) }
  }
  if (cny != null) {
    return { usdt: formatUsdtAmount(cny / rate), cny: cnyStr }
  }
  return { usdt: usdtStr, cny: cnyStr }
}
