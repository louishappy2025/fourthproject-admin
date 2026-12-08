import http from './http'
import type {
  PageResp, Channel, ChannelForm, ChannelQuery, ChannelProduct, ChannelOption, OptionsQuery,
  ChannelTestOrderForm, ChannelTestOrderResult, ChannelBatchAffectResp, ChannelAutoCutConfig,
  UpstreamPayOrderPage,
} from '@/types'

export const payChannelApi = {
  getOptions: (params?: OptionsQuery) =>
    http.get<ChannelOption[], ChannelOption[]>('/api/pay/channels/options', { params }),

  getList: (params: ChannelQuery) =>
    http.get<PageResp<Channel>, PageResp<Channel>>('/api/pay/channels', { params }),

  getDetail: (id: number) =>
    http.get<Channel, Channel>(`/api/pay/channels/${id}`),

  create: (data: ChannelForm) =>
    http.post<Channel, Channel>('/api/pay/channels', data),

  update: (id: number, data: ChannelForm) =>
    http.put<Channel, Channel>(`/api/pay/channels/${id}`, data),

  updateStatus: (id: number, data: { status: number }) =>
    http.put(`/api/pay/channels/${id}/status`, data),

  updatePriority: (id: number, data: { priorityStatus: number }) =>
    http.put(`/api/pay/channels/${id}/priority`, data),

  delete: (id: number) =>
    http.delete(`/api/pay/channels/${id}`),

  getProducts: (id: number) =>
    http.get<ChannelProduct[], ChannelProduct[]>(`/api/pay/channels/${id}/products`),

  linkProduct: (id: number, data: { productId: number }) =>
    http.post<ChannelProduct, ChannelProduct>(`/api/pay/channels/${id}/products`, data),

  unlinkProduct: (id: number, productId: number) =>
    http.delete(`/api/pay/channels/${id}/products/${productId}`),

  testOrder: (id: number, data?: ChannelTestOrderForm) =>
    http.post<ChannelTestOrderResult, ChannelTestOrderResult>(`/api/pay/channels/${id}/test-order`, data ?? {}),

  listUpstreamOrders: (
    id: number,
    params: { startAt: string; endAt: string; current?: number; size?: number },
  ) =>
    http.get<UpstreamPayOrderPage, UpstreamPayOrderPage>(
      `/api/pay/channels/${id}/upstream-orders`,
      { params },
    ),

  closeAll: () =>
    http.put<ChannelBatchAffectResp, ChannelBatchAffectResp>('/api/pay/channels/close-all'),

  reopenRecent: () =>
    http.put<ChannelBatchAffectResp, ChannelBatchAffectResp>('/api/pay/channels/reopen-recent'),

  getAutoCutConfig: () =>
    http.get<ChannelAutoCutConfig, ChannelAutoCutConfig>('/api/pay/channels/auto-cut-config'),

  setAutoCutConfig: (data: ChannelAutoCutConfig) =>
    http.put<ChannelAutoCutConfig, ChannelAutoCutConfig>('/api/pay/channels/auto-cut-config', data),
}

export const withdrawChannelApi = {
  getOptions: (params?: OptionsQuery) =>
    http.get<ChannelOption[], ChannelOption[]>('/api/withdraw/channels/options', { params }),

  getList: (params: ChannelQuery) =>
    http.get<PageResp<Channel>, PageResp<Channel>>('/api/withdraw/channels', { params }),

  getDetail: (id: number) =>
    http.get<Channel, Channel>(`/api/withdraw/channels/${id}`),

  create: (data: ChannelForm) =>
    http.post<Channel, Channel>('/api/withdraw/channels', data),

  update: (id: number, data: ChannelForm) =>
    http.put<Channel, Channel>(`/api/withdraw/channels/${id}`, data),

  updateStatus: (id: number, data: { status: number }) =>
    http.put(`/api/withdraw/channels/${id}/status`, data),

  updatePriority: (id: number, data: { priorityStatus: number }) =>
    http.put(`/api/withdraw/channels/${id}/priority`, data),

  delete: (id: number) =>
    http.delete(`/api/withdraw/channels/${id}`),

  getProducts: (id: number) =>
    http.get<ChannelProduct[], ChannelProduct[]>(`/api/withdraw/channels/${id}/products`),

  linkProduct: (id: number, data: { productId: number }) =>
    http.post<ChannelProduct, ChannelProduct>(`/api/withdraw/channels/${id}/products`, data),

  unlinkProduct: (id: number, productId: number) =>
    http.delete(`/api/withdraw/channels/${id}/products/${productId}`),
}

/** @deprecated 旧路径，已拆分为 payChannelApi / withdrawChannelApi */
export const channelApi = payChannelApi
