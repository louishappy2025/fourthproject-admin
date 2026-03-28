import http from './http'
import type {
  PageResp, SystemBill, CustomerBill, LedgerTransaction, LedgerQuery, LedgerAdjustment, LedgerPrepay,
  BillGenerateSystemReq, BillGenerateCustomerReq,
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
}
