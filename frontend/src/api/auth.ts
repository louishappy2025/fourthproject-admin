import http from './http'
import type { LoginReq, LoginResp, GoogleBindReq, AdminUser, ChangePasswordReq } from '@/types'

export const authApi = {
  login: (data: LoginReq, tenantCode?: string | null) =>
    http.post<LoginResp, LoginResp>('/api/auth/login', data, {
      headers: tenantCode ? { 'X-Tenant-Code': tenantCode } : {},
    }),
  /** 首次登录完成谷歌绑定并获取 JWT；无需 JWT / 租户头 */
  bindGoogle: (data: GoogleBindReq) =>
    http.post<LoginResp, LoginResp>('/api/auth/google/bind', data),
  me: () => http.get<AdminUser, AdminUser>('/api/auth/me'),
  changePassword: (data: ChangePasswordReq) => http.put('/api/auth/password', data),
}
