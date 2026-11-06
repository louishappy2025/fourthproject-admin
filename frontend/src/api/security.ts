import http from './http'
import type { IpLockReq, IpLockStatus } from '@/types'

export const securityApi = {
  lockIp: (data: IpLockReq) =>
    http.post('/api/security/ip-lock', data),

  queryIpLock: (ip: string) =>
    http.get<IpLockStatus, IpLockStatus>('/api/security/ip-lock', { params: { ip } }),

  unlockIp: (ip: string) =>
    http.delete(`/api/security/ip-lock/${encodeURIComponent(ip)}`),
}
