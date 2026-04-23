import http from './http'
import type {
  MerchantSelf,
  MerchantPayOrder,
  MerchantWithdrawOrder,
  MerchantLedgerEntry,
  MerchantLedgerQuery,
  MerchantOrderQuery,
  PageResp,
} from '@/types'

export const merchantPortalApi = {
  getSelf: () =>
    http.get<MerchantSelf, MerchantSelf>('/api/merchant/self'),

  updateNotifyUrl: (data: { side: 'pay' | 'withdraw'; notifyUrl: string }) =>
    http.put('/api/merchant/self/notify-url', data),

  updateIpWhitelist: (data: { side: 'pay' | 'withdraw'; ipWhitelist: string }) =>
    http.put('/api/merchant/self/ip-whitelist', data),

  resetSecretKey: (data: { side: 'pay' | 'withdraw'; googleCode?: string }) =>
    http.post<{ secretKey: string }, { secretKey: string }>('/api/merchant/self/secret-key', data),

  getPayOrders: (params: MerchantOrderQuery) =>
    http.get<PageResp<MerchantPayOrder>, PageResp<MerchantPayOrder>>('/api/merchant/orders/pay', { params }),

  getPayOrderDetail: (platformOrderNo: string) =>
    http.get<MerchantPayOrder, MerchantPayOrder>(`/api/merchant/orders/pay/${platformOrderNo}`),

  retryPayNotify: (platformOrderNo: string) =>
    http.post(`/api/merchant/orders/pay/${platformOrderNo}/notify-retry`),

  getWithdrawOrders: (params: MerchantOrderQuery) =>
    http.get<PageResp<MerchantWithdrawOrder>, PageResp<MerchantWithdrawOrder>>('/api/merchant/orders/withdraw', { params }),

  getWithdrawOrderDetail: (platformOrderNo: string) =>
    http.get<MerchantWithdrawOrder, MerchantWithdrawOrder>(`/api/merchant/orders/withdraw/${platformOrderNo}`),

  retryWithdrawNotify: (platformOrderNo: string) =>
    http.post(`/api/merchant/orders/withdraw/${platformOrderNo}/notify-retry`),

  getLedger: (params: MerchantLedgerQuery) =>
    http.get<PageResp<MerchantLedgerEntry>, PageResp<MerchantLedgerEntry>>('/api/merchant/ledger', { params }),
}
