import http from './http'
import { syncServerClock } from '@/utils/serverClock'
import type { CashierResubmitResult, PublicCashierSession, PublicTenantInfo } from '@/types'

const publicOpts = { skipAuth: true, skipErrorToast: true, skipDateFormat: true } as const

async function withServerClock<T extends { serverNow?: string | null }>(request: () => Promise<T>): Promise<T> {
  const sentAt = Date.now()
  const res = await request()
  syncServerClock(res?.serverNow, sentAt, Date.now())
  return res
}

export const publicApi = {
  /**
   * 登录前按访问域名识别当前系统。
   * baseURL 用于先试当前域名的专属网关（如 api.didi1.com），失败再走默认网关。
   * `_t` 避免 Safari 把上一次失败的 GET 缓存下来。
   */
  getTenantInfo: (domain: string, baseURL?: string) =>
    http.get<PublicTenantInfo, PublicTenantInfo>('/api/public/tenant-info', {
      ...(baseURL ? { baseURL, timeout: 8000 } : {}),
      params: { domain, _t: Date.now() },
      skipAuth: true,
      skipErrorToast: true,
    }),

  getCashier: (token: string) =>
    withServerClock(() =>
      http.get<PublicCashierSession, PublicCashierSession>(`/api/public/cashier/${token}`, {
        ...publicOpts,
        // Safari 会缓存无参 GET，倒计时结束后仍拿到旧 phase，页面不跳转
        params: { _t: Date.now() },
        headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
      }),
    ),

  startCashier: (token: string, realName?: string) =>
    withServerClock(() =>
      http.post<PublicCashierSession, PublicCashierSession>(
        `/api/public/cashier/${token}/start`,
        realName ? { realName } : {},
        publicOpts,
      ),
    ),

  cancelCashier: (token: string, reason?: string) =>
    withServerClock(() =>
      http.delete<{ phase: string; serverNow?: string | null }, { phase: string; serverNow?: string | null }>(
        `/api/public/cashier/${token}`,
        { ...publicOpts, data: reason ? { reason } : {} },
      ),
    ),

  extendCashier: (token: string) =>
    withServerClock(() =>
      http.post<{ expireAt: string; serverNow?: string | null }, { expireAt: string; serverNow?: string | null }>(
        `/api/public/cashier/${token}/extend`,
        {},
        publicOpts,
      ),
    ),

  requestResubmit: (token: string) =>
    withServerClock(() =>
      http.post<CashierResubmitResult, CashierResubmitResult>(
        `/api/public/cashier/${token}/request-resubmit`,
        {},
        publicOpts,
      ),
    ),

  rematchCashier: (token: string, reason: string) =>
    withServerClock(() =>
      http.post<PublicCashierSession, PublicCashierSession>(
        `/api/public/cashier/${token}/rematch`,
        { reason },
        publicOpts,
      ),
    ),

  uploadCashierProof: (token: string, files: File[]) => {
    const data = new FormData()
    for (const file of files) data.append('files', file)
    return withServerClock(() =>
      http.post<PublicCashierSession, PublicCashierSession>(
        `/api/public/cashier/${token}/proof`,
        data,
        { ...publicOpts, headers: { 'Content-Type': 'multipart/form-data' } },
      ),
    )
  },
}
