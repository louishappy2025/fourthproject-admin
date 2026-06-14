import { formatBackendCny, formatBackendUsdt } from '@/utils/amountFormat'

/** 账本流向：credit / debit / neutral（余额不变，如还预付款·还 U） */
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

export function resolveDisplayUnit(row: LedgerDisplayAmountRow): 'CNY' | 'USDT' {
  if (row.displayAmountUnit === 'USDT') return 'USDT'
  if (row.displayAmountUnit === 'CNY') return 'CNY'
  if (row.changeScope === 'prepay_usdt') return 'USDT'
  return 'CNY'
}

export function resolveDisplayBefore(row: LedgerDisplayAmountRow): number | null {
  if (row.displayAmountBefore != null) return row.displayAmountBefore
  if (resolveDisplayUnit(row) === 'USDT') return row.prepayUsdtBefore ?? null
  return row.amountBefore ?? null
}

export function resolveDisplayChange(row: LedgerDisplayAmountRow): number | null {
  if (row.displayAmountChange != null) return row.displayAmountChange
  if (resolveDisplayUnit(row) === 'USDT') return row.prepayUsdtChange ?? null
  return row.amountChange ?? null
}

export function resolveDisplayAfter(row: LedgerDisplayAmountRow): number | null {
  if (row.displayAmountAfter != null) return row.displayAmountAfter
  if (resolveDisplayUnit(row) === 'USDT') return row.prepayUsdtAfter ?? null
  return row.amountAfter ?? null
}

export function formatUsdtAmount(n: number): string {
  return `${formatBackendUsdt(n)} USDT`
}

export function formatDisplayBefore(row: LedgerDisplayAmountRow): string {
  const val = resolveDisplayBefore(row)
  if (val == null) return '-'
  return resolveDisplayUnit(row) === 'USDT' ? formatUsdtAmount(val) : `¥${formatBackendCny(val)}`
}

export function formatDisplayAfter(row: LedgerDisplayAmountRow): string {
  const val = resolveDisplayAfter(row)
  if (val == null) return '-'
  return resolveDisplayUnit(row) === 'USDT' ? formatUsdtAmount(val) : `¥${formatBackendCny(val)}`
}

export function formatDisplayChange(row: LedgerDisplayAmountRow): string {
  const change = resolveDisplayChange(row)
  if (change == null) return '-'
  if (resolveDisplayUnit(row) === 'USDT') {
    const sign = change >= 0 ? '+' : ''
    return `${sign}${formatBackendUsdt(change)} USDT`
  }
  const sign = change >= 0 ? '+' : '-'
  return `${sign}¥${formatBackendCny(Math.abs(change))}`
}

export function displayAmountChangeClass(row: LedgerDisplayAmountRow): string {
  const change = resolveDisplayChange(row)
  if (change == null) return 'amount-neutral'
  if (resolveDisplayUnit(row) === 'USDT') {
    return prepayUsdtChangeClass(row.prepayFlowType, change)
  }
  if (isLedgerNeutral(row.flowType)) return 'amount-neutral'
  if (isLedgerCredit(row.flowType)) return 'amount-green'
  return 'amount-red'
}

/** changeScope=both 时副行展示 USDT 欠款变动 */
export function showPrepaySubRow(row: LedgerDisplayAmountRow): boolean {
  return row.changeScope === 'both' && row.prepayUsdtChange != null
}

export function formatPrepaySubChange(row: LedgerDisplayAmountRow): string {
  const change = row.prepayUsdtChange
  if (change == null) return ''
  const sign = change >= 0 ? '+' : ''
  return `${sign}${formatBackendUsdt(change)} USDT 欠款`
}

export function formatPrepaySubBefore(row: LedgerDisplayAmountRow): string {
  const val = row.prepayUsdtBefore
  if (val == null) return ''
  return formatUsdtAmount(val)
}

export function formatPrepaySubAfter(row: LedgerDisplayAmountRow): string {
  const val = row.prepayUsdtAfter
  if (val == null) return ''
  return formatUsdtAmount(val)
}

export function prepaySubChangeClass(row: LedgerDisplayAmountRow): string {
  return prepayUsdtChangeClass(row.prepayFlowType, row.prepayUsdtChange)
}

// --- 兼容旧引用 ---

export function cnyChangeClass(flowType?: string | null) {
  if (isLedgerNeutral(flowType)) return 'amount-neutral'
  if (isLedgerCredit(flowType)) return 'amount-green'
  return 'amount-red'
}

export function formatCnyChange(flowType?: string | null, amountChange?: number | null) {
  const val = amountChange ?? 0
  if (isLedgerCredit(flowType)) return `+¥${formatBackendCny(Math.abs(val))}`
  if (isLedgerDebit(flowType)) return `-¥${formatBackendCny(Math.abs(val))}`
  return `¥${formatBackendCny(Math.abs(val))}`
}

export function showsCnyChange(changeScope?: string | null, amountChange?: number | null) {
  if (changeScope === 'prepay_usdt') return false
  return amountChange != null || changeScope === 'balance' || changeScope === 'both' || !changeScope
}

export function prepayUsdtChangeClass(prepayFlowType?: string | null, change?: number | null) {
  if (prepayFlowType === 'decrease' || (change != null && change < 0)) return 'amount-green'
  if (prepayFlowType === 'increase' || (change != null && change > 0)) return 'amount-warn'
  return 'amount-neutral'
}

export function formatPrepayUsdtChange(change?: number | null) {
  if (change == null) return '-'
  const sign = change >= 0 ? '+' : ''
  return `${sign}${formatBackendUsdt(change)}`
}
