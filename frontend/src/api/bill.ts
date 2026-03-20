import http from './http'
import type { PageResp, SystemBill, CustomerBill, LedgerTransaction, LedgerQuery, LedgerAdjustment, LedgerPrepay } from '@/types'

export const billApi = {
  getSystemBill: (params: { date: string }) =>
    http.get<SystemBill, SystemBill>('/api/bills/system', { params }),

  getCustomerBill: (params: { merchantId?: number; date: string }) =>
    http.get<CustomerBill[], CustomerBill[]>('/api/bills/customer', { params }),

  getLedgerTransactions: (params: LedgerQuery) =>
    http.get<PageResp<LedgerTransaction>, PageResp<LedgerTransaction>>('/api/ledger/transactions', { params }),

  getLedgerAdjustments: (params: LedgerQuery) =>
    http.get<PageResp<LedgerAdjustment>, PageResp<LedgerAdjustment>>('/api/ledger/adjustments', { params }),

  getLedgerPrepay: (params: LedgerQuery) =>
    http.get<PageResp<LedgerPrepay>, PageResp<LedgerPrepay>>('/api/ledger/prepay', { params }),
}
