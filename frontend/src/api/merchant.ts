import http from './http'
import type {
  PageResp,
  Merchant,
  MerchantForm,
  MerchantQuery,
  MerchantProduct,
  MerchantProductBindForm,
  MerchantBalanceAdjustReq,
  MerchantBalanceAdjustResp,
  MerchantOption,
} from '@/types'

export const payMerchantApi = {
  getOptions: () =>
    http.get<MerchantOption[], MerchantOption[]>('/api/pay/merchants/options'),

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

  getProducts: (id: number) =>
    http.get<MerchantProduct[], MerchantProduct[]>(`/api/pay/merchants/${id}/products`),

  bindProduct: (id: number, data: MerchantProductBindForm) =>
    http.post<MerchantProduct, MerchantProduct>(`/api/pay/merchants/${id}/product`, data),

  unbindProduct: (merchantId: number, bindingId: number) =>
    http.delete(`/api/pay/merchants/${merchantId}/products/${bindingId}`),

  adjustBalance: (id: number, data: MerchantBalanceAdjustReq) =>
    http.post<MerchantBalanceAdjustResp, MerchantBalanceAdjustResp>(`/api/pay/merchants/${id}/adjust-balance`, data),
}

export const withdrawMerchantApi = {
  getOptions: () =>
    http.get<MerchantOption[], MerchantOption[]>('/api/withdraw/merchants/options'),

  getList: (params: MerchantQuery) =>
    http.get<PageResp<Merchant>, PageResp<Merchant>>('/api/withdraw/merchants', { params }),

  getDetail: (id: number) =>
    http.get<Merchant, Merchant>(`/api/withdraw/merchants/${id}`),

  create: (data: MerchantForm) =>
    http.post<Merchant, Merchant>('/api/withdraw/merchants', data),

  update: (id: number, data: MerchantForm) =>
    http.put<Merchant, Merchant>(`/api/withdraw/merchants/${id}`, data),

  updateStatus: (id: number, data: { status: number; orderEnabled: number; realtimeEnabled: number }) =>
    http.put(`/api/withdraw/merchants/${id}/status`, data),

  delete: (id: number) =>
    http.delete(`/api/withdraw/merchants/${id}`),

  getProducts: (id: number) =>
    http.get<MerchantProduct[], MerchantProduct[]>(`/api/withdraw/merchants/${id}/products`),

  bindProduct: (id: number, data: MerchantProductBindForm) =>
    http.post<MerchantProduct, MerchantProduct>(`/api/withdraw/merchants/${id}/product`, data),

  unbindProduct: (merchantId: number, bindingId: number) =>
    http.delete(`/api/withdraw/merchants/${merchantId}/products/${bindingId}`),

  adjustBalance: (id: number, data: MerchantBalanceAdjustReq) =>
    http.post<MerchantBalanceAdjustResp, MerchantBalanceAdjustResp>(`/api/withdraw/merchants/${id}/adjust-balance`, data),
}

/** @deprecated 旧路径，已拆分为 payMerchantApi / withdrawMerchantApi */
export const merchantApi = payMerchantApi
