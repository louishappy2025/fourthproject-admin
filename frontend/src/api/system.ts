import http from './http'
import type {
  PageResp, Role, RoleForm, RoleQuery, SystemUser, SystemUserForm, SystemUserQuery,
  MerchantUserForm, DeleteSystemUserReq, Agent, AgentForm, AgentQuery, RoleOption, AgentOption,
  Permission, RolePermissionsSaveResp, RolePermissionsTree, OptionsQuery,
  MerchantGroup, MerchantGroupQuery, MerchantGroupForm, MerchantGroupChannel,
  MerchantGroupPayChannelBindReq, MerchantGroupWithdrawChannelBindReq,
  MerchantGroupWithdrawChannelUnbindReq,
  CashierSupportStaff, CashierSupportStaffForm, GoogleActivationIssued,
} from '@/types'

export const permissionApi = {
  /** 获取全部权限定义（用于角色权限配置页的勾选列表） */
  getList: () =>
    http.get<Permission[], Permission[]>('/api/system/permissions'),

  /** 清空权限内存缓存（仅 super_admin；库内直接改权限后可用） */
  clearCache: () =>
    http.delete<{ cleared: boolean }, { cleared: boolean }>('/api/system/permissions/cache'),
}

export const roleApi = {
  getOptions: () =>
    http.get<RoleOption[], RoleOption[]>('/api/system/roles/options'),

  getList: (params: RoleQuery) =>
    http.get<PageResp<Role>, PageResp<Role>>('/api/system/roles', { params }),

  create: (data: Omit<RoleForm, 'id'>) =>
    http.post<Role, Role>('/api/system/roles', data),

  update: (id: number, data: Omit<RoleForm, 'id'>) =>
    http.put<Role, Role>(`/api/system/roles/${id}`, data),

  updateStatus: (id: number, data: { status: number }) =>
    http.put(`/api/system/roles/${id}/status`, data),

  delete: (id: number) =>
    http.delete(`/api/system/roles/${id}`),

  /** 查询指定角色权限树（含全量权限 + granted 勾选状态，无需再调 /api/system/permissions） */
  getPermissions: (id: number) =>
    http.get<RolePermissionsTree, RolePermissionsTree>(`/api/system/roles/${id}/permissions`),

  /** 全量设置角色权限（替换）；super_admin 角色返回 skipped:true，HTTP 200 */
  setPermissions: (id: number, codes: string[]) =>
    http.put<RolePermissionsSaveResp, RolePermissionsSaveResp>(
      `/api/system/roles/${id}/permissions`,
      codes,
    ),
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

  /** 重置谷歌验证并签发新激活码；需 system.user.reset_google */
  resetGoogle: (id: number) =>
    http.delete<GoogleActivationIssued, GoogleActivationIssued>(`/api/system/users/${id}/google`),

  /** 为未绑定谷歌的账号签发激活码；需 system.user.reset_google */
  issueGoogleActivation: (id: number) =>
    http.post<GoogleActivationIssued, GoogleActivationIssued>(`/api/system/users/${id}/google-activation`),

  /** 删除管理员账号；需 system.user.delete，请求体为操作人自己的谷歌验证码 */
  delete: (id: number, data: DeleteSystemUserReq) =>
    http.delete(`/api/system/users/${id}`, { data }),

  /** 强制单个账号下线；需 system.user.toggle_status，此前签发的令牌立即失效 */
  kick: (id: number) =>
    http.post(`/api/system/users/${id}/kick`, undefined, { skipErrorToast: true }),

  /** 强制所有后台账号下线；仅总台，成功后当前登录也会失效 */
  kickAll: () =>
    http.post('/api/system/users/kick-all'),
}

export const merchantUserApi = {
  create: (data: MerchantUserForm) =>
    http.post<SystemUser, SystemUser>('/api/system/merchant-users', data),
}

export const agentApi = {
  getOptions: (params?: OptionsQuery) =>
    http.get<AgentOption[], AgentOption[]>('/api/system/agents/options', { params }),

  getList: (params: AgentQuery) =>
    http.get<PageResp<Agent>, PageResp<Agent>>('/api/system/agents', { params }),

  create: (data: Omit<AgentForm, 'id'>) =>
    http.post<Agent, Agent>('/api/system/agents', data),

  update: (id: number, data: Omit<AgentForm, 'id'>) =>
    http.put<Agent, Agent>(`/api/system/agents/${id}`, data),

  updateStatus: (id: number, data: { status: number }) =>
    http.put(`/api/system/agents/${id}/status`, data),

  updateRemark: (id: number, remark: string | null) =>
    http.put(`/api/system/agents/${id}/remark`, { remark }),

  delete: (id: number) =>
    http.delete(`/api/system/agents/${id}`),
}

export const merchantGroupApi = {
  getOptions: () =>
    http.get<MerchantGroup[], MerchantGroup[]>('/api/system/merchant-groups/options'),

  getList: (params: MerchantGroupQuery) =>
    http.get<PageResp<MerchantGroup>, PageResp<MerchantGroup>>('/api/system/merchant-groups', { params }),

  create: (data: MerchantGroupForm) =>
    http.post<MerchantGroup, MerchantGroup>('/api/system/merchant-groups', data),

  update: (id: number, data: MerchantGroupForm) =>
    http.put<MerchantGroup, MerchantGroup>(`/api/system/merchant-groups/${id}`, data),

  delete: (id: number) =>
    http.delete(`/api/system/merchant-groups/${id}`),

  getPayChannels: (id: number) =>
    http.get<MerchantGroupChannel[], MerchantGroupChannel[]>(`/api/system/merchant-groups/${id}/pay-channels`),

  bindPayChannels: (id: number, data: MerchantGroupPayChannelBindReq) =>
    http.post(`/api/system/merchant-groups/${id}/pay-channels/batch-bind`, data),

  unbindPayChannels: (id: number, channelIds: number[]) =>
    http.delete(`/api/system/merchant-groups/${id}/pay-channels/batch-unbind`, { data: channelIds }),

  getWithdrawChannels: (id: number) =>
    http.get<MerchantGroupChannel[], MerchantGroupChannel[]>(`/api/system/merchant-groups/${id}/withdraw-channels`),

  bindWithdrawChannels: (id: number, data: MerchantGroupWithdrawChannelBindReq) =>
    http.post(`/api/system/merchant-groups/${id}/withdraw-channels/batch-bind`, data),

  unbindWithdrawChannels: (id: number, data: MerchantGroupWithdrawChannelUnbindReq) =>
    http.delete(`/api/system/merchant-groups/${id}/withdraw-channels/batch-unbind`, { data }),
}

export const cashierSupportStaffApi = {
  list: () =>
    http.get<CashierSupportStaff[], CashierSupportStaff[]>('/api/system/cashier-support-staff'),

  create: (data: CashierSupportStaffForm) =>
    http.post<CashierSupportStaff, CashierSupportStaff>('/api/system/cashier-support-staff', data),

  update: (id: number, data: CashierSupportStaffForm) =>
    http.put<CashierSupportStaff, CashierSupportStaff>(`/api/system/cashier-support-staff/${id}`, data),

  delete: (id: number) =>
    http.delete(`/api/system/cashier-support-staff/${id}`),
}
