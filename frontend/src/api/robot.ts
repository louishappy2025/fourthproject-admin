import http from './http'
import type {
  RobotConfig,
  RobotConfigForm,
  BotCommandDef,
  BotUserCommand,
  BotUserCommandAccount,
  BotUserCommandBatchGrantForm,
  BotUserCommandUserQuery,
  PageResp,
} from '@/types'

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

export const botUserCommandApi = {
  /** username 传入后自动过滤该账号已有权限的命令，不传返回全部命令 */
  getCommands: (username?: string) =>
    http.get<BotCommandDef[], BotCommandDef[]>('/api/bot/user-commands/commands', {
      params: username ? { username } : undefined,
    }),

  getUsers: (params: BotUserCommandUserQuery) =>
    http.get<PageResp<BotUserCommandAccount>, PageResp<BotUserCommandAccount>>(
      '/api/bot/user-commands/users',
      { params },
    ),

  getByUser: (username: string) =>
    http.get<BotUserCommand[], BotUserCommand[]>(
      `/api/bot/user-commands/user/${encodeURIComponent(username)}`,
    ),

  grantBatch: (data: BotUserCommandBatchGrantForm) =>
    http.post<BotUserCommand[], BotUserCommand[]>('/api/bot/user-commands/batch', data),

  revoke: (id: number) =>
    http.delete(`/api/bot/user-commands/${id}`),

  revokeAll: (username: string) =>
    http.delete(`/api/bot/user-commands/user/${encodeURIComponent(username)}`),
}
