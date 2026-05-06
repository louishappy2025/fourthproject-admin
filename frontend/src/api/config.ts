import http from './http'
import type { SysConfig, SysConfigForm } from '@/types'

export const sysConfigApi = {
  /** 平台级配置（仅 super_admin） */
  getPlatformList: (params?: { group?: string }) =>
    http.get<SysConfig[], SysConfig[]>('/api/system/config/platform', { params }),

  getPlatformDetail: (configKey: string) =>
    http.get<SysConfig, SysConfig>(`/api/system/config/platform/${configKey}`),

  savePlatform: (data: SysConfigForm) =>
    http.post<SysConfig, SysConfig>('/api/system/config/platform', data),

  resetPlatform: (configKey: string) =>
    http.put(`/api/system/config/platform/${configKey}/reset`),

  deletePlatform: (configKey: string) =>
    http.delete(`/api/system/config/platform/${configKey}`),

  /** 租户级配置（租户管理员） */
  getTenantList: (params?: { group?: string }) =>
    http.get<SysConfig[], SysConfig[]>('/api/system/config/tenant', { params }),

  getTenantDetail: (configKey: string) =>
    http.get<SysConfig, SysConfig>(`/api/system/config/tenant/${configKey}`),

  saveTenant: (data: SysConfigForm) =>
    http.post<SysConfig, SysConfig>('/api/system/config/tenant', data),

  resetTenant: (configKey: string) =>
    http.put(`/api/system/config/tenant/${configKey}/reset`),

  deleteTenant: (configKey: string) =>
    http.delete(`/api/system/config/tenant/${configKey}`),
}
