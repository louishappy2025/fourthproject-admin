import http from './http'
import type { PublicTenantInfo } from '@/types'

export const publicApi = {
  /** 登录前按访问域名识别租户；无需 JWT / 租户头 */
  getTenantInfo: (domain: string) =>
    http.get<PublicTenantInfo, PublicTenantInfo>('/api/public/tenant-info', {
      params: { domain },
      skipErrorToast: true,
    }),
}
