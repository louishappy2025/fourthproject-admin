import http from './http'
import { downloadExcelExport, toExportParams } from '@/utils/download'
import type {
  PageResp, Supplier, SupplierForm, SupplierQuery, WithdrawSupplier, WithdrawSupplierForm,
  WithdrawSupplierQuery, SupplierOption, CallbackTypeOption, OptionsQuery, SettleTimeConfig, PayEntityStats,
} from '@/types'

export const paySupplierApi = {
  getOptions: (params?: OptionsQuery) =>
    http.get<SupplierOption[], SupplierOption[]>('/api/pay/suppliers/options', { params }),

  getCallbackTypes: () =>
    http.get<CallbackTypeOption[], CallbackTypeOption[]>('/api/pay/suppliers/callback-types'),

  updateSecretKey: (id: number, data: { secretKey: string; googleCode?: string }) =>
    http.put(`/api/pay/suppliers/${id}/secret-key`, data),

  syncBalance: (id: number) =>
    http.post<number, number>(`/api/pay/suppliers/${id}/sync-balance`),

  /** 调整 prepayCny（预付），返回供应商完整信息 */
  adjustBalance: (id: number, data: { amount: number; remark?: string }) =>
    http.post<Supplier, Supplier>(`/api/pay/suppliers/${id}/adjust-balance`, data),

  settle: (id: number) =>
    http.post<Supplier, Supplier>(`/api/pay/suppliers/${id}/settle`),

  getStats: (params?: Pick<SupplierQuery, 'supplierName' | 'status'>) =>
    http.get<PayEntityStats, PayEntityStats>('/api/pay/suppliers/stats', { params }),

  exportList: (params: SupplierQuery) =>
    downloadExcelExport('/api/pay/suppliers/export', toExportParams(params), '代收供应商.xlsx'),

  settleAll: () =>
    http.post<number, number>('/api/pay/suppliers/settle-all'),

  getSettleConfig: (id: number) =>
    http.get<unknown, unknown>(`/api/pay/suppliers/${id}/settle-config`),

  setSettleConfig: (id: number, data: SettleTimeConfig) =>
    http.put(`/api/pay/suppliers/${id}/settle-config`, data),

  getAutoSettleConfig: () =>
    http.get<unknown, unknown>('/api/pay/suppliers/auto-settle-config'),

  setAutoSettleConfig: (data: SettleTimeConfig) =>
    http.put('/api/pay/suppliers/auto-settle-config', data),

  getList: (params: SupplierQuery) =>
    http.get<PageResp<Supplier>, PageResp<Supplier>>('/api/pay/suppliers', { params }),

  getDetail: (id: number) =>
    http.get<Supplier, Supplier>(`/api/pay/suppliers/${id}`),

  create: (data: SupplierForm) =>
    http.post<Supplier, Supplier>('/api/pay/suppliers', data),

  update: (id: number, data: SupplierForm) =>
    http.put<Supplier, Supplier>(`/api/pay/suppliers/${id}`, data),

  updateStatus: (id: number, data: { status: number }) =>
    http.put(`/api/pay/suppliers/${id}/status`, data),

  delete: (id: number) =>
    http.delete(`/api/pay/suppliers/${id}`),
}

export const withdrawSupplierApi = {
  getOptions: (params?: OptionsQuery) =>
    http.get<SupplierOption[], SupplierOption[]>('/api/withdraw/suppliers/options', { params }),

  getCallbackTypes: () =>
    http.get<CallbackTypeOption[], CallbackTypeOption[]>('/api/withdraw/suppliers/callback-types'),

  updateSecretKey: (id: number, data: { secretKey: string; googleCode?: string }) =>
    http.put(`/api/withdraw/suppliers/${id}/secret-key`, data),

  syncBalance: (id: number) =>
    http.post<number, number>(`/api/withdraw/suppliers/${id}/sync-balance`),

  getList: (params: WithdrawSupplierQuery) =>
    http.get<PageResp<WithdrawSupplier>, PageResp<WithdrawSupplier>>('/api/withdraw/suppliers', { params }),

  getDetail: (id: number) =>
    http.get<WithdrawSupplier, WithdrawSupplier>(`/api/withdraw/suppliers/${id}`),

  create: (data: WithdrawSupplierForm) =>
    http.post<WithdrawSupplier, WithdrawSupplier>('/api/withdraw/suppliers', data),

  update: (id: number, data: WithdrawSupplierForm) =>
    http.put<WithdrawSupplier, WithdrawSupplier>(`/api/withdraw/suppliers/${id}`, data),

  updateStatus: (id: number, data: { status: number }) =>
    http.put(`/api/withdraw/suppliers/${id}/status`, data),

  delete: (id: number) =>
    http.delete(`/api/withdraw/suppliers/${id}`),
}

/** @deprecated 旧路径，已拆分为 paySupplierApi / withdrawSupplierApi */
export const supplierApi = paySupplierApi
