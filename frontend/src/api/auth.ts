import http from './http'
import type { LoginReq, LoginResp, AdminUser, ChangePasswordReq } from '@/types'

export const authApi = {
  login: (data: LoginReq) => http.post<LoginResp, LoginResp>('/api/auth/login', data),
  me: () => http.get<AdminUser, AdminUser>('/api/auth/me'),
  changePassword: (data: ChangePasswordReq) => http.put('/api/auth/password', data),
}
