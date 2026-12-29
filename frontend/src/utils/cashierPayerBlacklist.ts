import { ElMessage, ElMessageBox, ElNotification } from 'element-plus'
import { cashierBlacklistApi } from '@/api/cashierBlacklist'
import router from '@/router'
import type { CashierUserBlacklist, PayOrder } from '@/types'

const CLOSE_UNFINISHED_HINT = '该用户未完成的订单将一并关闭并备注骗子订单'
const UNFINISHED_STATUSES = new Set(['matched', 'pending_review', 'abnormal'])

export type CashierScammerOrder = Pick<PayOrder, 'platformOrderNo' | 'payerUserName' | 'status' | 'payerBlacklisted' | 'scamMarkedAt'>

export type CashierScammerAction = 'blacklist' | 'mark_scam' | 'close' | 'done' | 'no_payer'

export function canShowCashierScammerButton(
  order: Pick<PayOrder, 'status'> | null | undefined,
  canManage: boolean,
) {
  return !!order && canManage
}

export function cashierScammerPayer(order: Pick<PayOrder, 'payerUserName'> | null | undefined) {
  return order?.payerUserName?.trim() || ''
}

export function cashierScammerAction(order: CashierScammerOrder | null | undefined): CashierScammerAction {
  if (!cashierScammerPayer(order)) return 'no_payer'
  if (order?.payerBlacklisted !== true) return 'blacklist'
  if (order.status === 'success' && !order.scamMarkedAt) return 'mark_scam'
  if (order.status && UNFINISHED_STATUSES.has(order.status)) return 'close'
  return 'done'
}

export function cashierScammerButtonDisabled(order: CashierScammerOrder | null | undefined) {
  const action = cashierScammerAction(order)
  return action === 'no_payer' || action === 'done'
}

export function cashierScammerButtonLabel(order: CashierScammerOrder | null | undefined) {
  return cashierScammerAction(order) === 'done' ? '已拉黑' : '骗子'
}

export function cashierScammerShowBlacklistedTag(order: CashierScammerOrder | null | undefined) {
  const action = cashierScammerAction(order)
  return action === 'mark_scam' || action === 'close'
}

export function cashierBlacklistOrderNos(value?: string[] | null) {
  return Array.isArray(value) ? value.map(item => item.trim()).filter(Boolean) : []
}

export async function confirmCashierPayerBlacklist(order: CashierScammerOrder) {
  const payer = cashierScammerPayer(order)
  const action = cashierScammerAction(order)
  const message = action === 'mark_scam'
    ? '该用户已在黑名单，确定把这笔成功订单标为骗单？'
    : action === 'close'
      ? `该用户已在黑名单，确定关闭本单？${CLOSE_UNFINISHED_HINT}。`
      : `确定将 ${payer} 加入黑名单？${CLOSE_UNFINISHED_HINT}。`
  try {
    await ElMessageBox.confirm(message, '骗子', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消',
    })
    return true
  } catch {
    return false
  }
}

function scamMarkedCountOf(result?: Pick<CashierUserBlacklist, 'scamMarkedCount'> | null) {
  const count = Number(result?.scamMarkedCount)
  return Number.isFinite(count) && count > 0 ? count : 0
}

export function notifyCashierPayerBlacklistResult(
  payer: string,
  result?: Pick<CashierUserBlacklist, 'cancelledOrderNos' | 'cancelFailedOrderNos' | 'scamProfileId' | 'alreadyBlacklisted' | 'scamMarkedCount'> | null,
  options?: { markedScam?: boolean },
) {
  const cancelled = cashierBlacklistOrderNos(result?.cancelledOrderNos)
  const failed = cashierBlacklistOrderNos(result?.cancelFailedOrderNos)
  const alreadyBlacklisted = result?.alreadyBlacklisted === true
  const markedCount = scamMarkedCountOf(result)
  const markedText = markedCount > 0 ? `${markedCount} 笔订单已标为骗单` : ''
  if (alreadyBlacklisted && options?.markedScam) {
    ElMessage.success(cancelled.length ? `已标为骗单，并关闭 ${cancelled.length} 笔未完成订单` : '已标为骗单')
  } else if (alreadyBlacklisted) {
    const base = cancelled.length ? `已关闭 ${cancelled.length} 笔未完成订单` : '已处理该黑名单用户的订单'
    ElMessage.success(markedText ? `${base}，${markedText}` : base)
  } else if (cancelled.length) {
    const base = `已将 ${payer} 加入黑名单，并关闭 ${cancelled.length} 笔未完成订单`
    ElMessage.success(markedText ? `${base}，${markedText}` : base)
  } else {
    ElMessage.success(markedText ? `已将 ${payer} 加入黑名单，${markedText}` : `已将 ${payer} 加入黑名单`)
  }
  if (failed.length) {
    ElMessage.warning(`以下订单未能自动关闭，请手动处理：${failed.join('、')}`)
  }
  const profileId = Number(result?.scamProfileId)
  if (!alreadyBlacklisted && Number.isFinite(profileId) && profileId > 0) {
    ElNotification({
      title: '骗子画像',
      message: 'AI 正在分析该用户行为，查看',
      type: 'info',
      duration: 10000,
      onClick: () => {
        void router.push({ path: '/pay/cashier-scam-profiles', query: { id: String(profileId) } })
      },
    })
  }
  return { cancelled, failed }
}

export async function blacklistCashierPayer(
  order: CashierScammerOrder,
  reason?: string,
) {
  const payer = cashierScammerPayer(order)
  if (!payer) return null
  const markedScam = order.status === 'success' && !order.scamMarkedAt
  const result = await cashierBlacklistApi.blacklistFromOrder(order.platformOrderNo, reason)
  const closed = notifyCashierPayerBlacklistResult(payer, result, { markedScam })
  return { result, ...closed }
}

/** 被点的订单已是终态，或本次被关闭时，才应本地标为骗单。 */
export function cashierScammerShouldMarkClicked(
  order: Pick<PayOrder, 'platformOrderNo' | 'status'> | null | undefined,
  cancelledOrderNos?: string[] | null,
) {
  if (!order?.platformOrderNo) return false
  if (cashierBlacklistOrderNos(cancelledOrderNos).includes(order.platformOrderNo)) return true
  return !!order.status && !UNFINISHED_STATUSES.has(order.status)
}

export const cashierPayerBlacklistCloseHint = CLOSE_UNFINISHED_HINT
