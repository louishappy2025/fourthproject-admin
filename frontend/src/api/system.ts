import http from './http'
import type { PageResp, Role, RoleForm, RoleQuery, SystemUser, SystemUserForm, SystemUserQuery, Agent, AgentForm, AgentQuery, RoleOption, AgentOption } from '@/types'

export const roleApi = {
  getOptions: () =>
    http.get<RoleOption[], RoleOption[]>('/api/system/roles/options'),

  getList: (params: RoleQuery) =>
    http.get<PageResp<Role>, PageResp<Role>>('/api/system/roles', { params }),

  save: (data: RoleForm) =>
    http.post<Role, Role>('/api/system/roles', data),

  updateStatus: (id: number, data: { status: number }) =>
    http.put(`/api/system/roles/${id}/status`, data),

  delete: (id: number) =>
    http.delete(`/api/system/roles/${id}`),
}

export const userApi = {
  getList: (params: SystemUserQuery) =>
    http.get<PageResp<SystemUser>, PageResp<SystemUser>>('/api/system/users', { params }),

  create: (data: SystemUserForm) =>
    http.post<SystemUser, SystemUser>('/api/system/users', data),

  updateStatus: (id: number, data: { status: number }) =>
    http.put(`/api/system/users/${id}/status`, data),

  resetPassword: (id: number, data: { newPassword: string }) =>
    http.put(`/api/system/users/${id}/reset-password`, data),
}

export const agentApi = {
  getOptions: () =>
    http.get<AgentOption[], AgentOption[]>('/api/system/agents/options'),

  getList: (params: AgentQuery) =>
    http.get<PageResp<Agent>, PageResp<Agent>>('/api/system/agents', { params }),

  save: (data: AgentForm) =>
    http.post<Agent, Agent>('/api/system/agents', data),

  updateStatus: (id: number, data: { status: number }) =>
    http.put(`/api/system/agents/${id}/status`, data),

  delete: (id: number) =>
    http.delete(`/api/system/agents/${id}`),
}
