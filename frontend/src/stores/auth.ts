import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { AdminUser, LoginResp, UserType } from '@/types'
import { authApi } from '@/api/auth'
import { resolveTenantCodeFromHost } from '@/utils/tenant'

const STORAGE_TOKEN = 'token'
const STORAGE_TENANT_ID = 'tenantId'
const STORAGE_USER_TYPE = 'userType'

function readStoredTenantId(): number | null {
  const raw = localStorage.getItem(STORAGE_TENANT_ID)
  if (raw === null || raw === 'null') return null
  const parsed = Number(raw)
  return isNaN(parsed) ? null : parsed
}

function readStoredUserType(): UserType | null {
  const raw = localStorage.getItem(STORAGE_USER_TYPE)
  if (raw === 'super_admin' || raw === 'tenant_admin' || raw === 'merchant_user') return raw
  return null
}

/** 从响应字段派生 userType；优先使用后端显式字段 */
function resolveUserType(source: {
  userType?: UserType
  roleCode?: string
  tenantId?: number | null
}): UserType | null {
  if (source.userType) return source.userType
  if (source.roleCode === 'merchant_user') return 'merchant_user'
  if (source.roleCode === 'super_admin' || source.tenantId === null) return 'super_admin'
  if (source.roleCode) return 'tenant_admin'
  return null
}

export function getPortalHomePath(userType: UserType | null): string {
  if (userType === 'merchant_user') return '/merchant/home'
  if (userType === 'super_admin') return '/platform/tenants'
  return '/dashboard'
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string>(localStorage.getItem(STORAGE_TOKEN) || '')
  const tenantId = ref<number | null>(readStoredTenantId())
  const userType = ref<UserType | null>(readStoredUserType())
  const user = ref<AdminUser | null>(null)

  const isLoggedIn = computed(() => !!token.value)
  const isSuperAdmin = computed(() => userType.value === 'super_admin')
  const isTenantAdmin = computed(() => userType.value === 'tenant_admin')
  const isMerchantUser = computed(() => userType.value === 'merchant_user')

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

  function setUserType(type: UserType | null) {
    userType.value = type
    if (type) localStorage.setItem(STORAGE_USER_TYPE, type)
    else localStorage.removeItem(STORAGE_USER_TYPE)
  }

  function setToken(newToken: string) {
    token.value = newToken
    localStorage.setItem(STORAGE_TOKEN, newToken)
  }

  function setTenantId(id: number | null) {
    tenantId.value = id
    localStorage.setItem(STORAGE_TENANT_ID, String(id))
  }

  function applyAuthIdentity(source: LoginResp | AdminUser) {
    if (source.tenantId !== undefined) setTenantId(source.tenantId)
    const resolved = resolveUserType(source)
    if (resolved) setUserType(resolved)
  }

  function clearAuth() {
    token.value = ''
    tenantId.value = null
    userType.value = null
    user.value = null
    localStorage.removeItem(STORAGE_TOKEN)
    localStorage.removeItem(STORAGE_TENANT_ID)
    localStorage.removeItem(STORAGE_USER_TYPE)
  }

  // 仅在页面刷新时懒加载用户信息，不清除认证状态（由 HTTP 拦截器处理 401 跳转）
  async function fetchUserInfo() {
    if (!token.value) return
    try {
      user.value = await authApi.me()
      applyAuthIdentity(user.value)
    } catch {
      // 401 已由 HTTP 拦截器处理（跳转登录），这里静默忽略
    }
  }

  // 登录：直接从响应读取 token / tenantId / userType，不 await fetchUserInfo（避免导航冲突导致空白页）
  async function login(username: string, password: string, tenantCode?: string | null) {
    const code = tenantCode ?? resolveTenantCodeFromHost()
    const resp = await authApi.login({ username, password }, code)
    setToken(resp.token)
    applyAuthIdentity(resp)
    // 异步加载用户详情，不阻塞导航
    fetchUserInfo().catch(() => {})
  }

  function logout() {
    clearAuth()
  }

  return {
    token,
    tenantId,
    userType,
    user,
    isLoggedIn,
    isSuperAdmin,
    isTenantAdmin,
    isMerchantUser,
    permissionSet,
    hasPermission,
    getPortalHomePath: () => getPortalHomePath(userType.value),
    setToken,
    setTenantId,
    setUserType,
    clearAuth,
    fetchUserInfo,
    login,
    logout,
  }
})
