import { ElMessage, ElMessageBox } from 'element-plus'
import { cashierBlacklistApi } from '@/api/cashierBlacklist'
import type { PayOrder } from '@/types'

export function canShowCashierScammerButton(
  order: Pick<PayOrder, 'status'> | null | undefined,
  canManage: boolean,
) {
  return !!order && canManage && order.status === 'success'
}

export function cashierScammerPayer(order: Pick<PayOrder, 'payerUserName'> | null | undefined) {
  return order?.payerUserName?.trim() || ''
}

export async function confirmCashierPayerBlacklist(payer: string) {
  try {
    await ElMessageBox.confirm(`确定将 ${payer} 加入黑名单？`, '骗子', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消',
    })
    return true
  } catch {
    return false
  }
}

export async function blacklistCashierPayer(
  order: Pick<PayOrder, 'platformOrderNo' | 'payerUserName'>,
) {
  const payer = cashierScammerPayer(order)
  if (!payer) return false
  await cashierBlacklistApi.blacklistFromOrder(order.platformOrderNo)
  ElMessage.success(`已将 ${payer} 加入黑名单`)
  return true
}
