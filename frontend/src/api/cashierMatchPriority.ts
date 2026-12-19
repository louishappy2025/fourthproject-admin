import http from './http'
import type { CashierMatchPriorityItem, CashierMatchPriorityResp } from '@/types'

export const cashierMatchPriorityApi = {
  get: () =>
    http.get<CashierMatchPriorityResp, CashierMatchPriorityResp>('/api/cashier/match-priorities'),

  save: (items: CashierMatchPriorityItem[]) =>
    http.put<CashierMatchPriorityResp, CashierMatchPriorityResp>('/api/cashier/match-priorities', { items }),
}
