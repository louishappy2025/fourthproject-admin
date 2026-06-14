import { formatBackendCny, formatBackendUsdt } from '@/utils/amountFormat'

/** 账本流水仅展示 CNY 余额变动 */
export function formatLedgerBefore(amountBefore?: number | null): string {
  if (amountBefore == null) return '-'
  return `¥${formatBackendCny(amountBefore)}`
}

export function formatLedgerAfter(amountAfter?: number | null): string {
  if (amountAfter == null) return '-'
  return `¥${formatBackendCny(amountAfter)}`
}

export function formatLedgerChange(flowType?: string | null, amountChange?: number | null): string {
  if (amountChange == null) return '-'
  const sign = amountChange >= 0 ? '+' : '-'
  return `${sign}¥${formatBackendCny(Math.abs(amountChange))}`
}

export function ledgerChangeClass(flowType?: string | null): string {
  if (flowType === 'credit' || flowType === 'in') return 'amount-green'
  if (flowType === 'debit' || flowType === 'out') return 'amount-red'
  return 'amount-neutral'
}

export function flowTypeTagType(flowType?: string | null): 'success' | 'danger' | 'info' {
  if (flowType === 'neutral') return 'info'
  if (flowType === 'credit' || flowType === 'in') return 'success'
  return 'danger'
}

export function flowTypeLabel(flowType?: string | null, flowTypeName?: string | null) {
  if (flowTypeName) return flowTypeName
  if (flowType === 'neutral') return '余额不变'
  if (flowType === 'credit' || flowType === 'in') return '入账'
  if (flowType === 'debit' || flowType === 'out') return '出账'
  return flowType ?? '-'
}

// --- 兼容旧引用（映射到 CNY 展示） ---
export function formatDisplayBefore(row: { amountBefore?: number | null }) {
  return formatLedgerBefore(row.amountBefore)
}

export function formatDisplayAfter(row: { amountAfter?: number | null }) {
  return formatLedgerAfter(row.amountAfter)
}

export function formatDisplayChange(row: { flowType?: string | null; amountChange?: number | null }) {
  return formatLedgerChange(row.flowType, row.amountChange)
}

export function displayAmountChangeClass(row: { flowType?: string | null }) {
  return ledgerChangeClass(row.flowType)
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
  return formatLedgerChange(flowType, amountChange)
}

export function cnyChangeClass(flowType?: string | null) {
  return ledgerChangeClass(flowType)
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

export function formatUsdtAmount(_n: number): string {
  return ''
}
