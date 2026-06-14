import { ElMessage } from 'element-plus'
import { formatBackendCny, formatBackendUsdt } from '@/utils/amountFormat'
import { toEndOfDay } from '@/utils/date'
import type { FinanceReportQuery } from '@/types'

/** U 充值订单状态（与 docs/api-finance.md §10 一致） */
export const USDT_RECHARGE_STATUSES = [
  'pending_rate',
  'pending_transfer',
  'pending_confirm',
  'completed',
  'cancelled',
] as const

export type UsdtRechargeStatus = (typeof USDT_RECHARGE_STATUSES)[number]

const USDT_STATUS_SET = new Set<string>(USDT_RECHARGE_STATUSES)

/** TRC20 地址：T 开头、34 位 Base58（不含 0/O/I/l） */
const TRC20_ADDRESS_RE = /^T[1-9A-HJ-NP-Za-km-z]{33}$/

export function isUsdtRechargeStatus(value: string): value is UsdtRechargeStatus {
  return USDT_STATUS_SET.has(value)
}

export function isMerchantType(value: string): value is 'pay' | 'withdraw' {
  return value === 'pay' || value === 'withdraw'
}

/** 解析为正数 decimal 字符串；空/非法/非正数返回错误信息 */
export function parsePositiveDecimal(raw: string, label: string): { ok: true; value: string } | { ok: false; message: string } {
  const trimmed = raw.trim()
  if (!trimmed) return { ok: false, message: `请输入${label}` }
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return { ok: false, message: `${label}格式不正确` }
  const n = Number(trimmed)
  if (!Number.isFinite(n) || n <= 0) return { ok: false, message: `${label}必须大于 0` }
  return { ok: true, value: trimmed }
}

export function validateTrc20Address(address: string): string | undefined {
  const trimmed = address.trim()
  if (!trimmed) return undefined
  if (!TRC20_ADDRESS_RE.test(trimmed)) {
    return 'TRC20 钱包地址格式不正确，须为 T 开头的 34 位 Base58 地址'
  }
  return undefined
}

/** 可选 http(s) URL；空字符串视为合法 */
export function validateOptionalHttpUrl(url: string): string | undefined {
  const trimmed = url.trim()
  if (!trimmed) return undefined
  try {
    const u = new URL(trimmed)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') {
      return '回单链接须为 http 或 https 地址'
    }
  } catch {
    return '回单链接格式不正确'
  }
  return undefined
}

/** 报表 / 列表时间范围：选填；若选择则 startAt <= endAt */
export function buildReportDateParams(
  dateRange: [string, string] | null,
): { ok: true; params?: FinanceReportQuery } | { ok: false; message: string } {
  if (!dateRange?.[0] && !dateRange?.[1]) return { ok: true, params: undefined }
  if (!dateRange[0] || !dateRange[1]) {
    return { ok: false, message: '请同时选择开始与结束时间' }
  }
  const endAt = toEndOfDay(dateRange[1])!
  if (dateRange[0] > endAt) {
    return { ok: false, message: '开始时间不能晚于结束时间' }
  }
  return { ok: true, params: { startAt: dateRange[0], endAt } }
}

/** 接口返回状态与文档约定不一致时提示（仍刷新列表） */
export function warnUnexpectedUsdtStatus(
  actual: string | undefined,
  expected: UsdtRechargeStatus | UsdtRechargeStatus[],
  actionLabel: string,
) {
  const expectedList = Array.isArray(expected) ? expected : [expected]
  if (!actual || expectedList.includes(actual as UsdtRechargeStatus)) return
  ElMessage.warning(`${actionLabel}成功，但订单状态为「${actual}」，与预期不符，请刷新确认`)
}

export function usdtPurposeLabel(purpose?: string | null) {
  if (!purpose || purpose === 'recharge') return '充值'
  if (purpose === 'repay_prepay') return '还预付款'
  return purpose
}

export function repayMethodLabel(method?: string | null) {
  if (!method) return '-'
  if (method === 'usdt') return '还 U'
  if (method === 'cny') return '还 CNY'
  return method
}

