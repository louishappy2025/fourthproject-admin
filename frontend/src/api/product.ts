import http from './http'
import type { PageResp, Product, ProductForm, ProductQuery } from '@/types'

export const productApi = {
  getList: (params: ProductQuery) =>
    http.get<PageResp<Product>, PageResp<Product>>('/api/products', { params }),

  getDetail: (id: number) =>
    http.get<Product, Product>(`/api/products/${id}`),

  save: (data: ProductForm) =>
    http.post<Product, Product>('/api/products', data),

  updateStatus: (id: number, data: { status: number }) =>
    http.put(`/api/products/${id}/status`, data),

  delete: (id: number) =>
    http.delete(`/api/products/${id}`),
}
