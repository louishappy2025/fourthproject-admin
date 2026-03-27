import http from './http'
import type { RealtimeMerchant, RealtimeSupplier } from '@/types'

export const realtimeApi = {
  getMerchants: () =>
    http.get<RealtimeMerchant[], RealtimeMerchant[]>('/api/realtime/merchants'),

  getSuppliers: () =>
    http.get<RealtimeSupplier[], RealtimeSupplier[]>('/api/realtime/suppliers'),
}
