/** 账本流向：credit / debit / neutral（余额不变，如还预付款·还 U） */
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

export function cnyChangeClass(flowType?: string | null) {
  if (isLedgerNeutral(flowType)) return 'amount-neutral'
  if (isLedgerCredit(flowType)) return 'amount-green'
  return 'amount-red'
}

/** 格式化 CNY 变动金额（含符号） */
export function formatCnyChange(flowType?: string | null, amountChange?: number | null) {
  const val = amountChange ?? 0
  if (isLedgerCredit(flowType)) return `+¥${Math.abs(val).toFixed(2)}`
  if (isLedgerDebit(flowType)) return `-¥${Math.abs(val).toFixed(2)}`
  return `¥${Math.abs(val).toFixed(2)}`
}

/** 是否展示 CNY 余额列（changeScope 为 prepay_usdt 时可弱化） */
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
  return `${sign}${change.toFixed(6)}`
}
