import http from './http'
import type { CashierApiLine, CashierImageLine, CashierImageLineForm, CashierLine, CashierLineForm, CashierLineStatRange } from '@/types'

export const cashierLineApi = {
  list: (range: CashierLineStatRange = 'today') =>
    http.get<CashierLine[], CashierLine[]>('/api/pay/cashier-lines', { params: { range } }),

  options: () =>
    http.get<CashierLine[], CashierLine[]>('/api/pay/cashier-lines/options'),

  create: (data: CashierLineForm) =>
    http.post<CashierLine, CashierLine>('/api/pay/cashier-lines', data),

  update: (id: number, data: CashierLineForm) =>
    http.put<CashierLine, CashierLine>(`/api/pay/cashier-lines/${id}`, data),

  delete: (id: number) =>
    http.delete(`/api/pay/cashier-lines/${id}`),

  setDefault: (id: number) =>
    http.post<CashierLine, CashierLine>(`/api/pay/cashier-lines/${id}/set-default`),

  /** lineId 为 null 时清除线路，这些商户的新订单改用系统收银台域名 */
  assign: (lineId: number | null, merchantIds: number[]) =>
    http.post<{ updated: number }, { updated: number }>('/api/pay/cashier-lines/assign', { lineId, merchantIds }),

  /** lineId 为 null 时清除线路，这些码商的拉单测试改用系统收银台域名 */
  assignCodeMerchants: (lineId: number | null, codeMerchantIds: number[]) =>
    http.post<{ updated: number }, { updated: number }>('/api/pay/cashier-lines/assign-code-merchants', { lineId, codeMerchantIds }),
}

export const cashierApiLineApi = {
  list: (range: CashierLineStatRange = 'today') =>
    http.get<CashierApiLine[], CashierApiLine[]>('/api/pay/cashier-api-lines', { params: { range } }),

  create: (data: CashierLineForm) =>
    http.post<CashierApiLine, CashierApiLine>('/api/pay/cashier-api-lines', data),

  update: (id: number, data: CashierLineForm) =>
    http.put<CashierApiLine, CashierApiLine>(`/api/pay/cashier-api-lines/${id}`, data),

  delete: (id: number) =>
    http.delete(`/api/pay/cashier-api-lines/${id}`),
}

export const cashierImageLineApi = {
  list: (lineType?: number) =>
    http.get<CashierImageLine[], CashierImageLine[]>('/api/pay/cashier-image-lines', {
      params: lineType == null ? undefined : { lineType },
    }),

  create: (data: CashierImageLineForm) =>
    http.post<CashierImageLine, CashierImageLine>('/api/pay/cashier-image-lines', data),

  update: (id: number, data: CashierImageLineForm) =>
    http.put<CashierImageLine, CashierImageLine>(`/api/pay/cashier-image-lines/${id}`, data),

  delete: (id: number) =>
    http.delete(`/api/pay/cashier-image-lines/${id}`),
}
