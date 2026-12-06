import http from './http'

export interface OrderRepairLog {
  id: number
  orderType: 'pay' | 'withdraw' | string
  platformOrderNo: string
  beforeStatus: string
  afterStatus: string
  /** system 表示系统自动，其余为操作人用户名 */
  operator: string
  remark?: string | null
  createdAt?: string | null
}

export function repairOrder(orderType: 'pay' | 'withdraw', platformOrderNo: string) {
  return http.post<void, void>('/api/order/repair', { orderType, platformOrderNo })
}

export function listRepairLogs(orderType: 'pay' | 'withdraw', platformOrderNo: string) {
  const path = orderType === 'pay' ? '/api/pay/repair-logs' : '/api/withdraw/repair-logs'
  return http.get<{ records: OrderRepairLog[] }, { records: OrderRepairLog[] }>(path, {
    params: { platformOrderNo },
  })
}
