import http from './http'
import { downloadExcelExport, toExportParams } from '@/utils/download'
import type {
  PageResp,
  UsdtRechargeOrder,
  UsdtRechargeQuery,
  UsdtRechargeCreateReq,
  UsdtRechargeSetRateReq,
  UsdtRechargeCancelReq,
  UsdtRechargeSubmitTransferReq,
  UsdtRechargeStats,
  OkxRateItem,
} from '@/types'

export const usdtRechargeApi = {
  getList: (params: UsdtRechargeQuery) =>
    http.get<PageResp<UsdtRechargeOrder>, PageResp<UsdtRechargeOrder>>('/api/usdt-recharge', { params }),

  getStats: (params?: Omit<UsdtRechargeQuery, 'pageNumber' | 'pageSize'>) =>
    http.get<UsdtRechargeStats, UsdtRechargeStats>('/api/usdt-recharge/stats', { params }),

  exportOrders: (params: UsdtRechargeQuery) =>
    downloadExcelExport('/api/usdt-recharge/export', toExportParams(params), 'U充值订单.xlsx'),

  create: (data: UsdtRechargeCreateReq) =>
    http.post<UsdtRechargeOrder, UsdtRechargeOrder>('/api/usdt-recharge', data),

  setRate: (platformOrderNo: string, data: UsdtRechargeSetRateReq) =>
    http.put<UsdtRechargeOrder, UsdtRechargeOrder>(`/api/usdt-recharge/${platformOrderNo}/set-rate`, data),

  submitTransfer: (platformOrderNo: string, data?: UsdtRechargeSubmitTransferReq) =>
    http.put<UsdtRechargeOrder, UsdtRechargeOrder>(
      `/api/usdt-recharge/${platformOrderNo}/submit-transfer`,
      data ?? {},
    ),

  confirm: (platformOrderNo: string) =>
    http.put<UsdtRechargeOrder, UsdtRechargeOrder>(`/api/usdt-recharge/${platformOrderNo}/confirm`),

  cancel: (platformOrderNo: string, data?: UsdtRechargeCancelReq) =>
    http.put<UsdtRechargeOrder, UsdtRechargeOrder>(`/api/usdt-recharge/${platformOrderNo}/cancel`, data ?? {}),

  getOkxRates: (limit = 5) =>
    http.get<OkxRateItem[], OkxRateItem[]>('/api/usdt-recharge/okx-rates', { params: { limit } }),
}
