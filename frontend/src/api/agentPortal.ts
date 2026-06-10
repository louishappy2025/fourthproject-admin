import http from './http'
import type {
  AgentLoginReq,
  AgentLoginResp,
  AgentProfile,
  AgentPortalMerchant,
  AgentPortalMerchantQuery,
  AgentPortalLedgerEntry,
  AgentPortalLedgerQuery,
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

  getLedger: (params: AgentPortalLedgerQuery) =>
    http.get<PageResp<AgentPortalLedgerEntry>, PageResp<AgentPortalLedgerEntry>>(
      '/api/agent-portal/ledger',
      { params },
    ),

  getStats: () =>
    http.get<AgentPortalStats, AgentPortalStats>('/api/agent-portal/stats'),
}
