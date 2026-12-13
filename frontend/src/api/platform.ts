import http from './http'
import type { CashierCryptoStats, Tenant, TenantForm, TenantQuery, TenantRegionOptions, PageResp } from '@/types'

export const platformApi = {
  getTenants: (params?: TenantQuery) =>
    http.get<PageResp<Tenant>, PageResp<Tenant>>('/api/platform/tenants', { params }),

  getRegionOptions: () =>
    http.get<TenantRegionOptions, TenantRegionOptions>('/api/platform/tenants/region-options'),

  saveTenant: (data: TenantForm) =>
    http.post<Tenant, Tenant>('/api/platform/tenants', data),

  updateStatus: (id: number, status: number) =>
    http.put<void, void>(`/api/platform/tenants/${id}/status`, { status }),

  deleteTenant: (id: number) =>
    http.delete<void, void>(`/api/platform/tenants/${id}`),

  getCashierCryptoStats: (hours = 48) =>
    http.get<CashierCryptoStats, CashierCryptoStats>('/api/platform/cashier-crypto/stats', { params: { hours } }),
}
