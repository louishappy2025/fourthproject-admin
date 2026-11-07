import http from './http'
import type { PublicCashierSession, PublicTenantInfo } from '@/types'

const publicOpts = { skipAuth: true, skipErrorToast: true, skipDateFormat: true } as const

export const publicApi = {
  /** 登录前按访问域名识别租户；无需 JWT / 租户头 */
  getTenantInfo: (domain: string) =>
    http.get<PublicTenantInfo, PublicTenantInfo>('/api/public/tenant-info', {
      params: { domain },
      skipErrorToast: true,
    }),

  getCashier: (token: string) =>
    http.get<PublicCashierSession, PublicCashierSession>(`/api/public/cashier/${token}`, {
      ...publicOpts,
      // Safari 会缓存无参 GET，倒计时结束后仍拿到旧 phase，页面不跳转
      params: { _t: Date.now() },
      headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
    }),

  startCashier: (token: string, realName?: string) =>
    http.post<PublicCashierSession, PublicCashierSession>(
      `/api/public/cashier/${token}/start`,
      realName ? { realName } : {},
      publicOpts,
    ),

  cancelCashier: (token: string) =>
    http.delete<{ phase: string }, { phase: string }>(`/api/public/cashier/${token}`, publicOpts),

  rematchCashier: (token: string) =>
    http.post<PublicCashierSession, PublicCashierSession>(
      `/api/public/cashier/${token}/rematch`,
      {},
      publicOpts,
    ),

  uploadCashierProof: (token: string, file: File) => {
    const data = new FormData()
    data.append('file', file)
    return http.post<PublicCashierSession, PublicCashierSession>(
      `/api/public/cashier/${token}/proof`,
      data,
      { ...publicOpts, headers: { 'Content-Type': 'multipart/form-data' } },
    )
  },
}
