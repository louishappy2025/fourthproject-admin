import http from './http'
import type {
  CodeMerchantAccount,
  CodeMerchantAccountForm,
  CodeMerchantLedgerEntry,
  CodeMerchantLedgerQuery,
  CodeMerchantOrder,
  CodeMerchantOrderQuery,
  CodeMerchantPortalMe,
  PageResp,
} from '@/types'

export const codeMerchantPortalApi = {
  me: () =>
    http.get<CodeMerchantPortalMe, CodeMerchantPortalMe>('/api/code-merchant-portal/auth/me'),

  listAccounts: () =>
    http.get<CodeMerchantAccount[], CodeMerchantAccount[]>('/api/code-merchant-portal/accounts'),

  createAccount: (data: CodeMerchantAccountForm) =>
    http.post<CodeMerchantAccount, CodeMerchantAccount>('/api/code-merchant-portal/accounts', data),

  updateAccount: (id: number, data: CodeMerchantAccountForm) =>
    http.put<CodeMerchantAccount, CodeMerchantAccount>(`/api/code-merchant-portal/accounts/${id}`, data),

  updateAcceptStatus: (id: number, acceptStatus: number) =>
    http.put(`/api/code-merchant-portal/accounts/${id}/accept-status`, { acceptStatus }),

  deleteAccount: (id: number) =>
    http.delete(`/api/code-merchant-portal/accounts/${id}`),

  listOrders: (params: CodeMerchantOrderQuery) =>
    http.get<PageResp<CodeMerchantOrder>, PageResp<CodeMerchantOrder>>('/api/code-merchant-portal/orders', { params }),

  confirmOrder: (payOrderNo: string) =>
    http.post(`/api/code-merchant-portal/orders/${payOrderNo}/confirm`),

  listLedger: (params: CodeMerchantLedgerQuery) =>
    http.get<PageResp<CodeMerchantLedgerEntry>, PageResp<CodeMerchantLedgerEntry>>('/api/code-merchant-portal/ledger', { params }),
}
