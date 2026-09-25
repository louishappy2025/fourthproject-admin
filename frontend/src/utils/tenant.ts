/**
 * 是否总台入口（主域名）。总台不调 tenant-info、登录不带 X-Tenant-Code。
 * 见 docs/api-overview.md §1.1c、frontend_integration.md
 *
 * - 总台：huixinpay.com、www.huixinpay.com、localhost
 * - 租户：其余主机名（如 admin.example.com、default.localhost）
 */
export function isPlatformEntryHost(hostname = window.location.hostname): boolean {
  return resolveTenantCodeFromHost(hostname) === null
}

/**
 * 仅用于识别总台主机；租户码请用 GET /api/public/tenant-info 返回的 tenantCode。
 */
export function resolveTenantCodeFromHost(hostname = window.location.hostname): string | null {
  const parts = hostname.split('.').filter(Boolean)

  // 纯 localhost 或单段主机名 → 总台/本地超管入口
  if (hostname === 'localhost' || parts.length <= 1) return null

  // *.localhost 本地开发（如 default.localhost:5173）
  if (parts.length === 2 && parts[1] === 'localhost') {
    return parts[0] === 'www' ? null : parts[0]
  }

  // 总台 apex（如 huixinpay.com）
  if (parts.length === 2) return null

  // 总台 www（如 www.huixinpay.com）
  if (parts[0] === 'www') return null

  return parts[0]
}

/** 401 / 登录成功后跳转：剥离嵌套的 /login redirect，避免无限套娃 */
export function sanitizeLoginRedirect(
  redirect: string | undefined | null,
  fallback = '/dashboard',
): string {
  if (!redirect) return fallback
  try {
    const path = redirect.startsWith('/') ? redirect : `/${redirect}`
    if (path === '/login' || path.startsWith('/login?')) return fallback
    if (path === '/agent/login' || path.startsWith('/agent/login?')) return fallback
    return path
  } catch {
    return fallback
  }
}
