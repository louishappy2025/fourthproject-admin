import http from './http'
import type { SysConfig, SysConfigForm } from '@/types'

export const sysConfigApi = {
  getList: () =>
    http.get<SysConfig[], SysConfig[]>('/api/system/config'),

  getDetail: (configKey: string) =>
    http.get<SysConfig, SysConfig>(`/api/system/config/${configKey}`),

  save: (data: SysConfigForm) =>
    http.post<SysConfig, SysConfig>('/api/system/config', data),

  delete: (configKey: string) =>
    http.delete(`/api/system/config/${configKey}`),
}
