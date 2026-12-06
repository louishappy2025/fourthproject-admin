import http from './http'
import { downloadExcelExport, toExportParams } from '@/utils/download'
import type {
  PageResp,
  Merchant,
  MerchantForm,
  MerchantQuery,
  MerchantRate,
  MerchantRateForm,
  MerchantProductForBind,
  MerchantRateBindForm,
  MerchantRateUnbindForm,
  MerchantChannel,
  MerchantChannelBatchForm,
  MerchantChannelUnbindForm,
  MerchantChannelImportFromGroupReq,
  MerchantChannelImportFromGroupResp,
  MerchantProductChannel,
  MerchantProductChannelForm,
  MerchantProductChannelImportFromGroupReq,
  MerchantProductChannelImportFromGroupResp,
  MerchantBalanceAdjustReq,
  MerchantBalanceAdjustResp,
  MerchantLoginPasswordReq,
  MerchantOption,
  OptionsQuery,
  PayMerchantApiInfo,
  WithdrawMerchantApiInfo,
  SettleTimeConfig,
  PayEntityStats,
  WithdrawMerchantStats,
  GoogleActivationIssued,
} from '@/types'

export const payMerchantApi = {
  getOptions: (params?: OptionsQuery) =>
    http.get<MerchantOption[], MerchantOption[]>('/api/pay/merchants/options', { params }),

  getList: (params: MerchantQuery) =>
    http.get<PageResp<Merchant>, PageResp<Merchant>>('/api/pay/merchants', { params }),

  getStats: (params?: Pick<MerchantQuery, 'account' | 'agentId' | 'status'>) =>
    http.get<PayEntityStats, PayEntityStats>('/api/pay/merchants/stats', { params }),

  exportList: (params: MerchantQuery) =>
    downloadExcelExport('/api/pay/merchants/export', toExportParams(params), '代收商户.xlsx'),

  getDetail: (id: number) =>
    http.get<Merchant, Merchant>(`/api/pay/merchants/${id}`),

  create: (data: MerchantForm) =>
    http.post<Merchant, Merchant>('/api/pay/merchants', data),

  update: (id: number, data: MerchantForm) =>
    http.put<Merchant, Merchant>(`/api/pay/merchants/${id}`, data),

  /** lineId 为 null 时清除线路，新订单改用系统域名 */
  setCashierLine: (id: number, lineId: number | null) =>
    http.put<Merchant, Merchant>(`/api/pay/merchants/${id}/cashier-line`, { lineId }),

  updateStatus: (id: number, data: { status: number; orderEnabled: number; realtimeEnabled: number }) =>
    http.put(`/api/pay/merchants/${id}/status`, data),

  delete: (id: number) =>
    http.delete(`/api/pay/merchants/${id}`),

  resetLoginPassword: (id: number, data: MerchantLoginPasswordReq) =>
    http.put(`/api/pay/merchants/${id}/login-account/password`, data),

  resetLoginGoogle: (id: number) =>
    http.delete<GoogleActivationIssued, GoogleActivationIssued>(`/api/pay/merchants/${id}/login-account/google`),

  getRates: (id: number) =>
    http.get<MerchantRate[], MerchantRate[]>(`/api/pay/merchants/${id}/rates`),

  setRate: (id: number, data: MerchantRateForm) =>
    http.post(`/api/pay/merchants/${id}/rate`, data),

  deleteRate: (merchantId: number, rateId: number) =>
    http.delete(`/api/pay/merchants/${merchantId}/rates/${rateId}`),

  getProductsForBind: (merchantId: number) =>
    http.get<MerchantProductForBind[], MerchantProductForBind[]>(
      `/api/pay/merchants/${merchantId}/products-for-bind`,
    ),

  bindRates: (merchantId: number, data: MerchantRateBindForm) =>
    http.post(`/api/pay/merchants/${merchantId}/rates/bind`, data),

  unbindRates: (merchantId: number, data: MerchantRateUnbindForm) =>
    http.post(`/api/pay/merchants/${merchantId}/rates/unbind`, data),

  getChannels: (merchantId: number) =>
    http.get<MerchantChannel[], MerchantChannel[]>(`/api/pay/merchants/${merchantId}/channels`),

  batchChannels: (merchantId: number, data: MerchantChannelBatchForm) =>
    http.post(`/api/pay/merchants/${merchantId}/channels/batch`, data),

  unbindChannels: (merchantId: number, data: MerchantChannelUnbindForm) =>
    http.post(`/api/pay/merchants/${merchantId}/channels/unbind`, data),

  deleteChannel: (merchantId: number, channelId: number) =>
    http.delete(`/api/pay/merchants/${merchantId}/channels/${channelId}`),

  importChannelsFromGroup: (merchantId: number, data: MerchantChannelImportFromGroupReq) =>
    http.post<MerchantChannelImportFromGroupResp, MerchantChannelImportFromGroupResp>(
      `/api/pay/merchants/${merchantId}/channels/import-from-group`,
      data,
    ),

  adjustBalance: (id: number, data: MerchantBalanceAdjustReq) =>
    http.post<MerchantBalanceAdjustResp, MerchantBalanceAdjustResp>(`/api/pay/merchants/${id}/adjust-balance`, data),

  /** 调整 prepayCny（预付），返回商户完整信息 */
  adjustPrepay: (id: number, data: MerchantBalanceAdjustReq) =>
    http.post<Merchant, Merchant>(`/api/pay/merchants/${id}/adjust-prepay`, data),

  getApiInfo: (id: number) =>
    http.get<PayMerchantApiInfo, PayMerchantApiInfo>(`/api/pay/merchants/${id}/api-info`),

  resetSecretKey: (id: number) =>
    http.post<{ secretKey: string }, { secretKey: string }>(
      `/api/pay/merchants/${id}/reset-secret-key`,
      undefined,
      { skipErrorToast: true },
    ),

  settle: (id: number) =>
    http.post<Merchant, Merchant>(`/api/pay/merchants/${id}/settle`),

  settleAll: () =>
    http.post<number, number>('/api/pay/merchants/settle-all'),

  getSettleConfig: (id: number) =>
    http.get<unknown, unknown>(`/api/pay/merchants/${id}/settle-config`),

  setSettleConfig: (id: number, data: SettleTimeConfig) =>
    http.put(`/api/pay/merchants/${id}/settle-config`, data),

  getAutoSettleConfig: () =>
    http.get<unknown, unknown>('/api/pay/merchants/auto-settle-config'),

  setAutoSettleConfig: (data: SettleTimeConfig) =>
    http.put('/api/pay/merchants/auto-settle-config', data),
}

