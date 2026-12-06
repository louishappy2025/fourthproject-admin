import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { AdminUser, AgentLoginResp, AgentProfile, LoginResp, UserType } from '@/types'
import { authApi } from '@/api/auth'
import { agentPortalApi } from '@/api/agentPortal'
import { useTenantStore } from '@/stores/tenant'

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
  if (raw === 'super_admin' || raw === 'tenant_admin' || raw === 'merchant_user' || raw === 'agent_user' || raw === 'code_merchant') {
    return raw
  }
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
  if (userType === 'agent_user') return '/agent/home'
  if (userType === 'code_merchant') return '/code-merchant/home'
  if (userType === 'super_admin') return '/platform/tenants'
  return '/dashboard'
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string>(localStorage.getItem(STORAGE_TOKEN) || '')
  const tenantId = ref<number | null>(readStoredTenantId())
  const userType = ref<UserType | null>(readStoredUserType())
  const user = ref<AdminUser | null>(null)
  const agentProfile = ref<AgentProfile | null>(null)

  const isLoggedIn = computed(() => !!token.value)
  const isSuperAdmin = computed(() => userType.value === 'super_admin')
  const isTenantAdmin = computed(() => userType.value === 'tenant_admin')
  const isMerchantUser = computed(() => userType.value === 'merchant_user')
  const isAgentUser = computed(() => userType.value === 'agent_user')
  const isCodeMerchant = computed(() => userType.value === 'code_merchant')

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

  function applyAuthIdentity(source: LoginResp | AdminUser | AgentLoginResp | AgentProfile) {
    if (source.tenantId !== undefined) setTenantId(source.tenantId)
    const resolved = resolveUserType(source)
    if (resolved) setUserType(resolved)
    if ('systemName' in source && source.systemName !== undefined) {
      useTenantStore().applySystemName(source.systemName)
    }
  }

  function clearAuth() {
    token.value = ''
    tenantId.value = null
    userType.value = null
    user.value = null
    agentProfile.value = null
    localStorage.removeItem(STORAGE_TOKEN)
    localStorage.removeItem(STORAGE_TENANT_ID)
    localStorage.removeItem(STORAGE_USER_TYPE)
  }

  function isProfileLoaded(): boolean {
    if (userType.value === 'agent_user') return !!agentProfile.value
    return !!user.value
  }

  async function fetchUserInfo() {
    if (!token.value) return
    try {
      if (userType.value === 'agent_user') {
        agentProfile.value = await agentPortalApi.me()
        applyAuthIdentity(agentProfile.value)
      } else {
        user.value = await authApi.me()
        applyAuthIdentity(user.value)
      }
    } catch {
      // 401 已由 HTTP 拦截器处理（跳转登录），这里静默忽略
    }
  }

  function applyLoginSuccess(resp: LoginResp) {
    if (!resp.token) throw new Error(resp.message || '登录失败：未返回 token')
    setToken(resp.token)
    agentProfile.value = null
    applyAuthIdentity(resp)
    fetchUserInfo().catch(() => {})
  }

  /**
   * 管理员/商户登录。
   * - status=OK：写入 token 并返回
   * - status=NEED_ACTIVATION_CODE：不写 token，由登录页收集激活码后重试
   * - status=NEED_BIND_GOOGLE：不写 token，由登录页引导扫码绑定
   */
  async function login(
    username: string,
    password: string,
    googleCode?: string,
    activationCode?: string,
  ): Promise<LoginResp> {
    const payload = {
      username,
      password,
      ...(googleCode?.trim() ? { googleCode: googleCode.trim() } : {}),
      ...(activationCode?.trim() ? { activationCode: activationCode.trim().toUpperCase() } : {}),
    }
    const resp = await authApi.login(payload, useTenantStore().tenantCode)
    if (resp.status === 'NEED_ACTIVATION_CODE' || resp.status === 'NEED_BIND_GOOGLE') return resp
    applyLoginSuccess(resp)
    return resp
  }

  /** 首次登录：用 bindToken + 谷歌码完成绑定并获取 JWT */
  async function bindGoogle(bindToken: string, googleCode: string): Promise<LoginResp> {
    const resp = await authApi.bindGoogle({ bindToken, googleCode: googleCode.trim() })
    applyLoginSuccess(resp)
    return resp
  }

  async function loginAgent(account: string, password: string) {
    const resp = await agentPortalApi.login({ account, password }, useTenantStore().tenantCode)
    setToken(resp.token)
    user.value = null
    applyAuthIdentity(resp)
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
    agentProfile,
    isLoggedIn,
    isSuperAdmin,
    isTenantAdmin,
    isMerchantUser,
    isAgentUser,
    isCodeMerchant,
    permissionSet,
    hasPermission,
    isProfileLoaded,
    getPortalHomePath: () => getPortalHomePath(userType.value),
    setToken,
    setTenantId,
    setUserType,
    clearAuth,
    fetchUserInfo,
    login,
    bindGoogle,
    loginAgent,
    logout,
  }
})
