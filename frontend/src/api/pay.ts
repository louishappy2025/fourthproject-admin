import http from './http'
import { downloadExcelExport, toExportParams } from '@/utils/download'
import { orderWriteConfig } from '@/utils/order'
import type {
  PageResp,
  PayOrder,
  PayOrderQuery,
  PayOrderRefund,
  CashierOrderStats,
  CashierOrderStatsQuery,
  CashierReviewQueue,
  CashierEventFunnel,
  CashierEventFunnelQuery,
  CashierEventTimeline,
  PayCashierCreateRequest,
  CashierCreateResponse,
  AvailableChannel,
  OpLog,
  SourceSystemOption,
  PayOrderAiReview,
} from '@/types'

export function proofFileNames(path?: string | null): string[] {
  return (path || '').split(',').map(name => name.trim()).filter(Boolean)
}

export const payApi = {
  cashier: (data: PayCashierCreateRequest) =>
    http.post<CashierCreateResponse, CashierCreateResponse>('/api/pay/cashier', data),

  getOrders: (params: PayOrderQuery, skipErrorToast = false) =>
    http.get<PageResp<PayOrder>, PageResp<PayOrder>>('/api/pay/orders', { params, skipErrorToast }),

  getCashierOrders: (params: PayOrderQuery, skipErrorToast = false) =>
    http.get<PageResp<PayOrder>, PageResp<PayOrder>>('/api/pay/cashier-orders', { params, skipErrorToast }),

  getCashierOrdersStats: (params: CashierOrderStatsQuery, skipErrorToast = false) =>
    http.get<CashierOrderStats, CashierOrderStats>('/api/pay/cashier-orders/stats', { params, skipErrorToast }),

  getCashierEventFunnel: (params: CashierEventFunnelQuery) =>
    http.get<CashierEventFunnel, CashierEventFunnel>('/api/pay/cashier-events/funnel', { params }),

  getCashierEventTimeline: (platformOrderNo: string) =>
    http.get<CashierEventTimeline, CashierEventTimeline>('/api/pay/cashier-events/timeline', {
      params: { platformOrderNo },
      skipErrorToast: true,
    }),

  listWithdrawSourceTenants: () =>
    http.get<SourceSystemOption[], SourceSystemOption[]>('/api/pay/cashier-orders/withdraw-source-tenants'),

  getCashierReviewQueue: (pageNumber: number, pageSize: number, skipErrorToast = false) =>
    http.get<CashierReviewQueue, CashierReviewQueue>('/api/pay/cashier-orders/review-queue', {
      params: { pageNumber, pageSize },
      skipErrorToast,
    }),

  getOrderDetail: (platformOrderNo: string) =>
    http.get<PayOrder, PayOrder>(`/api/pay/orders/${platformOrderNo}`),

  getProofImage: (platformOrderNo: string, file?: string) =>
    http.get<Blob, Blob>(`/api/pay/orders/${platformOrderNo}/proof-image`, {
      params: file ? { file } : undefined,
      responseType: 'blob',
      timeout: 30000,
    }),

  notifyRetry: (platformOrderNo: string) =>
    http.post(`/api/pay/orders/${platformOrderNo}/notify-retry`),

  getAvailableChannels: (platformOrderNo: string) =>
    http.get<AvailableChannel[], AvailableChannel[]>(
      `/api/pay/orders/${platformOrderNo}/available-channels`,
    ),

  forward: (platformOrderNo: string, channelId: number, expectedStatus?: string | null) =>
    http.post(`/api/pay/orders/${platformOrderNo}/forward`, { channelId }, orderWriteConfig(expectedStatus)),

  markSuccess: (platformOrderNo: string, expectedStatus?: string | null) =>
    http.post(`/api/pay/orders/${platformOrderNo}/mark-success`, {}, orderWriteConfig(expectedStatus)),

  markFailed: (platformOrderNo: string, reason: string, expectedStatus?: string | null) =>
    http.post(`/api/pay/orders/${platformOrderNo}/mark-failed`, { reason }, orderWriteConfig(expectedStatus)),

  adjustAmount: (platformOrderNo: string, amount: number, expectedStatus?: string | null) =>
    http.post(`/api/pay/orders/${platformOrderNo}/adjust-amount`, { amount }, orderWriteConfig(expectedStatus)),

  reverse: (platformOrderNo: string, expectedStatus?: string | null, deductMerchantBalance?: boolean) =>
    http.post(
      `/api/pay/orders/${platformOrderNo}/reverse`,
      {},
      orderWriteConfig(expectedStatus, { deductMerchantBalance }),
    ),

  listRefunds: (platformOrderNo: string) =>
    http.get<PayOrderRefund[], PayOrderRefund[]>(`/api/pay/orders/${platformOrderNo}/refunds`),

  refund: (platformOrderNo: string, reason: string, expectedStatus?: string | null) =>
    http.post<PayOrderRefund, PayOrderRefund>(
      `/api/pay/orders/${platformOrderNo}/refund`,
      { reason },
      orderWriteConfig(expectedStatus),
    ),

  syncRefund: (refundNo: string) =>
    http.post<PayOrderRefund, PayOrderRefund>(`/api/pay/refunds/${refundNo}/sync`),

  updatePayerRealName: (platformOrderNo: string, realName: string) =>
    http.put(`/api/pay/orders/${platformOrderNo}/payer-real-name`, { realName }),

  matchApprove: (platformOrderNo: string, expectedStatus?: string | null) =>
    http.post(`/api/pay/orders/${platformOrderNo}/match-approve`, {}, orderWriteConfig(expectedStatus)),

  retryAiReview: (platformOrderNo: string) =>
    http.post(`/api/pay/orders/${platformOrderNo}/ai-review/retry`),

  getAiReviews: (platformOrderNo: string) =>
    http.get<PayOrderAiReview[], PayOrderAiReview[]>(`/api/pay/orders/${platformOrderNo}/ai-reviews`, {
      skipErrorToast: true,
    }),

  matchReject: (platformOrderNo: string, reason: string, expectedStatus?: string | null, remark?: string) =>
    http.post(
      `/api/pay/orders/${platformOrderNo}/match-reject`,
      { reason, ...(remark?.trim() ? { remark: remark.trim() } : {}) },
      orderWriteConfig(expectedStatus),
    ),

  matchAbnormal: (
    platformOrderNo: string,
    remark: string,
    expectedStatus?: string | null,
    showReceiptUpload = false,
    note?: string,
    forbidMemberUpload = false,
  ) =>
    http.post(
      `/api/pay/orders/${platformOrderNo}/match-abnormal`,
      {
        remark,
        showReceiptUpload,
        forbidMemberUpload,
        ...(note?.trim() ? { note: note.trim() } : {}),
      },
      orderWriteConfig(expectedStatus),
    ),

  matchFail: (platformOrderNo: string, reason: string, expectedStatus?: string | null) =>
    http.post(`/api/pay/orders/${platformOrderNo}/match-fail`, { reason }, orderWriteConfig(expectedStatus)),

  matchDirectSuccess: (platformOrderNo: string, expectedStatus?: string | null) =>
    http.post(`/api/pay/orders/${platformOrderNo}/match-direct-success`, {}, orderWriteConfig(expectedStatus)),

  supplement: (platformOrderNo: string, expectedStatus?: string | null) =>
    http.post(`/api/pay/orders/${platformOrderNo}/supplement`, {}, orderWriteConfig(expectedStatus)),

  matchUploadProof: (platformOrderNo: string, files: File[], expectedStatus?: string | null) => {
    const data = new FormData()
    for (const file of files) data.append('files', file)
    return http.post(`/api/pay/orders/${platformOrderNo}/match-upload-proof`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
      ...orderWriteConfig(expectedStatus),
    })
  },

  updateRemark: (platformOrderNo: string, remark: string | null) =>
    http.put(`/api/pay/orders/${platformOrderNo}/remark`, { remark: remark ?? '' }),

  getOpLogs: (platformOrderNo: string) =>
    http.get<OpLog[], OpLog[]>(`/api/pay/orders/${platformOrderNo}/op-logs`),

  exportOrders: (params: PayOrderQuery) =>
    downloadExcelExport('/api/pay/orders/export', toExportParams(params), '代收订单.xlsx'),

  exportCashierOrders: (params: PayOrderQuery) =>
    downloadExcelExport('/api/pay/cashier-orders/export', toExportParams(params), '收银台订单.xlsx'),
}
