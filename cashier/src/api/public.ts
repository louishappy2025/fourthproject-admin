import http from './http'
import { syncServerClock } from '@/utils/serverClock'
import type { CashierReceiptCheckResult, CashierResubmitResult, PublicCashierSession } from '@/types'

const publicOpts = { skipAuth: true, skipErrorToast: true, skipDateFormat: true } as const

async function withServerClock<T extends { serverNow?: string | null }>(request: () => Promise<T>): Promise<T> {
  const sentAt = Date.now()
  const res = await request()
  syncServerClock(res?.serverNow, sentAt, Date.now())
  return res
}

export const publicApi = {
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

  checkCashierReceipt: (token: string) =>
    withServerClock(() =>
      http.post<CashierReceiptCheckResult, CashierReceiptCheckResult>(
        `/api/public/cashier/${token}/receipt-check`,
        {},
        { ...publicOpts, timeout: 25000 },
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
        { ...publicOpts, timeout: 120000, headers: { 'Content-Type': 'multipart/form-data' } },
      ),
    )
  },

  uploadCashierProofJson: async (token: string, files: File[]) => {
    const payload = {
      files: await Promise.all(files.map(async (file) => ({
        name: file.name || 'proof',
        data: await proofFileToBase64(file),
      }))),
    }
    return withServerClock(() =>
      http.post<PublicCashierSession, PublicCashierSession>(
        `/api/public/cashier/${token}/proof`,
        payload,
        { ...publicOpts, timeout: 120000 },
      ),
    )
  },
}

async function proofFileToBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (bytes.byteLength === 0) throw new Error('empty proof')
  let binary = ''
  const size = 0x8000
  for (let i = 0; i < bytes.length; i += size) {
    binary += String.fromCharCode(...bytes.subarray(i, i + size))
  }
  const mime = file.type?.trim() || 'image/jpeg'
  return `data:${mime};base64,${btoa(binary)}`
}
