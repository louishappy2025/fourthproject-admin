/**
 * 从当前访问域名解析租户码，见 docs/api-overview.md §1.1、frontend_integration.md
 *
 * - 子域名部署（如 a.example.com）→ 取首段 `a` 作为 X-Tenant-Code
 * - 主域名 / www / localhost → 不传头（平台超管或开发环境手动指定）
 */
export function resolveTenantCodeFromHost(hostname = window.location.hostname): string | null {
  if (hostname === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
    const fromEnv = import.meta.env.VITE_TENANT_CODE
    if (fromEnv && String(fromEnv).trim()) return String(fromEnv).trim()
    return null
  }

  const parts = hostname.split('.').filter(Boolean)
  if (parts.length <= 2) return null

  const sub = parts[0]
  if (!sub || sub === 'www') return null

  return sub
}
