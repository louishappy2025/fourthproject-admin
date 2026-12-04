import { ElMessage } from 'element-plus'
import { formatBackendCny, formatBackendUsdt } from '@/utils/amountFormat'
import { moneyUnit, withMoney } from '@/utils/settlement'
import { normalizeRangeStart, normalizeRangeEnd } from '@/utils/date'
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
  const startAt = normalizeRangeStart(dateRange[0])!
  const endAt = normalizeRangeEnd(dateRange[1])!
  if (startAt > endAt) {
    return { ok: false, message: '开始时间不能晚于结束时间' }
  }
  return { ok: true, params: { startAt, endAt } }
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

export function usdtPurposeLabel(_purpose?: string | null) {
  return '充值'
}

/** @deprecated U 充值已无还款方式 */
export function repayMethodLabel(_method?: string | null) {
  return '-'
}

/** 租户后台：是否可取消 U 充值订单（已完成仅 purpose=recharge 可冲回） */
export function canCancelUsdtOrder(status: string, purpose?: string | null) {
  if (status === 'cancelled') return false
  if (status === 'completed') return !purpose || purpose === 'recharge'
  return status === 'pending_rate' || status === 'pending_transfer' || status === 'pending_confirm'
}

/** 是否展示「完成转账」 */
export function canSubmitTransferUsdt(row: { status: string }) {
  return row.status === 'pending_transfer'
}

/** 是否展示「设置汇率」 */
export function canSetUsdtRate(row: { status: string }) {
  return row.status === 'pending_rate'
}

/** 设汇率时 CNY 是否已锁定（商户提交时已填 cnyAmount，仅反算 usdtAmount） */
export function usdtOrderCnyLockedAtSetRate(order: {
  cnyAmount?: number | null
  effectiveRate?: number | null
}) {
  return order.cnyAmount != null && order.effectiveRate == null
}

export function expectedStatusAfterSetRate(_order?: unknown) {
  return 'pending_transfer' as const
}

export function expectedStatusAfterCreate(_order?: unknown) {
  return 'pending_transfer' as const
}

export function expectedStatusAfterMerchantCreate(_order?: unknown) {
  return 'pending_rate' as const
}

export function merchantUsdtApplySuccessMessage(_order?: unknown) {
  return '申请已提交，等待后台设置汇率'
}

/** 列表 USDT：后端返回值，截断 2 位；待设汇率时为 null 显示 - */
export function displayUsdtRechargeUsdt(usdtAmount?: number | null): string {
  return usdtAmount != null ? formatBackendUsdt(usdtAmount) : '-'
}

export function displayUsdtRechargeRate(effectiveRate?: number | null): string {
  return effectiveRate != null ? effectiveRate.toFixed(4) : '-'
}

/** 列表 CNY：后端返回值，截断 2 位 */
export function displayUsdtRechargeCny(cnyAmount?: number | null): string {
  return cnyAmount != null ? withMoney(formatBackendCny(cnyAmount)) : '-'
}

export const PREPAY_ORDER_STATUSES = [
  'pending_rate',
  'pending_transfer',
  'pending_confirm',
  'completed',
  'cancelled',
] as const

export function prepayOrderTypeLabel(orderType?: string | null) {
  if (orderType === 'repay') return '还预付'
  return '借款'
}

export function prepayRepayMethodLabel(method?: string | null) {
  if (!method) return '-'
  if (method === 'usdt') return '还 U'
  if (method === 'cny') return `还${moneyUnit()}`
  return method
}

export function canCancelPrepayOrder(status: string) {
  return status === 'pending_rate' || status === 'pending_transfer' || status === 'pending_confirm'
}

export function canCancelCompletedPrepay(status: string) {
  return status === 'completed'
}

export function canSetPrepayRate(row: { orderType?: string; status: string }) {
  return row.status === 'pending_rate'
}

export function canSubmitPrepayTransfer(row: { orderType?: string; repayMethod?: string | null; status: string }) {
  return row.orderType === 'repay' && row.repayMethod === 'usdt' && row.status === 'pending_transfer'
}

export function canConfirmPrepay(row: { status: string }) {
  return row.status === 'pending_confirm'
}

export function prepayConfirmLabel(row: { orderType?: string }) {
  return row.orderType === 'repay' ? '确认还款' : '确认放款'
}

export function prepayStatusLabel(status: string, row?: { orderType?: string }) {
  const map: Record<string, string> = {
    pending_rate: '待设置汇率',
    pending_transfer: '待商户转账',
    pending_confirm: row?.orderType === 'repay' ? '待确认还款' : '待确认放款',
    completed: '已完成',
    cancelled: '已取消',
  }
  return map[status] ?? status
}

/** 还 CNY 设汇率时 CNY 已锁定 */
export function prepayOrderCnyLockedAtSetRate(order: {
  orderType?: string
  repayMethod?: string | null
  cnyAmount?: number | null
}) {
  return order.orderType === 'repay' && order.repayMethod === 'cny' && order.cnyAmount != null
}

/** 列表/弹窗：展示后端返回的 CNY（截断 2 位） */
export function displayPrepayCny(cnyAmount?: number | null): string {
  return cnyAmount != null ? withMoney(formatBackendCny(cnyAmount)) : '-'
}

/** 列表/弹窗：展示后端返回的 USDT（截断 2 位） */
export function displayPrepayUsdt(usdtAmount?: number | null): string {
  return usdtAmount != null ? formatBackendUsdt(usdtAmount) : '-'
}

export function displayPrepayRate(effectiveRate?: number | null): string {
  return effectiveRate != null ? effectiveRate.toFixed(4) : '-'
}

export const PREPAY_ORDER_STATUSES_LEGACY = PREPAY_ORDER_STATUSES

/** 供应商预付状态（docs/api-finance.md 10.B.1） */
export const SUPPLIER_PREPAY_STATUSES = ['completed', 'cancelled'] as const

export type SupplierPrepayStatus = (typeof SUPPLIER_PREPAY_STATUSES)[number]

export function supplierPrepayOrderTypeLabel(orderType?: string | null) {
  if (orderType === 'repay') return '还预付'
  if (orderType === 'borrow') return '借预付'
  return orderType || '-'
}

export function supplierPrepayCreatedByLabel(createdBy?: string | null) {
  if (createdBy === 'bot') return 'Bot'
  if (createdBy === 'tenant') return '后台'
  return createdBy || '-'
}

export function canCancelSupplierPrepay(status: string) {
  return status === 'completed'
}
