import http from './http'
import type {
  PageResp,
  WithdrawOrder,
  WithdrawOrderQuery,
  CashierCreateRequest,
  CashierCreateResponse,
  RepairLog,
  RepairLogQuery,
} from '@/types'

export const withdrawApi = {
  cashier: (data: CashierCreateRequest) =>
    http.post<CashierCreateResponse, CashierCreateResponse>('/api/withdraw/cashier', data),

  getOrders: (params: WithdrawOrderQuery) =>
    http.get<PageResp<WithdrawOrder>, PageResp<WithdrawOrder>>('/api/withdraw/orders', { params }),

  getOrderDetail: (platformOrderNo: string) =>
    http.get<WithdrawOrder, WithdrawOrder>(`/api/withdraw/orders/${platformOrderNo}`),

  getRepairLogs: (params: RepairLogQuery) =>
    http.get<PageResp<RepairLog>, PageResp<RepairLog>>('/api/withdraw/repair-logs', { params }),
}
