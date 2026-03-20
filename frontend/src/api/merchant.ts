import http from './http'
import type { PageResp, Merchant, MerchantForm, MerchantQuery, MerchantRate, MerchantRateForm } from '@/types'

export const merchantApi = {
  getList: (params: MerchantQuery) =>
    http.get<PageResp<Merchant>, PageResp<Merchant>>('/api/merchants', { params }),

  getDetail: (id: number) =>
    http.get<Merchant, Merchant>(`/api/merchants/${id}`),

  save: (data: MerchantForm) =>
    http.post<Merchant, Merchant>('/api/merchants', data),

  updateStatus: (id: number, data: { status: number; orderEnabled: number; realtimeEnabled: number }) =>
    http.put(`/api/merchants/${id}/status`, data),

  delete: (id: number) =>
    http.delete(`/api/merchants/${id}`),

  getRates: (id: number) =>
    http.get<MerchantRate[], MerchantRate[]>(`/api/merchants/${id}/rates`),

  setRate: (id: number, data: MerchantRateForm) =>
    http.post(`/api/merchants/${id}/rate`, data),
}
