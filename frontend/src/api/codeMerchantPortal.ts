import http from './http'
import type {
  CodeMerchantAccount,
  CodeMerchantAccountForm,
  CodeMerchantLedgerEntry,
  CodeMerchantLedgerQuery,
  CodeMerchantOrder,
  CodeMerchantOrderQuery,
  CodeMerchantPortalMe,
  CodeQrUploadResult,
  PageResp,
} from '@/types'

export const codeMerchantPortalApi = {
  me: () =>
    http.get<CodeMerchantPortalMe, CodeMerchantPortalMe>('/api/code-merchant-portal/auth/me'),

  listAccounts: (codeType?: string) =>
    http.get<CodeMerchantAccount[], CodeMerchantAccount[]>('/api/code-merchant-portal/accounts', {
      params: codeType ? { codeType } : undefined,
    }),

  createAccount: (data: CodeMerchantAccountForm) =>
    http.post<CodeMerchantAccount, CodeMerchantAccount>('/api/code-merchant-portal/accounts', data),

  updateAccount: (id: number, data: CodeMerchantAccountForm) =>
    http.put<CodeMerchantAccount, CodeMerchantAccount>(`/api/code-merchant-portal/accounts/${id}`, data),

  updateAcceptStatus: (id: number, acceptStatus: number) =>
    http.put(`/api/code-merchant-portal/accounts/${id}/accept-status`, { acceptStatus }),

  deleteAccount: (id: number) =>
    http.delete(`/api/code-merchant-portal/accounts/${id}`),

  uploadQrImage: (file: File) => {
    const data = new FormData()
    data.append('file', file)
    return http.post<CodeQrUploadResult, CodeQrUploadResult>('/api/code-merchant-portal/accounts/qr-images', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  parseQrImage: (file: File) => {
    const data = new FormData()
    data.append('file', file)
    return http.post<{ qrLink: string }, { qrLink: string }>('/api/code-merchant-portal/accounts/qr-parse', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  getQrImage: (imageId: number) =>
    http.get<Blob, Blob>(`/api/code-merchant-portal/accounts/qr-images/${imageId}`, { responseType: 'blob' }),

  listOrders: (params: CodeMerchantOrderQuery) =>
    http.get<PageResp<CodeMerchantOrder>, PageResp<CodeMerchantOrder>>('/api/code-merchant-portal/orders', { params }),

  confirmOrder: (payOrderNo: string) =>
    http.post(`/api/code-merchant-portal/orders/${payOrderNo}/confirm`),

  listLedger: (params: CodeMerchantLedgerQuery) =>
    http.get<PageResp<CodeMerchantLedgerEntry>, PageResp<CodeMerchantLedgerEntry>>('/api/code-merchant-portal/ledger', { params }),
}
