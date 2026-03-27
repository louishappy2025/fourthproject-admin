import { computed } from 'vue'
import { useAuthStore } from '@/stores/auth'

/**
 * 租户业务数据与系统配置等：超管仅只读（POST/PUT/DELETE 403），见 frontend_integration.md
 */
export function useTenantBusinessWrite() {
  const authStore = useAuthStore()
  const canWrite = computed(() => !authStore.isSuperAdmin)
  return { canWrite }
}
