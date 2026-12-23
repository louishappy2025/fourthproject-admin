import http from './http'
import type {
  PageResp,
  Product,
  ProductForm,
  ProductQuery,
  ProductOption,
  CashierMatchStepOptions,
  OptionsQuery,
  ProductMerchantBindForm,
  ProductMerchantRate,
  ProductMerchantRateQuery,
  ProductMerchantRateUpdateForm,
  ProductMerchantRateBatchForm,
  ProductMerchantUnbindForm,
  WithdrawProductMerchantBindForm,
  WithdrawProductMerchantRate,
  WithdrawProductMerchantRateQuery,
} from '@/types'

export const payProductApi = {
  getOptions: (params?: OptionsQuery) =>
    http.get<ProductOption[], ProductOption[]>('/api/pay/products/options', { params }),

  getCashierMatchStepOptions: () =>
    http.get<CashierMatchStepOptions, CashierMatchStepOptions>('/api/pay/products/cashier-match-step-options'),

  getList: (params: ProductQuery) =>
    http.get<PageResp<Product>, PageResp<Product>>('/api/pay/products', { params }),

  getDetail: (id: number) =>
    http.get<Product, Product>(`/api/pay/products/${id}`),

  create: (data: ProductForm) =>
    http.post<Product, Product>('/api/pay/products', data),

  update: (id: number, data: ProductForm) =>
    http.put<Product, Product>(`/api/pay/products/${id}`, data),

  updateStatus: (id: number, data: { status: number }) =>
    http.put(`/api/pay/products/${id}/status`, data),

  delete: (id: number) =>
    http.delete(`/api/pay/products/${id}`),

  getMerchants: (productId: number, params?: ProductMerchantRateQuery) =>
    http.get<ProductMerchantRate[], ProductMerchantRate[]>(
      `/api/pay/products/${productId}/merchants`,
      { params },
    ),

  updateMerchantRate: (productId: number, merchantId: number, data: ProductMerchantRateUpdateForm) =>
    http.put(`/api/pay/products/${productId}/merchants/${merchantId}/rate`, data),

  unbindMerchant: (productId: number, merchantId: number) =>
    http.delete(`/api/pay/products/${productId}/merchants/${merchantId}`),

  batchMerchants: (productId: number, data: ProductMerchantRateBatchForm) =>
    http.post(`/api/pay/products/${productId}/merchants/batch`, data),

  bindMerchants: (productId: number, data: ProductMerchantBindForm) =>
    http.post(`/api/pay/products/${productId}/merchants/bind`, data),

  unbindMerchants: (productId: number, data: ProductMerchantUnbindForm) =>
    http.post(`/api/pay/products/${productId}/merchants/unbind`, data),

  bindAllMerchants: (productId: number) =>
    http.post(`/api/pay/products/${productId}/merchants/bind-all`),

  unbindAllMerchants: (productId: number) =>
    http.delete(`/api/pay/products/${productId}/merchants/unbind-all`),
}

export const withdrawProductApi = {
  getOptions: (params?: OptionsQuery) =>
    http.get<ProductOption[], ProductOption[]>('/api/withdraw/products/options', { params }),

  getList: (params: ProductQuery) =>
    http.get<PageResp<Product>, PageResp<Product>>('/api/withdraw/products', { params }),

  getDetail: (id: number) =>
    http.get<Product, Product>(`/api/withdraw/products/${id}`),

  create: (data: ProductForm) =>
    http.post<Product, Product>('/api/withdraw/products', data),

  update: (id: number, data: ProductForm) =>
    http.put<Product, Product>(`/api/withdraw/products/${id}`, data),

  updateStatus: (id: number, data: { status: number }) =>
    http.put(`/api/withdraw/products/${id}/status`, data),

  delete: (id: number) =>
    http.delete(`/api/withdraw/products/${id}`),

  getMerchants: (productId: number, params?: WithdrawProductMerchantRateQuery) =>
    http.get<WithdrawProductMerchantRate[], WithdrawProductMerchantRate[]>(
      `/api/withdraw/products/${productId}/merchants`,
      { params },
    ),

  bindMerchants: (productId: number, data: WithdrawProductMerchantBindForm) =>
    http.post(`/api/withdraw/products/${productId}/merchants/bind`, data),

  unbindMerchants: (productId: number, data: ProductMerchantUnbindForm) =>
    http.post(`/api/withdraw/products/${productId}/merchants/unbind`, data),
}

/** @deprecated 旧路径，已拆分为 payProductApi / withdrawProductApi */
export const productApi = payProductApi
