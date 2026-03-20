import http from './http'
import type { PageResp, LoginLog, LoginLogQuery, OpLog, OpLogQuery, IpLockRecord, IpLockListQuery } from '@/types'

export const monitorApi = {
  getLoginLogs: (params: LoginLogQuery) =>
    http.get<PageResp<LoginLog>, PageResp<LoginLog>>('/api/monitor/login-logs', { params }),

  getOpLogs: (params: OpLogQuery) =>
    http.get<PageResp<OpLog>, PageResp<OpLog>>('/api/monitor/op-logs', { params }),

  getIpLocks: (params: IpLockListQuery) =>
    http.get<PageResp<IpLockRecord>, PageResp<IpLockRecord>>('/api/monitor/ip-locks', { params }),
}
