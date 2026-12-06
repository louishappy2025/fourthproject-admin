import http from './http'
import type {
  IpLockReq,
  IpLockStatus,
  LoginWhitelist,
  LoginWhitelistCreateReq,
  LoginWhitelistQuery,
  LoginWhitelistUpdateReq,
  PageResp,
} from '@/types'

export const securityApi = {
  lockIp: (data: IpLockReq) =>
    http.post('/api/security/ip-lock', data),

  queryIpLock: (ip: string) =>
    http.get<IpLockStatus, IpLockStatus>('/api/security/ip-lock', { params: { ip } }),

  unlockIp: (ip: string) =>
    http.delete(`/api/security/ip-lock/${encodeURIComponent(ip)}`),

  getLoginWhitelists: (params: LoginWhitelistQuery) =>
    http.get<PageResp<LoginWhitelist>, PageResp<LoginWhitelist>>('/api/security/login-whitelists', { params }),

  createLoginWhitelist: (data: LoginWhitelistCreateReq) =>
    http.post<LoginWhitelist, LoginWhitelist>('/api/security/login-whitelists', data, { skipErrorToast: true }),

  updateLoginWhitelist: (id: number, data: LoginWhitelistUpdateReq) =>
    http.put<LoginWhitelist, LoginWhitelist>(`/api/security/login-whitelists/${id}`, data, { skipErrorToast: true }),

  deleteLoginWhitelist: (id: number) =>
    http.delete(`/api/security/login-whitelists/${id}`, { skipErrorToast: true }),
}
