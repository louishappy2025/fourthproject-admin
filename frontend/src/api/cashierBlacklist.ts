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

  delete: (id: number) =>
    http.delete(`/api/cashier/user-blacklist/${id}`),
}
