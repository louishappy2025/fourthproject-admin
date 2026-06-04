import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { AdminUser } from '@/types'
import { authApi } from '@/api/auth'

const STORAGE_TOKEN = 'token'
const STORAGE_TENANT_ID = 'tenantId'

function readStoredTenantId(): number | null {
  const raw = localStorage.getItem(STORAGE_TENANT_ID)
  if (raw === null || raw === 'null') return null
  const parsed = Number(raw)
  return isNaN(parsed) ? null : parsed
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string>(localStorage.getItem(STORAGE_TOKEN) || '')
  const tenantId = ref<number | null>(readStoredTenantId())
  const user = ref<AdminUser | null>(null)

  const isLoggedIn = computed(() => !!token.value)
  const isSuperAdmin = computed(() => isLoggedIn.value && user.value?.roleCode === 'super_admin')
  /** 主账号 merchant_user 或持有任意 merchant.* 权限的子账号 */
  const isMerchantUser = computed(() => {
    if (!isLoggedIn.value || !user.value) return false
    if (user.value.roleCode === 'merchant_user') return true
    return [...permissionSet.value].some((code) => code.startsWith('merchant.'))
  })

  /** 当前用户的权限码集合（Set 提升查找性能）；super_admin 不受此限制 */
  const permissionSet = computed(() => new Set(user.value?.permissions ?? []))

  /**
   * 判断当前用户是否拥有指定权限码。
   * super_admin 始终返回 true（服务端绕过权限检查）。
   */
  function hasPermission(code: string): boolean {
    if (isSuperAdmin.value) return true
    return permissionSet.value.has(code)
  }

  function setToken(newToken: string) {
    token.value = newToken
    localStorage.setItem(STORAGE_TOKEN, newToken)
  }

  function setTenantId(id: number | null) {
    tenantId.value = id
    localStorage.setItem(STORAGE_TENANT_ID, String(id))
  }

  function clearAuth() {
    token.value = ''
    tenantId.value = null
    user.value = null
    localStorage.removeItem(STORAGE_TOKEN)
    localStorage.removeItem(STORAGE_TENANT_ID)
  }

  // 仅在页面刷新时懒加载用户信息，不清除认证状态（由 HTTP 拦截器处理 401 跳转）
  async function fetchUserInfo() {
    if (!token.value) return
    try {
      user.value = await authApi.me()
      if (user.value.tenantId !== undefined) {
        setTenantId(user.value.tenantId)
      }
    } catch {
      // 401 已由 HTTP 拦截器处理（跳转登录），这里静默忽略
    }
  }

  // 登录：直接从响应读取 token 和 tenantId，不 await fetchUserInfo（避免导航冲突导致空白页）
  async function login(username: string, password: string) {
    const resp = await authApi.login({ username, password })
    setToken(resp.token)
    setTenantId(resp.tenantId)
    // 异步加载用户详情，不阻塞导航
    fetchUserInfo().catch(() => {})
  }

  function logout() {
    clearAuth()
  }

  return {
    token,
    tenantId,
    user,
    isLoggedIn,
    isSuperAdmin,
    isMerchantUser,
    permissionSet,
    hasPermission,
    setToken,
    setTenantId,
    clearAuth,
    fetchUserInfo,
    login,
    logout,
  }
})
