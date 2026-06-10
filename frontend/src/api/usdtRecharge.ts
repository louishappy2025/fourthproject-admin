import http from './http'
import type {
  PageResp,
  UsdtRechargeOrder,
  UsdtRechargeQuery,
  UsdtRechargeCreateReq,
  UsdtRechargeSetRateReq,
  UsdtRechargeCancelReq,
  OkxRateItem,
} from '@/types'

export const usdtRechargeApi = {
  getList: (params: UsdtRechargeQuery) =>
    http.get<PageResp<UsdtRechargeOrder>, PageResp<UsdtRechargeOrder>>('/api/usdt-recharge', { params }),

  create: (data: UsdtRechargeCreateReq) =>
    http.post<UsdtRechargeOrder, UsdtRechargeOrder>('/api/usdt-recharge', data),

  setRate: (platformOrderNo: string, data: UsdtRechargeSetRateReq) =>
    http.put<UsdtRechargeOrder, UsdtRechargeOrder>(`/api/usdt-recharge/${platformOrderNo}/set-rate`, data),

  confirm: (platformOrderNo: string) =>
    http.put<UsdtRechargeOrder, UsdtRechargeOrder>(`/api/usdt-recharge/${platformOrderNo}/confirm`),

  cancel: (platformOrderNo: string, data?: UsdtRechargeCancelReq) =>
    http.put<UsdtRechargeOrder, UsdtRechargeOrder>(`/api/usdt-recharge/${platformOrderNo}/cancel`, data ?? {}),

  getOkxRates: (limit = 5) =>
    http.get<OkxRateItem[], OkxRateItem[]>('/api/usdt-recharge/okx-rates', { params: { limit } }),
}
