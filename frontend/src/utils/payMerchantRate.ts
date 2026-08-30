/**
 * 代收商户产品费率展示/预填（docs/api-merchant.md 4.A.7、api-supply-chain.md 5.20A）
 * 运营展示与输入均为 merchantRate + agentPayRate 合计值，提交时直接传 merchantRate 字段。
 */

export function displayPayMerchantRate(merchantRate: number, agentPayRate?: number | null): number {
  return merchantRate + (agentPayRate ?? 0)
}

/** 批量绑定预填：产品建议默认 + 代理佣金 */
export function suggestPayMerchantRate(
  productDefaultRate?: number | null,
  agentPayRate?: number | null,
): number {
  return (productDefaultRate ?? 0) + (agentPayRate ?? 0)
}

export function formatPayMerchantRatePct(rate: number): string {
  return `${(rate * 100).toFixed(2)}%`
}

export function formatAgentPayRateHint(agentPayRate?: number | null): string {
  if (agentPayRate == null || agentPayRate <= 0) return ''
  return `含代理 ${formatPayMerchantRatePct(agentPayRate)}`
}
