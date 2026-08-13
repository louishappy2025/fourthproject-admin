import http from './http'
import type {
  PageResp,
  Merchant,
  MerchantForm,
  MerchantQuery,
  MerchantRate,
  MerchantRateForm,
  MerchantProductChannel,
  MerchantProductChannelForm,
  PayMerchantChannelBinding,
  PayMerchantChannelBindForm,
  PayMerchantChannelRateForm,
  MerchantBalanceAdjustReq,
  MerchantBalanceAdjustResp,
  MerchantOption,
  OptionsQuery,
  WithdrawMerchantApiInfo,
} from '@/types'

export const payMerchantApi = {
  getOptions: (params?: OptionsQuery) =>
    http.get<MerchantOption[], MerchantOption[]>('/api/pay/merchants/options', { params }),

  getList: (params: MerchantQuery) =>
    http.get<PageResp<Merchant>, PageResp<Merchant>>('/api/pay/merchants', { params }),

  getDetail: (id: number) =>
    http.get<Merchant, Merchant>(`/api/pay/merchants/${id}`),

  create: (data: MerchantForm) =>
    http.post<Merchant, Merchant>('/api/pay/merchants', data),

  update: (id: number, data: MerchantForm) =>
    http.put<Merchant, Merchant>(`/api/pay/merchants/${id}`, data),

  updateStatus: (id: number, data: { status: number; orderEnabled: number; realtimeEnabled: number }) =>
    http.put(`/api/pay/merchants/${id}/status`, data),

  delete: (id: number) =>
    http.delete(`/api/pay/merchants/${id}`),

  getRates: (id: number) =>
    http.get<MerchantRate[], MerchantRate[]>(`/api/pay/merchants/${id}/rates`),

  setRate: (id: number, data: MerchantRateForm) =>
    http.post(`/api/pay/merchants/${id}/rate`, data),

  deleteRate: (merchantId: number, rateId: number) =>
    http.delete(`/api/pay/merchants/${merchantId}/rates/${rateId}`),

  getProductChannels: (merchantId: number, productId: number) =>
    http.get<MerchantProductChannel[], MerchantProductChannel[]>(
      `/api/pay/merchants/${merchantId}/products/${productId}/channels`,
    ),

  setProductChannel: (merchantId: number, productId: number, data: MerchantProductChannelForm) =>
    http.post(`/api/pay/merchants/${merchantId}/products/${productId}/channels`, data),

  deleteProductChannel: (merchantId: number, productId: number, channelId: number) =>
    http.delete(`/api/pay/merchants/${merchantId}/products/${productId}/channels/${channelId}`),

  getChannels: (merchantId: number) =>
    http.get<PayMerchantChannelBinding[], PayMerchantChannelBinding[]>(
      `/api/pay/merchants/${merchantId}/channels`,
    ),

  bindChannel: (merchantId: number, data: PayMerchantChannelBindForm) =>
    http.post<PayMerchantChannelBinding, PayMerchantChannelBinding>(
      `/api/pay/merchants/${merchantId}/channels/bind`,
      data,
    ),

  unbindChannel: (merchantId: number, channelId: number) =>
    http.post(`/api/pay/merchants/${merchantId}/channels/unbind`, { channelId }),

  bindAllChannels: (merchantId: number) =>
    http.post(`/api/pay/merchants/${merchantId}/channels/bind-all`),

  unbindAllChannels: (merchantId: number) =>
    http.post(`/api/pay/merchants/${merchantId}/channels/unbind-all`),

  updateChannelRate: (merchantId: number, channelId: number, data: PayMerchantChannelRateForm) =>
    http.put(`/api/pay/merchants/${merchantId}/channels/${channelId}/rate`, data),

  adjustBalance: (id: number, data: MerchantBalanceAdjustReq) =>
    http.post<MerchantBalanceAdjustResp, MerchantBalanceAdjustResp>(`/api/pay/merchants/${id}/adjust-balance`, data),
}

export const withdrawMerchantApi = {
  getOptions: (params?: OptionsQuery) =>
    http.get<MerchantOption[], MerchantOption[]>('/api/withdraw/merchants/options', { params }),

  getList: (params: MerchantQuery) =>
    http.get<PageResp<Merchant>, PageResp<Merchant>>('/api/withdraw/merchants', { params }),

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

  deleteProductChannel: (merchantId: number, productId: number, channelId: number) =>
    http.delete(`/api/withdraw/merchants/${merchantId}/products/${productId}/channels/${channelId}`),

  adjustBalance: (id: number, data: MerchantBalanceAdjustReq) =>
    http.post<MerchantBalanceAdjustResp, MerchantBalanceAdjustResp>(`/api/withdraw/merchants/${id}/adjust-balance`, data),

  getApiInfo: (id: number) =>
    http.get<WithdrawMerchantApiInfo, WithdrawMerchantApiInfo>(`/api/withdraw/merchants/${id}/api-info`),
}

/** @deprecated 旧路径，已拆分为 payMerchantApi / withdrawMerchantApi */
export const merchantApi = payMerchantApi
