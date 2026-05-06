import http from './http'

export interface EnumItem {
  code: string
  name: string
}

export type EnumsMap = Record<string, EnumItem[]>

export const enumsApi = {
  /** 获取全部枚举（不传 types 则返回全量，建议初始化时调用一次） */
  getAll: (params?: { types?: string; q?: string }) =>
    http.get<EnumsMap, EnumsMap>('/api/enums', { params }),
}
