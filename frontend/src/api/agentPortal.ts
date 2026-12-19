import http from './http'
import type {
  AgentLoginReq,
  AgentLoginResp,
  AgentProfile,
  AgentPortalMerchant,
  AgentPortalMerchantQuery,
  AgentPortalMerchantRate,
  AgentPortalLedgerEntry,
  AgentPortalLedgerQuery,
  AgentPortalOrder,
  AgentPortalOrderQuery,
  AgentPortalOrderStats,
  AgentPortalStats,
  PageResp,
} from '@/types'

export const agentPortalApi = {
  login: (data: AgentLoginReq, tenantCode?: string | null) =>
    http.post<AgentLoginResp, AgentLoginResp>('/api/agent-portal/auth/login', data, {
      headers: tenantCode ? { 'X-Tenant-Code': tenantCode } : {},
    }),

  me: () =>
    http.get<AgentProfile, AgentProfile>('/api/agent-portal/auth/me'),

  getPayMerchants: (params: AgentPortalMerchantQuery) =>
    http.get<PageResp<AgentPortalMerchant>, PageResp<AgentPortalMerchant>>(
      '/api/agent-portal/merchants/pay',
      { params },
    ),

  getWithdrawMerchants: (params: AgentPortalMerchantQuery) =>
    http.get<PageResp<AgentPortalMerchant>, PageResp<AgentPortalMerchant>>(
      '/api/agent-portal/merchants/withdraw',
      { params },
    ),

  getPayMerchantRates: (merchantId: number) =>
    http.get<AgentPortalMerchantRate[], AgentPortalMerchantRate[]>(
      `/api/agent-portal/merchants/pay/${merchantId}/rates`,
    ),

  getWithdrawMerchantRates: (merchantId: number) =>
    http.get<AgentPortalMerchantRate[], AgentPortalMerchantRate[]>(
      `/api/agent-portal/merchants/withdraw/${merchantId}/rates`,
    ),

  getPayOrders: (params: AgentPortalOrderQuery) =>
    http.get<PageResp<AgentPortalOrder>, PageResp<AgentPortalOrder>>(
      '/api/agent-portal/orders/pay',
      { params },
    ),

  getPayOrderStats: (params: AgentPortalOrderQuery) =>
    http.get<AgentPortalOrderStats, AgentPortalOrderStats>(
      '/api/agent-portal/orders/pay/stats',
      { params },
    ),

  getWithdrawOrders: (params: AgentPortalOrderQuery) =>
    http.get<PageResp<AgentPortalOrder>, PageResp<AgentPortalOrder>>(
      '/api/agent-portal/orders/withdraw',
      { params },
    ),

  getWithdrawOrderStats: (params: AgentPortalOrderQuery) =>
    http.get<AgentPortalOrderStats, AgentPortalOrderStats>(
      '/api/agent-portal/orders/withdraw/stats',
      { params },
    ),

  getLedger: (params: AgentPortalLedgerQuery) =>
    http.get<PageResp<AgentPortalLedgerEntry>, PageResp<AgentPortalLedgerEntry>>(
      '/api/agent-portal/ledger',
      { params },
    ),

  getStats: () =>
    http.get<AgentPortalStats, AgentPortalStats>('/api/agent-portal/stats'),
}
