import http from './http'
import type {
  CashierUserBlacklist,
  CashierUserBlacklistForm,
  CashierUserBlacklistPageResp,
  CashierUserBlacklistQuery,
} from '@/types'

export const cashierBlacklistApi = {
  getList: (params: CashierUserBlacklistQuery) =>
    http.get<CashierUserBlacklistPageResp, CashierUserBlacklistPageResp>('/api/cashier/user-blacklist', { params }),

  create: (data: CashierUserBlacklistForm) =>
    http.post<CashierUserBlacklist, CashierUserBlacklist>('/api/cashier/user-blacklist', data),

  updateReason: (id: number, reason: string) =>
    http.put<CashierUserBlacklist, CashierUserBlacklist>(
      `/api/cashier/user-blacklist/${id}/reason`,
      { reason },
    ),

  delete: (id: number) =>
    http.delete(`/api/cashier/user-blacklist/${id}`),

  blacklistFromOrder: (platformOrderNo: string, reason?: string) =>
    http.post<CashierUserBlacklist, CashierUserBlacklist>(
      `/api/pay/cashier-orders/${platformOrderNo}/blacklist-user`,
      reason ? { reason } : undefined,
    ),
}
