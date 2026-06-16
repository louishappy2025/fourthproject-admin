/** 代收订单终态（docs/api-order.md） */
const PAY_TERMINAL_STATUSES = ['success', 'failed', 'expired', 'cancelled'] as const

/** 代付普通订单终态（不含 split 父单专用逻辑） */
const WITHDRAW_TERMINAL_STATUSES = ['success', 'failed', 'expired', 'cancelled', 'reversed'] as const

export function isPayTerminalStatus(status: string): boolean {
  return (PAY_TERMINAL_STATUSES as readonly string[]).includes(status)
}

export function isWithdrawTerminalStatus(status: string): boolean {
  return (WITHDRAW_TERMINAL_STATUSES as readonly string[]).includes(status)
}

/** 代收：终态且 notifyStatus != success 时显示重推回调 */
export function canShowPayNotifyRetry(row: {
  status: string
  notifyStatus?: string | null
}): boolean {
  return isPayTerminalStatus(row.status) && row.notifyStatus !== 'success'
}

/**
 * 代付重推回调显示条件（docs 3.18）
 * - 子单：永不显示
 * - 拆单父单：split 且已标记过（notifyStatus != pending）且未通知成功
 * - 普通单：终态且 notifyStatus != success
 */
export function canShowWithdrawNotifyRetry(row: {
  status: string
  notifyStatus?: string | null
  parentOrderNo?: string | null
}): boolean {
  if (row.parentOrderNo != null) return false
  if (row.status === 'split') {
    const ns = row.notifyStatus
    return ns != null && ns !== 'pending' && ns !== 'success'
  }
  return isWithdrawTerminalStatus(row.status) && row.notifyStatus !== 'success'
}

/** 代付催驳回：waiting_callback 且已有三方单号（docs 3.19） */
export function canShowWithdrawUrgeReject(row: {
  status: string
  supplierOrderNo?: string | null
}): boolean {
  return row.status === 'waiting_callback' && row.supplierOrderNo != null && row.supplierOrderNo !== ''
}
