import { ElMessage, ElMessageBox, ElNotification } from 'element-plus'
import { cashierBlacklistApi } from '@/api/cashierBlacklist'
import router from '@/router'
import type { CashierUserBlacklist, PayOrder } from '@/types'

const CLOSE_UNFINISHED_HINT = '该用户未完成的订单将一并关闭并备注骗子订单'

export function canShowCashierScammerButton(
  order: Pick<PayOrder, 'status'> | null | undefined,
  canManage: boolean,
) {
  return !!order && canManage && order.status === 'success'
}

export function cashierScammerPayer(order: Pick<PayOrder, 'payerUserName'> | null | undefined) {
  return order?.payerUserName?.trim() || ''
}

export function cashierBlacklistOrderNos(value?: string[] | null) {
  return Array.isArray(value) ? value.map(item => item.trim()).filter(Boolean) : []
}

export async function confirmCashierPayerBlacklist(payer: string) {
  try {
    await ElMessageBox.confirm(`确定将 ${payer} 加入黑名单？${CLOSE_UNFINISHED_HINT}。`, '骗子', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消',
    })
    return true
  } catch {
    return false
  }
}

export function notifyCashierPayerBlacklistResult(
  payer: string,
  result?: Pick<CashierUserBlacklist, 'cancelledOrderNos' | 'cancelFailedOrderNos' | 'scamProfileId'> | null,
) {
  const cancelled = cashierBlacklistOrderNos(result?.cancelledOrderNos)
  const failed = cashierBlacklistOrderNos(result?.cancelFailedOrderNos)
  if (cancelled.length) {
    ElMessage.success(`已将 ${payer} 加入黑名单，并关闭 ${cancelled.length} 笔未完成订单`)
  } else {
    ElMessage.success(`已将 ${payer} 加入黑名单`)
  }
  if (failed.length) {
    ElMessage.warning(`以下订单未能自动关闭，请手动处理：${failed.join('、')}`)
  }
  const profileId = Number(result?.scamProfileId)
  if (Number.isFinite(profileId) && profileId > 0) {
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
  order: Pick<PayOrder, 'platformOrderNo' | 'payerUserName'>,
  reason?: string,
) {
  const payer = cashierScammerPayer(order)
  if (!payer) return null
  const result = await cashierBlacklistApi.blacklistFromOrder(order.platformOrderNo, reason)
  const closed = notifyCashierPayerBlacklistResult(payer, result)
  return { result, ...closed }
}

export const cashierPayerBlacklistCloseHint = CLOSE_UNFINISHED_HINT
