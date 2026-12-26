import http from './http'
import type {
  CashierScamProfile,
  CashierScamProfileQuery,
  CashierScamRuleSuggestResult,
  PageResp,
} from '@/types'

export const cashierScamApi = {
  getList: (params: CashierScamProfileQuery) =>
    http.get<PageResp<CashierScamProfile>, PageResp<CashierScamProfile>>('/api/cashier/scam-profiles', { params }),

  getDetail: (id: number) =>
    http.get<CashierScamProfile, CashierScamProfile>(`/api/cashier/scam-profiles/${id}`),

  reanalyze: (id: number) =>
    http.post<CashierScamProfile, CashierScamProfile>(`/api/cashier/scam-profiles/${id}/reanalyze`),

  suggestRules: (params?: { from?: string; to?: string }) =>
    http.post<CashierScamRuleSuggestResult, CashierScamRuleSuggestResult>('/api/cashier/scam-rules/suggest', {}, {
      timeout: 800000,
      params,
    }),
}
