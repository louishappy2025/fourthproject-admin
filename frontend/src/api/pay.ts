import http from './http'
import type {
  PageResp,
  PayOrder,
  PayOrderQuery,
  PayCashierCreateRequest,
  CashierCreateResponse,
} from '@/types'

export const payApi = {
  cashier: (data: PayCashierCreateRequest) =>
    http.post<CashierCreateResponse, CashierCreateResponse>('/api/pay/cashier', data),

  getOrders: (params: PayOrderQuery) =>
    http.get<PageResp<PayOrder>, PageResp<PayOrder>>('/api/pay/orders', { params }),

  getOrderDetail: (platformOrderNo: string) =>
    http.get<PayOrder, PayOrder>(`/api/pay/orders/${platformOrderNo}`),

  notifyRetry: (platformOrderNo: string) =>
    http.post(`/api/pay/orders/${platformOrderNo}/notify-retry`),

  getAvailableChannels: (platformOrderNo: string) =>
    http.get<{ channelId: number; channelName: string; supplierName: string }[], { channelId: number; channelName: string; supplierName: string }[]>(
      `/api/pay/orders/${platformOrderNo}/available-channels`,
    ),

  forward: (platformOrderNo: string, channelId: number) =>
    http.post(`/api/pay/orders/${platformOrderNo}/forward`, { channelId }),

  markSuccess: (platformOrderNo: string) =>
    http.post(`/api/pay/orders/${platformOrderNo}/mark-success`),

  markFailed: (platformOrderNo: string) =>
    http.post(`/api/pay/orders/${platformOrderNo}/mark-failed`),
}
