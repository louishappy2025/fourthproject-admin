import { formatBackendCny, formatBackendUsdt } from '@/utils/amountFormat'
import { digitsForCurrency, withMoney } from '@/utils/settlement'

/** 账本流水展示行（优先使用 displayAmount* 字段） */
export interface LedgerDisplayAmountRow {
  flowType?: string | null
  flowTypeName?: string | null
  changeScope?: string | null
  amountBefore?: number | null
  amountChange?: number | null
  amountAfter?: number | null
  prepayUsdtBefore?: number | null
  prepayUsdtChange?: number | null
  prepayUsdtAfter?: number | null
  displayAmountBefore?: number | null
  displayAmountChange?: number | null
  displayAmountAfter?: number | null
  displayAmountUnit?: string | null
  prepayFlowType?: string | null
}

export function isLedgerCredit(flowType?: string | null) {
  return flowType === 'credit' || flowType === 'in'
}

export function isLedgerDebit(flowType?: string | null) {
  return flowType === 'debit' || flowType === 'out'
}

export function isLedgerNeutral(flowType?: string | null) {
  return flowType === 'neutral'
}

/** 账户列：账户类型名 + 所有者名称 */
/** 业务附加信息：人工调账为操作备注，其他类型多为空 */
export function formatLedgerBizPayload(row: {
  bizPayload?: string | null
  remark?: string | null
}): string {
  const text = row.bizPayload?.trim() || row.remark?.trim()
  return text || '—'
}

export function formatLedgerOwnerLabel(row: {
  ownerType?: string | null
  ownerTypeName?: string | null
  ownerId?: number | null
  ownerName?: string | null
}): string {
  const typeLabel = row.ownerTypeName || row.ownerType || '-'
  const name = row.ownerName?.trim()
  if (name) return `${typeLabel} / ${name}`
  if (row.ownerId != null) return `${typeLabel} / #${row.ownerId}`
  return typeLabel
}

/** 订单类账本流水（有平台单号/商户单号） */
const LEDGER_ORDER_BIZ_TYPES = new Set([
  'pay_credit',
  'pay_reverse',
  'withdraw_deduct',
  'withdraw_refund',
  'withdraw_reverse',
])

export function isLedgerOrderBiz(row: { bizType?: string | null }): boolean {
  return row.bizType != null && LEDGER_ORDER_BIZ_TYPES.has(row.bizType)
}

export function shouldShowLedgerMerchantLine(row: {
  bizType?: string | null
  bizRef?: string | null
  merchantOrderNo?: string | null
}): boolean {
  return Boolean(row.merchantOrderNo) || isLedgerOrderBiz(row)
}

export function flowTypeTagType(flowType?: string | null): 'success' | 'danger' | 'info' {
  if (isLedgerNeutral(flowType)) return 'info'
  if (isLedgerCredit(flowType)) return 'success'
  return 'danger'
}

export function flowTypeLabel(flowType?: string | null, flowTypeName?: string | null) {
  if (flowTypeName) return flowTypeName
  if (isLedgerNeutral(flowType)) return '余额不变'
  if (isLedgerCredit(flowType)) return '入账'
  if (isLedgerDebit(flowType)) return '出账'
  return flowType ?? '-'
}

/** 解析展示用变动前余额（优先 displayAmountBefore） */
export function resolveDisplayBefore(row: LedgerDisplayAmountRow): number | null {
  if (row.displayAmountBefore != null) return row.displayAmountBefore
  return row.amountBefore ?? null
}

/**
 * 解析展示用变动金额（优先 displayAmountChange）。
 * amountChange 为库内绝对值，不含方向；无 display 字段时按 flowType 推导符号。
 */
export function resolveDisplayChange(row: LedgerDisplayAmountRow): number | null {
  if (row.displayAmountChange != null) return row.displayAmountChange
  if (row.amountChange == null) return null
  const abs = Math.abs(row.amountChange)
  if (isLedgerDebit(row.flowType)) return -abs
  if (isLedgerCredit(row.flowType)) return abs
  return row.amountChange
}

/** 解析展示用变动后余额（优先 displayAmountAfter） */
export function resolveDisplayAfter(row: LedgerDisplayAmountRow): number | null {
  if (row.displayAmountAfter != null) return row.displayAmountAfter
  return row.amountAfter ?? null
}

function formatLedgerAmount(value: number, unit?: string | null) {
  return withMoney(formatBackendCny(value, digitsForCurrency(unit)), unit)
}

export function formatDisplayBefore(row: LedgerDisplayAmountRow): string {
  const val = resolveDisplayBefore(row)
  if (val == null) return '-'
  return formatLedgerAmount(val, row.displayAmountUnit)
}

export function formatDisplayAfter(row: LedgerDisplayAmountRow): string {
  const val = resolveDisplayAfter(row)
  if (val == null) return '-'
  return formatLedgerAmount(val, row.displayAmountUnit)
}

export function formatDisplayChange(row: LedgerDisplayAmountRow): string {
  const change = resolveDisplayChange(row)
  if (change == null) return '-'
  const sign = change >= 0 ? '+' : '-'
  return `${sign}${formatLedgerAmount(Math.abs(change), row.displayAmountUnit)}`
}

export function displayAmountChangeClass(row: LedgerDisplayAmountRow): string {
  if (isLedgerNeutral(row.flowType)) return 'amount-neutral'
  const change = resolveDisplayChange(row)
  if (change != null) {
    if (change > 0) return 'amount-green'
    if (change < 0) return 'amount-red'
    return 'amount-neutral'
  }
  if (isLedgerCredit(row.flowType)) return 'amount-green'
  if (isLedgerDebit(row.flowType)) return 'amount-red'
  return 'amount-neutral'
}

// --- 兼容旧引用 ---

export function formatLedgerBefore(amountBefore?: number | null): string {
  return formatDisplayBefore({ amountBefore })
}

export function formatLedgerAfter(amountAfter?: number | null): string {
  return formatDisplayAfter({ amountAfter })
}

export function formatLedgerChange(flowType?: string | null, amountChange?: number | null): string {
  return formatDisplayChange({ flowType, amountChange })
}

export function ledgerChangeClass(flowType?: string | null): string {
  return displayAmountChangeClass({ flowType })
}

export function showPrepaySubRow(_row: unknown) {
  return false
}

export function formatPrepaySubChange(_row: unknown) {
  return ''
}

export function formatPrepaySubBefore(_row: unknown) {
  return ''
}

export function formatPrepaySubAfter(_row: unknown) {
  return ''
}

export function prepaySubChangeClass(_row: unknown) {
  return 'amount-neutral'
}

export function formatCnyChange(flowType?: string | null, amountChange?: number | null) {
  return formatDisplayChange({ flowType, amountChange })
}

export function cnyChangeClass(flowType?: string | null) {
  return displayAmountChangeClass({ flowType })
}

export function showsCnyChange(_changeScope?: string | null, amountChange?: number | null) {
  return amountChange != null
}

export function formatPrepayUsdtChange(change?: number | null) {
  if (change == null) return '-'
  const sign = change >= 0 ? '+' : ''
  return `${sign}${formatBackendUsdt(Math.abs(change))}`
}

export function prepayUsdtChangeClass(_prepayFlowType?: string | null, change?: number | null) {
  if (change != null && change < 0) return 'amount-green'
  if (change != null && change > 0) return 'amount-warn'
  return 'amount-neutral'
}

export function formatUsdtAmount(n: number): string {
  return `${formatBackendUsdt(n)} USDT`
}
