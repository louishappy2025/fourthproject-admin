import http from './http'
import type {
  PageResp,
  Permission,
  Role,
  RolePermissionsTree,
  SystemUser,
  MerchantRoleCreateForm,
  MerchantRoleUpdateForm,
  MerchantSubUserCreateForm,
  GoogleActivationIssued,
} from '@/types'

export const merchantSystemApi = {
  getRoles: () =>
    http.get<Role[], Role[]>('/api/merchant/system/roles'),

  createRole: (data: MerchantRoleCreateForm) =>
    http.post<Role, Role>('/api/merchant/system/roles', data),

  updateRole: (id: number, data: MerchantRoleUpdateForm) =>
    http.put(`/api/merchant/system/roles/${id}`, data),

  deleteRole: (id: number) =>
    http.delete(`/api/merchant/system/roles/${id}`),

  getPermissions: () =>
    http.get<Permission[], Permission[]>('/api/merchant/system/permissions'),

  getRolePermissions: (id: number) =>
    http.get<RolePermissionsTree, RolePermissionsTree>(`/api/merchant/system/roles/${id}/permissions`),

  setRolePermissions: (id: number, codes: string[]) =>
    http.put(`/api/merchant/system/roles/${id}/permissions`, codes),

  getUsers: (params: { pageNumber?: number; pageSize?: number }) =>
    http.get<PageResp<SystemUser>, PageResp<SystemUser>>('/api/merchant/system/users', { params }),

  createUser: (data: MerchantSubUserCreateForm) =>
    http.post<SystemUser, SystemUser>('/api/merchant/system/users', data),

  updateUserStatus: (id: number, data: { status: number }) =>
    http.put(`/api/merchant/system/users/${id}/status`, data),

  resetUserPassword: (id: number, data: { newPassword: string }) =>
    http.put(`/api/merchant/system/users/${id}/password`, data),

  issueGoogleActivation: (id: number) =>
    http.post<GoogleActivationIssued, GoogleActivationIssued>(`/api/merchant/system/users/${id}/google-activation`),
}
