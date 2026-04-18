import http from './http'
import type {
  PageResp,
  PayOrder,
  PayOrderQuery,
  PayCashierCreateRequest,
  CashierCreateResponse,
  RepairLog,
  RepairLogQuery,
  OrderRepairReq,
} from '@/types'

export const payApi = {
  cashier: (data: PayCashierCreateRequest) =>
    http.post<CashierCreateResponse, CashierCreateResponse>('/api/pay/cashier', data),

  getOrders: (params: PayOrderQuery) =>
    http.get<PageResp<PayOrder>, PageResp<PayOrder>>('/api/pay/orders', { params }),

  getOrderDetail: (platformOrderNo: string) =>
    http.get<PayOrder, PayOrder>(`/api/pay/orders/${platformOrderNo}`),

  getRepairLogs: (params: RepairLogQuery) =>
    http.get<PageResp<RepairLog>, PageResp<RepairLog>>('/api/pay/repair-logs', { params }),

  repairOrder: (data: OrderRepairReq) =>
    http.post('/api/order/repair', data),
}
