import http from './http'
import type { CashierMemberPageResp, CashierMemberQuery, CashierUserBlacklist } from '@/types'

export const cashierMemberApi = {
  getList: (params: CashierMemberQuery) =>
    http.get<CashierMemberPageResp, CashierMemberPageResp>('/api/cashier/member', { params }),

  blacklist: (id: number, data?: { merchantId?: number; reason?: string }) =>
    http.post<CashierUserBlacklist, CashierUserBlacklist>(`/api/cashier/member/${id}/blacklist`, data ?? {}),

  unblacklist: (id: number) =>
    http.delete(`/api/cashier/member/${id}/blacklist`),
}
