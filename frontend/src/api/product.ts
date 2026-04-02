import http from './http'
import type { PageResp, Product, ProductForm, ProductQuery, ProductOption } from '@/types'

export const payProductApi = {
  getOptions: () =>
    http.get<ProductOption[], ProductOption[]>('/api/pay/products/options'),

  getList: (params: ProductQuery) =>
    http.get<PageResp<Product>, PageResp<Product>>('/api/pay/products', { params }),

  getDetail: (id: number) =>
    http.get<Product, Product>(`/api/pay/products/${id}`),

  save: (data: ProductForm) =>
    http.post<Product, Product>('/api/pay/products', data),

  updateStatus: (id: number, data: { status: number }) =>
    http.put(`/api/pay/products/${id}/status`, data),

  delete: (id: number) =>
    http.delete(`/api/pay/products/${id}`),
}

export const withdrawProductApi = {
  getOptions: () =>
    http.get<ProductOption[], ProductOption[]>('/api/withdraw/products/options'),

  getList: (params: ProductQuery) =>
    http.get<PageResp<Product>, PageResp<Product>>('/api/withdraw/products', { params }),

  getDetail: (id: number) =>
    http.get<Product, Product>(`/api/withdraw/products/${id}`),

  save: (data: ProductForm) =>
    http.post<Product, Product>('/api/withdraw/products', data),

  updateStatus: (id: number, data: { status: number }) =>
    http.put(`/api/withdraw/products/${id}/status`, data),

  delete: (id: number) =>
    http.delete(`/api/withdraw/products/${id}`),
}

/** @deprecated 旧路径，已拆分为 payProductApi / withdrawProductApi */
export const productApi = payProductApi