/** 租户后台：是否可取消 U 充值/还预付款订单 */
export function canCancelUsdtOrder(status: string, purpose?: string | null) {
  if (status === 'cancelled') return false
  if (status === 'completed') return purpose !== 'repay_prepay'
  return status === 'pending_rate' || status === 'pending_transfer' || status === 'pending_confirm'
}

/** 是否展示「完成转账」 */
export function canSubmitTransferUsdt(row: {
  status: string
  purpose?: string | null
  repayMethod?: string | null
}) {
  if (row.status !== 'pending_transfer') return false
  return !(row.purpose === 'repay_prepay' && row.repayMethod === 'cny')
}

/** 是否展示「设置汇率」（还 U 还预付款无 pending_rate，不会出现） */
export function canSetUsdtRate(row: {
  status: string
  purpose?: string | null
  repayMethod?: string | null
}) {
  if (row.status !== 'pending_rate') return false
  if (row.purpose === 'repay_prepay' && row.repayMethod === 'usdt') return false
  return true
}

/** 创建/设汇率是否需要基础汇率（还 U 还预付款不涉及 CNY 换算） */
export function usdtOrderNeedsRate(order: {
  purpose?: string | null
  repayMethod?: string | null
}) {
  return !(order.purpose === 'repay_prepay' && order.repayMethod === 'usdt')
}

/** 设汇率时 CNY 是否已锁定（商户提交时已填 cnyAmount，仅反算 usdtAmount） */
export function usdtOrderCnyLockedAtSetRate(order: {
  cnyAmount?: number | null
  effectiveRate?: number | null
  repayMethod?: string | null
}) {
  if (order.repayMethod === 'cny') return true
  return order.cnyAmount != null && order.effectiveRate == null
}

/** 租户设汇率成功后预期 status（仅 recharge / 还 CNY 会进入 pending_rate） */
export function expectedStatusAfterSetRate(order: {
  purpose?: string | null
  repayMethod?: string | null
}) {
  if (order.purpose === 'repay_prepay' && order.repayMethod === 'cny') return 'pending_confirm'
  return 'pending_transfer'
}

/** 租户代建 U 充值/还预付款成功后预期 status */
export function expectedStatusAfterCreate(order: {
  purpose?: string | null
  repayMethod?: string | null
}) {
  if (order.purpose === 'repay_prepay' && order.repayMethod === 'cny') return 'pending_confirm'
  return 'pending_transfer'
}

/** 商户提交 U 充值/还预付款申请成功后预期 status */
export function expectedStatusAfterMerchantCreate(order: {
  purpose?: string | null
  repayMethod?: string | null
}) {
  if (order.purpose === 'repay_prepay' && order.repayMethod === 'usdt') return 'pending_transfer'
  return 'pending_rate'
}

export function merchantUsdtApplySuccessMessage(order: {
  purpose?: string | null
  repayMethod?: string | null
}) {
  if (order.purpose === 'repay_prepay') {
    return order.repayMethod === 'usdt'
      ? '还预付款申请已提交，请向平台地址转账'
      : '还预付款申请已提交，等待租户设置汇率'
  }
  return '申请已提交，等待租户设置汇率'
}

/** 列表 USDT：还 CNY pending_rate 时接口 usdtAmount 为 null，展示 — */
export function displayUsdtRechargeUsdt(usdtAmount?: number | null): string {
  return usdtAmount != null ? formatBackendUsdt(usdtAmount) : '-'
}

/** 列表实际汇率：还 U 未设汇率时为 null */
export function displayUsdtRechargeRate(effectiveRate?: number | null): string {
  return effectiveRate != null ? effectiveRate.toFixed(4) : '-'
}

/** 列表 CNY：还 U 未设汇率时为 null */
export function displayUsdtRechargeCny(cnyAmount?: number | null): string {
  return cnyAmount != null ? formatBackendCny(cnyAmount) : '-'
}

export const PREPAY_ORDER_STATUSES = ['pending_rate', 'pending_confirm', 'completed', 'cancelled'] as const
