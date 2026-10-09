import http from './http'
import { downloadExcelExport, toExportParams } from '@/utils/download'
import type {
  MerchantSelf,
  MerchantPayOrder,
  MerchantWithdrawOrder,
  MerchantWithdrawSubmitReq,
  MerchantWithdrawSubmitResp,
  MerchantLedgerEntry,
  MerchantLedgerQuery,
  MerchantOrderQuery,
  MerchantPayOrderStats,
  MerchantWithdrawOrderStats,
  MerchantOrderStatsQuery,
  MerchantUsdtRechargeCreateReq,
  MerchantUsdtSubmitTransferReq,
  MerchantUsdtRechargeOrder,
  MerchantUsdtRechargeQuery,
  FinanceReportQuery,
  FinanceReportRow,
  PrepayOrder,
  MerchantPrepayQuery,
  MerchantPrepayCreateReq,
  MerchantPrepayRepayCreateReq,
  PrepaySubmitTransferReq,
  PageResp,
} from '@/types'

export const merchantPortalApi = {
  getSelf: () =>
    http.get<MerchantSelf, MerchantSelf>('/api/merchant/self'),

  updateIpWhitelist: (data: { side: 'pay' | 'withdraw'; ipWhitelist: string }) =>
    http.put('/api/merchant/self/ip-whitelist', data),

  resetSecretKey: (data: { side: 'pay' | 'withdraw'; googleCode?: string }) =>
    http.post<{ secretKey: string }, { secretKey: string }>('/api/merchant/self/secret-key', data),

  getPayOrders: (params: MerchantOrderQuery, skipErrorToast = false) =>
    http.get<PageResp<MerchantPayOrder>, PageResp<MerchantPayOrder>>('/api/merchant/orders/pay', { params, skipErrorToast }),

  getPayOrdersStats: (params?: MerchantOrderStatsQuery, skipErrorToast = false) =>
    http.get<MerchantPayOrderStats, MerchantPayOrderStats>('/api/merchant/orders/pay/stats', { params, skipErrorToast }),

  getPayOrderDetail: (platformOrderNo: string) =>
    http.get<MerchantPayOrder, MerchantPayOrder>(`/api/merchant/orders/pay/${platformOrderNo}`),

  getWithdrawOrders: (params: MerchantOrderQuery, skipErrorToast = false) =>
    http.get<PageResp<MerchantWithdrawOrder>, PageResp<MerchantWithdrawOrder>>('/api/merchant/orders/withdraw', { params, skipErrorToast }),

  getWithdrawOrdersStats: (params?: MerchantOrderStatsQuery, skipErrorToast = false) =>
    http.get<MerchantWithdrawOrderStats, MerchantWithdrawOrderStats>('/api/merchant/orders/withdraw/stats', { params, skipErrorToast }),

  getWithdrawOrderDetail: (platformOrderNo: string) =>
    http.get<MerchantWithdrawOrder, MerchantWithdrawOrder>(`/api/merchant/orders/withdraw/${platformOrderNo}`),

  submitWithdraw: (data: MerchantWithdrawSubmitReq) =>
    http.post<MerchantWithdrawSubmitResp, MerchantWithdrawSubmitResp>('/api/merchant/withdraw/submit', data),

  getLedger: (params: MerchantLedgerQuery) =>
    http.get<PageResp<MerchantLedgerEntry>, PageResp<MerchantLedgerEntry>>('/api/merchant/ledger', { params }),

  exportPayOrders: (params: MerchantOrderQuery) =>
    downloadExcelExport('/api/merchant/orders/pay/export', toExportParams(params), '代收订单.xlsx'),

  exportWithdrawOrders: (params: MerchantOrderQuery) =>
    downloadExcelExport('/api/merchant/orders/withdraw/export', toExportParams(params), '代付订单.xlsx'),

  exportLedger: (params: MerchantLedgerQuery) =>
    downloadExcelExport('/api/merchant/ledger/export', toExportParams(params), '资金流水.xlsx'),

  getUsdtRechargeList: (params: MerchantUsdtRechargeQuery) =>
    http.get<PageResp<MerchantUsdtRechargeOrder>, PageResp<MerchantUsdtRechargeOrder>>('/api/merchant/usdt-recharge', { params }),

  createUsdtRecharge: (data: MerchantUsdtRechargeCreateReq) =>
    http.post<MerchantUsdtRechargeOrder, MerchantUsdtRechargeOrder>('/api/merchant/usdt-recharge', data),

  submitUsdtTransfer: (platformOrderNo: string, data?: MerchantUsdtSubmitTransferReq) =>
    http.put<MerchantUsdtRechargeOrder, MerchantUsdtRechargeOrder>(
      `/api/merchant/usdt-recharge/${platformOrderNo}/submit-transfer`,
      data ?? {},
    ),

  getReports: (params?: FinanceReportQuery) =>
    http.get<FinanceReportRow[], FinanceReportRow[]>('/api/merchant/reports', { params }),

  exportReports: (params?: FinanceReportQuery) =>
    downloadExcelExport('/api/merchant/reports/export', toExportParams(params ?? {}), '商户报表.xlsx'),

  getPrepayList: (params: MerchantPrepayQuery) =>
    http.get<PageResp<PrepayOrder>, PageResp<PrepayOrder>>('/api/merchant/prepay', { params }),

  createPrepay: (data: MerchantPrepayCreateReq) =>
    http.post<PrepayOrder, PrepayOrder>('/api/merchant/prepay', data),

  createPrepayRepay: (data: MerchantPrepayRepayCreateReq) =>
    http.post<PrepayOrder, PrepayOrder>('/api/merchant/prepay/repay', data),

  submitPrepayTransfer: (platformOrderNo: string, data?: PrepaySubmitTransferReq) =>
    http.put<PrepayOrder, PrepayOrder>(`/api/merchant/prepay/${platformOrderNo}/submit-transfer`, data ?? {}),
}
