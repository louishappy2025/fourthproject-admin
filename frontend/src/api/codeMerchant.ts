import http from './http'
import type { CodeAccountTestOrderResult, CodeMerchant, CodeMerchantAccount, CodeMerchantForm, CodeMerchantQuery, PageResp } from '@/types'

export const codeMerchantApi = {
  getList: (params: CodeMerchantQuery) =>
    http.get<PageResp<CodeMerchant>, PageResp<CodeMerchant>>('/api/code-merchants', { params }),

  getDetail: (id: number) =>
    http.get<CodeMerchant, CodeMerchant>(`/api/code-merchants/${id}`),

  getAccounts: (id: number, codeType?: string) =>
    http.get<CodeMerchantAccount[], CodeMerchantAccount[]>(`/api/code-merchants/${id}/accounts`, {
      params: codeType ? { codeType } : undefined,
    }),

  getQrImage: (id: number, imageId: number) =>
    http.get<Blob, Blob>(`/api/code-merchants/${id}/qr-images/${imageId}`, { responseType: 'blob' }),

  create: (data: CodeMerchantForm) =>
    http.post<CodeMerchant, CodeMerchant>('/api/code-merchants', data),

  update: (id: number, data: CodeMerchantForm) =>
    http.put<CodeMerchant, CodeMerchant>(`/api/code-merchants/${id}`, data),

  updateStatus: (id: number, status: number) =>
    http.put(`/api/code-merchants/${id}/status`, { status }),

  delete: (id: number) =>
    http.delete(`/api/code-merchants/${id}`),

  adjustBalance: (id: number, data: { amount: number; remark?: string }) =>
    http.post<CodeMerchant, CodeMerchant>(`/api/code-merchants/${id}/adjust-balance`, data),

  testOrder: (id: number, accountId: number, amount: number) =>
    http.post<CodeAccountTestOrderResult, CodeAccountTestOrderResult>(
      `/api/code-merchants/${id}/accounts/${accountId}/test-order`,
      { amount },
    ),
}
