import http from './http'
import type { AnalyticsItem } from '@/types'

export interface AnalyticsQuery {
  startAt?: string
  endAt?: string
  isTest?: number
}

export const analyticsApi = {
  byProducts: (params?: AnalyticsQuery) =>
    http.get<AnalyticsItem[], AnalyticsItem[]>('/api/analytics/pay/products', { params }),

  byMerchants: (params?: AnalyticsQuery) =>
    http.get<AnalyticsItem[], AnalyticsItem[]>('/api/analytics/pay/merchants', { params }),

  bySuppliers: (params?: AnalyticsQuery) =>
    http.get<AnalyticsItem[], AnalyticsItem[]>('/api/analytics/pay/suppliers', { params }),

  byChannels: (params?: AnalyticsQuery) =>
    http.get<AnalyticsItem[], AnalyticsItem[]>('/api/analytics/pay/channels', { params }),
}
