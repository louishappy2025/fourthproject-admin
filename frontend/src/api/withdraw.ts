import http from './http'
import type {
  PageResp,
  WithdrawOrder,
  WithdrawOrderQuery,
  WithdrawCashierCreateRequest,
  CashierCreateResponse,
  WithdrawDfAdmin,
  WithdrawDfAdminSaveReq,
} from '@/types'

export const withdrawApi = {
  cashier: (data: WithdrawCashierCreateRequest) =>
    http.post<CashierCreateResponse, CashierCreateResponse>('/api/withdraw/cashier', data),

  getOrders: (params: WithdrawOrderQuery) =>
    http.get<PageResp<WithdrawOrder>, PageResp<WithdrawOrder>>('/api/withdraw/orders', { params }),

  getOrderDetail: (platformOrderNo: string) =>
    http.get<WithdrawOrder, WithdrawOrder>(`/api/withdraw/orders/${platformOrderNo}`),

  notifyRetry: (platformOrderNo: string) =>
    http.post(`/api/withdraw/orders/${platformOrderNo}/notify-retry`),
}

export const withdrawDfAdminApi = {
  getList: (merchantId: number) =>
    http.get<WithdrawDfAdmin[], WithdrawDfAdmin[]>('/api/withdraw/df-admins', { params: { merchantId } }),

  add: (data: WithdrawDfAdminSaveReq) =>
    http.post('/api/withdraw/df-admins', data),

  remove: (data: WithdrawDfAdminSaveReq) =>
    http.delete('/api/withdraw/df-admins', { data }),
}
