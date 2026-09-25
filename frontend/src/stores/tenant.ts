import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { publicApi } from '@/api/public'

const DEFAULT_SYSTEM_NAME = 'Huixinpay'
const DEFAULT_DOCUMENT_TITLE = 'huixinpay管理系统'
const STORAGE_SYSTEM_NAME = 'systemName'

let inflight: Promise<void> | null = null

export const useTenantStore = defineStore('tenant', () => {
  const tenantCode = ref<string | null>(null)
  const tenantName = ref<string | null>(null)
  const systemName = ref<string | null>(localStorage.getItem(STORAGE_SYSTEM_NAME))
  const domainReady = ref(false)
  const loading = ref(false)

  const displayName = computed(() => systemName.value?.trim() || DEFAULT_SYSTEM_NAME)

  function applySystemName(name: string | null | undefined) {
    const next = name?.trim() || null
    systemName.value = next
    if (next) localStorage.setItem(STORAGE_SYSTEM_NAME, next)
    else localStorage.removeItem(STORAGE_SYSTEM_NAME)
    document.title = next || DEFAULT_DOCUMENT_TITLE
  }

  function applyPlatformEntry() {
    tenantCode.value = null
    tenantName.value = null
    applySystemName(null)
  }

  async function loadByDomain() {
    loading.value = true
    try {
      const info = await publicApi.getTenantInfo(window.location.hostname)
      tenantCode.value = info.tenantCode
      tenantName.value = info.tenantName
      applySystemName(info.systemName)
    } catch {
      // 未登记或接口失败：按总台入口（不带 X-Tenant-Code）
      applyPlatformEntry()
    } finally {
      loading.value = false
      domainReady.value = true
    }
  }

  async function resolveByDomain() {
    if (domainReady.value) return
    if (inflight) return inflight
    inflight = loadByDomain()
    try {
      await inflight
    } finally {
      inflight = null
    }
  }

  return {
    tenantCode,
    tenantName,
    systemName,
    displayName,
    domainReady,
    loading,
    applySystemName,
    resolveByDomain,
  }
})
