import http from './http'
import { downloadExcelExport, toExportParams } from '@/utils/download'
import type {
  PageResp, SystemBill, CustomerBill, LedgerTransaction, LedgerQuery, LedgerAdjustment, LedgerPrepay,
  LedgerOwnerOption, BillGenerateSystemReq, BillGenerateCustomerReq,
} from '@/types'

export const billApi = {
  getSystemBill: (params: { billDate: string }) =>
    http.get<SystemBill, SystemBill>('/api/bills/system', { params }),

  getCustomerBill: (params: { billDate: string; customerType?: string }) =>
    http.get<CustomerBill[], CustomerBill[]>('/api/bills/customer', { params }),

  generateSystemBill: (data: BillGenerateSystemReq) =>
    http.post<SystemBill, SystemBill>('/api/bills/system/generate', data),

  generateCustomerBill: (data: BillGenerateCustomerReq) =>
    http.post<CustomerBill[], CustomerBill[]>('/api/bills/customer/generate', data),

  getLedgerTransactions: (params: LedgerQuery) =>
    http.get<PageResp<LedgerTransaction>, PageResp<LedgerTransaction>>('/api/ledger/transactions', { params }),

  getLedgerAdjustments: (params: LedgerQuery) =>
    http.get<PageResp<LedgerAdjustment>, PageResp<LedgerAdjustment>>('/api/ledger/adjustments', { params }),

  getLedgerPrepay: (params: LedgerQuery) =>
    http.get<PageResp<LedgerPrepay>, PageResp<LedgerPrepay>>('/api/ledger/prepay', { params }),

  /** 所有者搜索联想（需先选 ownerType）；platform 返回 [{id:null,name:"平台"}] */
  getOwnerOptions: (params: { ownerType: string; keyword?: string }) =>
    http.get<LedgerOwnerOption[], LedgerOwnerOption[]>('/api/ledger/owner-options', { params }),

  exportLedgerTransactions: (params: LedgerQuery) =>
    downloadExcelExport('/api/ledger/transactions/export', toExportParams(params), '账本流水.xlsx'),

  exportLedgerAdjustments: (params: LedgerQuery) =>
    downloadExcelExport('/api/ledger/adjustments/export', toExportParams(params), '调账流水.xlsx'),

  exportLedgerPrepay: (params: LedgerQuery) =>
    downloadExcelExport('/api/ledger/prepay/export', toExportParams(params), '预付流水.xlsx'),
}
