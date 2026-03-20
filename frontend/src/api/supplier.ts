import http from './http'
import type { PageResp, Supplier, SupplierForm, SupplierQuery } from '@/types'

export const supplierApi = {
  getList: (params: SupplierQuery) =>
    http.get<PageResp<Supplier>, PageResp<Supplier>>('/api/suppliers', { params }),

  getDetail: (id: number) =>
    http.get<Supplier, Supplier>(`/api/suppliers/${id}`),

  save: (data: SupplierForm) =>
    http.post<Supplier, Supplier>('/api/suppliers', data),

  updateStatus: (id: number, data: { status: number }) =>
    http.put(`/api/suppliers/${id}/status`, data),

  delete: (id: number) =>
    http.delete(`/api/suppliers/${id}`),
}
