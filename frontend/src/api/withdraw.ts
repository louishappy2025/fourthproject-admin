import http from './http'
import { downloadExcelExport, toExportParams } from '@/utils/download'
import { orderWriteConfig } from '@/utils/order'
import type {
  PageResp,
  WithdrawOrder,
  WithdrawOrderQuery,
  WithdrawOrderStats,
  WithdrawOrderStatsQuery,
  WithdrawOrderSplitRequest,
  WithdrawCashierCreateRequest,
  WithdrawCashierBatchRequest,
  CashierBatchResponse,
  WithdrawDfAdmin,
  WithdrawDfAdminSaveReq,
  AvailableChannel,
  OpLog,
  SourceSystemOption,
  WithdrawBatchChannelResult,
  WithdrawBatchForwardResult,
} from '@/types'

export const withdrawApi = {
  /** 代付收银台下单（单笔/批量统一走 batch，单笔时 items 仅含一个元素） */
  cashierBatch: (data: WithdrawCashierBatchRequest) =>
    http.post<CashierBatchResponse, CashierBatchResponse>('/api/withdraw/cashier/batch', data),

  getOrders: (params: WithdrawOrderQuery, skipErrorToast = false) =>
    http.get<PageResp<WithdrawOrder>, PageResp<WithdrawOrder>>('/api/withdraw/orders', { params, skipErrorToast }),

  getOrdersStats: (params?: WithdrawOrderStatsQuery, skipErrorToast = false) =>
    http.get<WithdrawOrderStats, WithdrawOrderStats>('/api/withdraw/orders/stats', { params, skipErrorToast }),

  listSharedToTenants: () =>
    http.get<SourceSystemOption[], SourceSystemOption[]>('/api/withdraw/orders/shared-to-tenants'),

  getOrderDetail: (platformOrderNo: string) =>
    http.get<WithdrawOrder, WithdrawOrder>(`/api/withdraw/orders/${platformOrderNo}`),

  getProofImage: (platformOrderNo: string, file?: string) =>
    http.get<Blob, Blob>(`/api/withdraw/orders/${platformOrderNo}/proof-image`, {
      params: file ? { file } : undefined,
      responseType: 'blob',
      timeout: 30000,
    }),

  notifyRetry: (platformOrderNo: string) =>
    http.post(`/api/withdraw/orders/${platformOrderNo}/notify-retry`),

  urgeReject: (platformOrderNo: string) =>
    http.post(`/api/withdraw/orders/${platformOrderNo}/urge-reject`),

  urgeUrgent: (platformOrderNo: string) =>
    http.post(`/api/withdraw/orders/${platformOrderNo}/urge-urgent`),

  getAvailableChannels: (platformOrderNo: string) =>
    http.get<AvailableChannel[], AvailableChannel[]>(
      `/api/withdraw/orders/${platformOrderNo}/available-channels`,
    ),

  forward: (platformOrderNo: string, channelId: number, expectedStatus?: string | null) =>
    http.post(`/api/withdraw/orders/${platformOrderNo}/forward`, { channelId }, orderWriteConfig(expectedStatus)),

  batchAvailableChannels: (platformOrderNos: string[]) =>
    http.post<WithdrawBatchChannelResult, WithdrawBatchChannelResult>(
      '/api/withdraw/orders/batch-available-channels',
      { platformOrderNos },
    ),

  batchForward: (channelId: number, orders: { platformOrderNo: string; expectedStatus?: string }[]) =>
    http.post<WithdrawBatchForwardResult, WithdrawBatchForwardResult>(
      '/api/withdraw/orders/batch-forward',
      { channelId, orders },
      { timeout: 90000, skipErrorToast: true },
    ),

  markSuccess: (platformOrderNo: string, expectedStatus?: string | null) =>
    http.post(`/api/withdraw/orders/${platformOrderNo}/mark-success`, {}, orderWriteConfig(expectedStatus)),

  markFailed: (platformOrderNo: string, reason: string, expectedStatus?: string | null) =>
    http.post(`/api/withdraw/orders/${platformOrderNo}/mark-failed`, { reason }, orderWriteConfig(expectedStatus)),

  reject: (platformOrderNo: string, reason: string, expectedStatus?: string | null) =>
    http.post(`/api/withdraw/orders/${platformOrderNo}/reject`, { reason }, orderWriteConfig(expectedStatus)),

  updateRemark: (platformOrderNo: string, remark: string | null) =>
    http.put(`/api/withdraw/orders/${platformOrderNo}/remark`, { remark }),

  matchPause: (platformOrderNo: string) =>
    http.post(`/api/withdraw/orders/${platformOrderNo}/match-pause`),

  matchResume: (platformOrderNo: string) =>
    http.post(`/api/withdraw/orders/${platformOrderNo}/match-resume`),

  reverse: (platformOrderNo: string, expectedStatus?: string | null) =>
    http.post(`/api/withdraw/orders/${platformOrderNo}/reverse`, {}, orderWriteConfig(expectedStatus)),

  compensateRefund: (platformOrderNo: string, expectedStatus?: string | null) =>
    http.post(`/api/withdraw/orders/${platformOrderNo}/compensate-refund`, {}, orderWriteConfig(expectedStatus)),

  split: (platformOrderNo: string, data: WithdrawOrderSplitRequest, expectedStatus?: string | null) =>
    http.post(`/api/withdraw/orders/${platformOrderNo}/split`, data, orderWriteConfig(expectedStatus)),

  splitMarkSuccess: (platformOrderNo: string) =>
    http.post(`/api/withdraw/orders/${platformOrderNo}/split-mark-success`),

  splitMarkFailed: (platformOrderNo: string) =>
    http.post(`/api/withdraw/orders/${platformOrderNo}/split-mark-failed`),

  getOpLogs: (platformOrderNo: string) =>
    http.get<OpLog[], OpLog[]>(`/api/withdraw/orders/${platformOrderNo}/op-logs`),

  exportOrders: (params: WithdrawOrderQuery) =>
    downloadExcelExport('/api/withdraw/orders/export', toExportParams(params), '代付订单.xlsx'),
}

export const withdrawDfAdminApi = {
  getList: (merchantId: number) =>
    http.get<WithdrawDfAdmin[], WithdrawDfAdmin[]>('/api/withdraw/df-admins', { params: { merchantId } }),

  add: (data: WithdrawDfAdminSaveReq) =>
    http.post('/api/withdraw/df-admins', data),

  remove: (data: WithdrawDfAdminSaveReq) =>
    http.delete('/api/withdraw/df-admins', { data }),
}
