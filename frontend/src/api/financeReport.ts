import http from './http'
import { downloadExcelExport, toExportParams } from '@/utils/download'
import type { FinanceReportRow, FinanceReportQuery } from '@/types'

export const financeReportApi = {
  getChannelReport: (params?: FinanceReportQuery) =>
    http.get<FinanceReportRow[], FinanceReportRow[]>('/api/finance/reports/channels', { params }),

  exportChannelReport: (params?: FinanceReportQuery) =>
    downloadExcelExport('/api/finance/reports/channels/export', toExportParams(params ?? {}), '通道报表.xlsx'),

  getMerchantReport: (params?: FinanceReportQuery) =>
    http.get<FinanceReportRow[], FinanceReportRow[]>('/api/finance/reports/merchants', { params }),

  exportMerchantReport: (params?: FinanceReportQuery) =>
    downloadExcelExport('/api/finance/reports/merchants/export', toExportParams(params ?? {}), '商户报表.xlsx'),

  getAgentReport: (params?: FinanceReportQuery) =>
    http.get<FinanceReportRow[], FinanceReportRow[]>('/api/finance/reports/agents', { params }),

  exportAgentReport: (params?: FinanceReportQuery) =>
    downloadExcelExport('/api/finance/reports/agents/export', toExportParams(params ?? {}), '代理报表.xlsx'),
}
