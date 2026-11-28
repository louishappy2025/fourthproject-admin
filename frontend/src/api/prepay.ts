import http from './http'
import { downloadExcelExport, toExportParams } from '@/utils/download'
import type {
  PageResp,
  PrepayOrder,
  PrepayOrderQuery,
  PrepayOrderStats,
  PrepayOrderCreateReq,
  PrepayOrderRepayCreateReq,
  PrepaySetRateReq,
  PrepayCancelReq,
  PrepaySubmitTransferReq,
  SupplierPrepayOrder,
  SupplierPrepayQuery,
  SupplierPrepayCreateReq,
  SupplierPrepayCancelReq,
  SupplierPrepayPageResp,
} from '@/types'

export const prepayApi = {
  getList: (params: PrepayOrderQuery) =>
    http.get<PageResp<PrepayOrder>, PageResp<PrepayOrder>>('/api/prepay/orders', { params }),

  getStats: (params: Omit<PrepayOrderQuery, 'pageNumber' | 'pageSize'>) =>
    http.get<PrepayOrderStats, PrepayOrderStats>('/api/prepay/orders/stats', { params }),

  exportOrders: (params: PrepayOrderQuery) =>
    downloadExcelExport('/api/prepay/orders/export', toExportParams(params), '预付记录.xlsx'),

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

  cancelCompleted: (platformOrderNo: string, data?: PrepayCancelReq) =>
    http.put<PrepayOrder, PrepayOrder>(`/api/prepay/orders/${platformOrderNo}/cancel-completed`, data ?? {}),

  getSupplierList: (params: SupplierPrepayQuery) =>
    http.get<SupplierPrepayPageResp, SupplierPrepayPageResp>('/api/prepay/supplier-orders', { params })
      .then((res): PageResp<SupplierPrepayOrder> => ({
        pageNumber: res.pageNumber,
        pageSize: res.pageSize,
        totalRow: res.totalRow ?? res.total ?? 0,
        records: res.records ?? res.list ?? [],
      })),

  createSupplier: (data: SupplierPrepayCreateReq) =>
    http.post<SupplierPrepayOrder, SupplierPrepayOrder>('/api/prepay/supplier-orders', data),

  cancelSupplier: (platformOrderNo: string, data?: SupplierPrepayCancelReq) =>
    http.put<SupplierPrepayOrder, SupplierPrepayOrder>(
      `/api/prepay/supplier-orders/${platformOrderNo}/cancel`,
      data ?? {},
    ),
}
