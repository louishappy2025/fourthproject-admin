import http from './http'
import type {
  BlacklistAccount,
  BlacklistAccountForm,
  BlacklistAccountPageResp,
  BlacklistAccountQuery,
} from '@/types'

export const blacklistApi = {
  getList: (params: BlacklistAccountQuery) =>
    http.get<BlacklistAccountPageResp, BlacklistAccountPageResp>('/api/blacklist/accounts', { params }),

  create: (data: BlacklistAccountForm) =>
    http.post<BlacklistAccount, BlacklistAccount>('/api/blacklist/accounts', data),

  delete: (id: number) =>
    http.delete(`/api/blacklist/accounts/${id}`),
}
