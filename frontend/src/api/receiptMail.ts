import http from './http'
import type { PageResp, ReceiptMail, ReceiptMailQuery } from '@/types'

export const receiptMailApi = {
  getList: (params: ReceiptMailQuery) =>
    http.get<PageResp<ReceiptMail>, PageResp<ReceiptMail>>('/api/cashier/receipt-mails', { params }),

  pdf: (id: number) =>
    http.get<Blob, Blob>(`/api/cashier/receipt-mails/${id}/pdf`, {
      responseType: 'blob',
      skipErrorToast: true,
    }),
}