export const withdrawMerchantApi = {
  getOptions: (params?: OptionsQuery) =>
    http.get<MerchantOption[], MerchantOption[]>('/api/withdraw/merchants/options', { params }),

  getList: (params: MerchantQuery) =>
    http.get<PageResp<Merchant>, PageResp<Merchant>>('/api/withdraw/merchants', { params }),

  getStats: (params?: Pick<MerchantQuery, 'account' | 'agentId' | 'status'>) =>
    http.get<WithdrawMerchantStats, WithdrawMerchantStats>('/api/withdraw/merchants/stats', { params }),

  exportList: (params: MerchantQuery) =>
    downloadExcelExport('/api/withdraw/merchants/export', toExportParams(params), '代付商户.xlsx'),

  getDetail: (id: number) =>
    http.get<Merchant, Merchant>(`/api/withdraw/merchants/${id}`),

  create: (data: MerchantForm) =>
    http.post<Merchant, Merchant>('/api/withdraw/merchants', data),

  update: (id: number, data: MerchantForm) =>
    http.put<Merchant, Merchant>(`/api/withdraw/merchants/${id}`, data),

  updateStatus: (id: number, data: {
    status?: number
    orderEnabled?: number
    realtimeEnabled?: number
    manualSubmitEnabled?: number
  }) =>
    http.put(`/api/withdraw/merchants/${id}/status`, data),

  updateRemark: (id: number, remark: string | null) =>
    http.put(`/api/withdraw/merchants/${id}/remark`, { remark }),

  delete: (id: number) =>
    http.delete(`/api/withdraw/merchants/${id}`),

  resetLoginPassword: (id: number, data: MerchantLoginPasswordReq) =>
    http.put(`/api/withdraw/merchants/${id}/login-account/password`, data),

  resetLoginGoogle: (id: number) =>
    http.delete<GoogleActivationIssued, GoogleActivationIssued>(`/api/withdraw/merchants/${id}/login-account/google`),

  getRates: (id: number) =>
    http.get<MerchantRate[], MerchantRate[]>(`/api/withdraw/merchants/${id}/rates`),

  setRate: (id: number, data: MerchantRateForm) =>
    http.post(`/api/withdraw/merchants/${id}/rate`, data),

  deleteRate: (merchantId: number, rateId: number) =>
    http.delete(`/api/withdraw/merchants/${merchantId}/rates/${rateId}`),

  getProductChannels: (merchantId: number, productId: number) =>
    http.get<MerchantProductChannel[], MerchantProductChannel[]>(
      `/api/withdraw/merchants/${merchantId}/products/${productId}/channels`,
    ),

  setProductChannel: (merchantId: number, productId: number, data: MerchantProductChannelForm) =>
    http.post(`/api/withdraw/merchants/${merchantId}/products/${productId}/channels`, data),

  importProductChannelsFromGroup: (merchantId: number, productId: number, data: MerchantProductChannelImportFromGroupReq) =>
    http.post<MerchantProductChannelImportFromGroupResp, MerchantProductChannelImportFromGroupResp>(
      `/api/withdraw/merchants/${merchantId}/products/${productId}/channels/import-from-group`,
      data,
    ),

  deleteProductChannel: (merchantId: number, productId: number, channelId: number) =>
    http.delete(`/api/withdraw/merchants/${merchantId}/products/${productId}/channels/${channelId}`),

  adjustBalance: (id: number, data: MerchantBalanceAdjustReq) =>
    http.post<MerchantBalanceAdjustResp, MerchantBalanceAdjustResp>(`/api/withdraw/merchants/${id}/adjust-balance`, data),

  getApiInfo: (id: number) =>
    http.get<WithdrawMerchantApiInfo, WithdrawMerchantApiInfo>(`/api/withdraw/merchants/${id}/api-info`),

  resetSecretKey: (id: number) =>
    http.post<{ secretKey: string }, { secretKey: string }>(
      `/api/withdraw/merchants/${id}/reset-secret-key`,
      undefined,
      { skipErrorToast: true },
    ),
}

/** @deprecated 旧路径，已拆分为 payMerchantApi / withdrawMerchantApi */
export const merchantApi = payMerchantApi
