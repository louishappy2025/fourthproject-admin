/**
 * 代收商户产品费率展示/预填（docs/api-merchant.md 4.A.7、api-supply-chain.md 5.20A）
 * 运营展示与输入均为 merchantRate + agentPayRate 合计值，提交时直接传 merchantRate 字段。
 */

import { AMOUNT_DECIMALS } from '@/utils/amountFormat'

/** 费率小数精度（API 存储，如 0.0100 = 1%） */
export const PAY_MERCHANT_RATE_DECIMALS = 4

/** 费率百分比展示精度（如 1.25%） */
export const PAY_MERCHANT_RATE_PCT_DECIMALS = 2

function roundToNumber(n: number, digits: number): number {
  const factor = 10 ** digits
  return Math.round(n * factor + Number.EPSILON * 10) / factor
}

/** 费率规范化：四舍五入至 API 精度（百分比最多 2 位小数） */
export function roundPayMerchantRate(rate: number | null | undefined): number {
  if (rate == null || !Number.isFinite(rate)) return 0
  return roundToNumber(rate, PAY_MERCHANT_RATE_DECIMALS)
}

/**
 * 接口回读：运营常把 1 当成 1% 写入。
 * >= 1 按百分数回退（1 → 0.0100），否则视为已是小数。
 */
export function normalizePayMerchantRate(rate: number | null | undefined): number | null {
  if (rate == null || !Number.isFinite(Number(rate))) return null
  const n = Number(rate)
  if (n >= 1) return roundPayMerchantRate(n / 100)
  return roundPayMerchantRate(n)
}

/** 单笔费规范化：与 amountFormat 一致，2 位小数 */
export function roundPayMerchantSingleFee(fee: number | null | undefined): number {
  if (fee == null || !Number.isFinite(fee)) return 0
  return roundToNumber(fee, AMOUNT_DECIMALS)
}

export function displayPayMerchantRate(merchantRate?: number | null, agentPayRate?: number | null): number {
  const base = normalizePayMerchantRate(merchantRate) ?? 0
  const agent = normalizePayMerchantRate(agentPayRate) ?? 0
  return roundPayMerchantRate(base + agent)
}

/** 批量绑定预填：产品建议默认 + 代理佣金 */
export function suggestPayMerchantRate(
  productDefaultRate?: number | null,
  agentPayRate?: number | null,
): number {
  return roundPayMerchantRate(
    (normalizePayMerchantRate(productDefaultRate) ?? 0) + (normalizePayMerchantRate(agentPayRate) ?? 0),
  )
}

export function formatPayMerchantRatePct(rate: number): string {
  const n = normalizePayMerchantRate(rate) ?? 0
  return `${(n * 100).toFixed(PAY_MERCHANT_RATE_PCT_DECIMALS)}%`
}

/** API 小数费率 → 百分比输入值（0.0100 → 1；误存的 1 也回显为 1） */
export function rateToPctInput(rate: number | null | undefined): number | undefined {
  const normalized = normalizePayMerchantRate(rate)
  if (normalized == null) return undefined
  return roundToNumber(normalized * 100, PAY_MERCHANT_RATE_PCT_DECIMALS)
}

/** 百分比输入值 → API 小数费率（1 → 0.0100）；空值回 null */
export function pctInputToRate(pct: number | null | undefined): number | null {
  if (pct == null || !Number.isFinite(Number(pct))) return null
  return roundPayMerchantRate(Number(pct) / 100)
}

export function formatAgentPayRateHint(agentPayRate?: number | null): string {
  if (agentPayRate == null || agentPayRate <= 0) return ''
  return `含代理 ${formatPayMerchantRatePct(agentPayRate)}`
}
