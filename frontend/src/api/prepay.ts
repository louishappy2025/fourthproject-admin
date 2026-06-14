import http from './http'
import type {
  PageResp,
  PrepayOrder,
  PrepayOrderQuery,
  PrepayOrderCreateReq,
  PrepayOrderRepayCreateReq,
  PrepaySetRateReq,
  PrepayCancelReq,
  PrepaySubmitTransferReq,
} from '@/types'

export const prepayApi = {
  getList: (params: PrepayOrderQuery) =>
    http.get<PageResp<PrepayOrder>, PageResp<PrepayOrder>>('/api/prepay/orders', { params }),

  create: (data: PrepayOrderCreateReq) =>
    http.post<PrepayOrder, PrepayOrder>('/api/prepay/orders', data),

  createRepay: (data: PrepayOrderRepayCreateReq) =>
    http.post<PrepayOrder, PrepayOrder>('/api/prepay/orders/repay', data),

  setRate: (platformOrderNo: string, data: PrepaySetRateReq) =>
    http.put<PrepayOrder, PrepayOrder>(`/api/prepay/orders/${platformOrderNo}/set-rate`, data),

  submitTransfer: (platformOrderNo: string, data?: PrepaySubmitTransferReq) =>
    http.put<PrepayOrder, PrepayOrder>(`/api/prepay/orders/${platformOrderNo}/submit-transfer`, data ?? {}),

  confirm: (platformOrderNo: string) =>
    http.put<PrepayOrder, PrepayOrder>(`/api/prepay/orders/${platformOrderNo}/confirm`),

  cancel: (platformOrderNo: string, data?: PrepayCancelReq) =>
    http.put<PrepayOrder, PrepayOrder>(`/api/prepay/orders/${platformOrderNo}/cancel`, data ?? {}),
}
