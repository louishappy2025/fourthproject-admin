import http from './http'
import { downloadExcelExport, toExportParams } from '@/utils/download'
import type { AnalyticsItem, PayDailyQuery, PayDailyResp } from '@/types'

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

  withdrawByProducts: (params?: AnalyticsQuery) =>
    http.get<AnalyticsItem[], AnalyticsItem[]>('/api/analytics/withdraw/products', { params }),

  withdrawByMerchants: (params?: AnalyticsQuery) =>
    http.get<AnalyticsItem[], AnalyticsItem[]>('/api/analytics/withdraw/merchants', { params }),

  withdrawBySuppliers: (params?: AnalyticsQuery) =>
    http.get<AnalyticsItem[], AnalyticsItem[]>('/api/analytics/withdraw/suppliers', { params }),

  withdrawByChannels: (params?: AnalyticsQuery) =>
    http.get<AnalyticsItem[], AnalyticsItem[]>('/api/analytics/withdraw/channels', { params }),

  platformDaily: (params?: PayDailyQuery) =>
    http.get<PayDailyResp, PayDailyResp>('/api/analytics/pay/platform-daily', { params }),
  exportPlatformDaily: (params?: PayDailyQuery) =>
    downloadExcelExport('/api/analytics/pay/platform-daily/export', toExportParams(params ?? {}), '代收平台日报.xlsx'),

  merchantDaily: (params?: PayDailyQuery) =>
    http.get<PayDailyResp, PayDailyResp>('/api/analytics/pay/merchant-daily', { params }),
  exportMerchantDaily: (params?: PayDailyQuery) =>
    downloadExcelExport('/api/analytics/pay/merchant-daily/export', toExportParams(params ?? {}), '代收商户日报.xlsx'),

  channelDaily: (params?: PayDailyQuery) =>
    http.get<PayDailyResp, PayDailyResp>('/api/analytics/pay/channel-daily', { params }),
  exportChannelDaily: (params?: PayDailyQuery) =>
    downloadExcelExport('/api/analytics/pay/channel-daily/export', toExportParams(params ?? {}), '代收通道日报.xlsx'),

  productDaily: (params?: PayDailyQuery) =>
    http.get<PayDailyResp, PayDailyResp>('/api/analytics/pay/product-daily', { params }),
  exportProductDaily: (params?: PayDailyQuery) =>
    downloadExcelExport('/api/analytics/pay/product-daily/export', toExportParams(params ?? {}), '代收产品日报.xlsx'),

  agentDaily: (params?: PayDailyQuery) =>
    http.get<PayDailyResp, PayDailyResp>('/api/analytics/pay/agent-daily', { params }),
  exportAgentDaily: (params?: PayDailyQuery) =>
    downloadExcelExport('/api/analytics/pay/agent-daily/export', toExportParams(params ?? {}), '代收代理日报.xlsx'),

  merchantProductDaily: (params?: PayDailyQuery) =>
    http.get<PayDailyResp, PayDailyResp>('/api/analytics/pay/merchant-product-daily', { params }),
  exportMerchantProductDaily: (params?: PayDailyQuery) =>
    downloadExcelExport('/api/analytics/pay/merchant-product-daily/export', toExportParams(params ?? {}), '代收商户产品日报.xlsx'),
}
