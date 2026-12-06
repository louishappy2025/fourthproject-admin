import { computed } from 'vue'
import { useAuthStore } from '@/stores/auth'

/**
 * 租户业务数据与系统配置等权限控制，见 frontend_integration.md
 *
 * - canWrite: 超管对业务数据只读（POST/PUT/DELETE 403），租户管理员可写
 * - canOperateOrders: 总台对代收/代付订单、预付、U 充值只能查看
 * - hasPermission(code): 细粒度权限检查，super_admin 始终返回 true
 */
export function useTenantBusinessWrite() {
  const authStore = useAuthStore()
  const canWrite = computed(() => !authStore.isSuperAdmin)
  const canOperateOrders = computed(() => !authStore.isSuperAdmin)

  function hasPermission(code: string): boolean {
    return authStore.hasPermission(code)
  }

  return { canWrite, canOperateOrders, hasPermission }
}
