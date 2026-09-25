import http from './http'
import type { Tenant, TenantForm, TenantQuery, PageResp } from '@/types'

export const platformApi = {
  getTenants: (params?: TenantQuery) =>
    http.get<PageResp<Tenant>, PageResp<Tenant>>('/api/platform/tenants', { params }),

  saveTenant: (data: TenantForm) =>
    http.post<Tenant, Tenant>('/api/platform/tenants', data),

  updateStatus: (id: number, status: number) =>
    http.put<void, void>(`/api/platform/tenants/${id}/status`, { status }),

  deleteTenant: (id: number) =>
    http.delete<void, void>(`/api/platform/tenants/${id}`),
}
