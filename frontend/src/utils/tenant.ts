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
