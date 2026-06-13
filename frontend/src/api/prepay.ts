import http from './http'
import type {
  PageResp,
  PrepayOrder,
  PrepayOrderQuery,
  PrepayOrderCreateReq,
  PrepaySetRateReq,
  PrepayCancelReq,
} from '@/types'

export const prepayApi = {
  getList: (params: PrepayOrderQuery) =>
    http.get<PageResp<PrepayOrder>, PageResp<PrepayOrder>>('/api/prepay/orders', { params }),

  create: (data: PrepayOrderCreateReq) =>
    http.post<PrepayOrder, PrepayOrder>('/api/prepay/orders', data),

  setRate: (platformOrderNo: string, data: PrepaySetRateReq) =>
    http.put<PrepayOrder, PrepayOrder>(`/api/prepay/orders/${platformOrderNo}/set-rate`, data),

  confirm: (platformOrderNo: string) =>
    http.put<PrepayOrder, PrepayOrder>(`/api/prepay/orders/${platformOrderNo}/confirm`),

  cancel: (platformOrderNo: string, data?: PrepayCancelReq) =>
    http.put<PrepayOrder, PrepayOrder>(`/api/prepay/orders/${platformOrderNo}/cancel`, data ?? {}),
}
