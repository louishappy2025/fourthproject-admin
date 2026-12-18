/**
 * 代收商户产品费率展示/预填（docs/api-merchant.md 4.A.7）
 * merchantRate 已是含代理佣金的总费率，展示、预填、提交都直接用它，不得再加 agentPayRate。
 */

import { AMOUNT_DECIMALS } from '@/utils/amountFormat'

/** 费率小数精度（API 存储，如 0.0100 = 1%） */
export const PAY_MERCHANT_RATE_DECIMALS = 4

/** 费率百分比展示精度（如 1.25%） */
export const PAY_MERCHANT_RATE_PCT_DECIMALS = 2

/** 百分比输入上限：费率须小于 1，即小于 100% */
export const PAY_MERCHANT_RATE_MAX_PCT = 99.99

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

/** 展示/预填直接用商户总费率，不再叠加代理佣金 */
export function displayPayMerchantRate(merchantRate?: number | null): number {
  return normalizePayMerchantRate(merchantRate) ?? 0
}

/** 新增绑定时用产品默认费率预填，不叠加代理佣金 */
export function suggestPayMerchantRate(productDefaultRate?: number | null): number {
  return normalizePayMerchantRate(productDefaultRate) ?? 0
}

/** 提交前校验：取值 [0, 1)。agentRate 仅按点数代理有值，按比例为 null，此时不校验下限 */
export function payMerchantRateError(rate?: number | null, agentRate?: number | null): string | null {
  const n = rate == null || !Number.isFinite(Number(rate)) ? null : Number(rate)
  if (n == null || n < 0 || n >= 1) {
    return '费率须大于等于 0 且小于 100%（如 5 表示 5%）'
  }
  const agent = normalizePayMerchantRate(agentRate)
  if (agent != null && agent > 0 && n < agent) {
    return `商户费率不能低于所属代理的佣金费率 ${formatPayMerchantRatePct(agent)}`
  }
  return null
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
  return `其中代理 ${formatPayMerchantRatePct(agentPayRate)}`
}
