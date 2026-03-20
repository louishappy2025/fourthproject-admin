import http from './http'
import type { RobotConfig, RobotConfigForm, RobotAdmin, RobotAdminForm, PageResp, RobotAdminQuery } from '@/types'

export const robotConfigApi = {
  getList: () =>
    http.get<RobotConfig[], RobotConfig[]>('/api/system/robots'),

  getDetail: (id: number) =>
    http.get<RobotConfig, RobotConfig>(`/api/system/robots/${id}`),

  save: (data: RobotConfigForm) =>
    http.post<RobotConfig, RobotConfig>('/api/system/robots', data),

  delete: (id: number) =>
    http.delete(`/api/system/robots/${id}`),
}

export const robotAdminApi = {
  getList: (params: RobotAdminQuery) =>
    http.get<PageResp<RobotAdmin>, PageResp<RobotAdmin>>('/api/robot-admins', { params }),

  create: (data: RobotAdminForm) =>
    http.post<RobotAdmin, RobotAdmin>('/api/robot-admins', data),

  delete: (id: number) =>
    http.delete(`/api/robot-admins/${id}`),
}
