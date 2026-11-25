import http from './http'
import type { DashboardOverview, RealtimeMerchant, RealtimeSupplier } from '@/types'

export const realtimeApi = {
  getOverview: (skipErrorToast = false) =>
    http.get<DashboardOverview, DashboardOverview>('/api/realtime/overview', { skipErrorToast }),

  getMerchants: (keyword?: string) =>
    http.get<RealtimeMerchant[], RealtimeMerchant[]>('/api/realtime/merchants', {
      params: keyword ? { keyword } : undefined,
    }),

  getSuppliers: (keyword?: string) =>
    http.get<RealtimeSupplier[], RealtimeSupplier[]>('/api/realtime/suppliers', {
      params: keyword ? { keyword } : undefined,
    }),
}
