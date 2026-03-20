import http from './http'
import type { PageResp, WithdrawOrder, PayOrderQuery, CreateWithdrawOrderReq, RepairLog, RepairLogQuery } from '@/types'

export const withdrawApi = {
  createOrder: (data: CreateWithdrawOrderReq) =>
    http.post('/api/withdraw/cashier', data),

  getOrders: (params: PayOrderQuery) =>
    http.get<PageResp<WithdrawOrder>, PageResp<WithdrawOrder>>('/api/withdraw/orders', { params }),

  getOrderDetail: (platformOrderNo: string) =>
    http.get<WithdrawOrder, WithdrawOrder>(`/api/withdraw/orders/${platformOrderNo}`),

  getRepairLogs: (params: RepairLogQuery) =>
    http.get<PageResp<RepairLog>, PageResp<RepairLog>>('/api/withdraw/repair-logs', { params }),
}
