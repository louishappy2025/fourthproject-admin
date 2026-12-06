import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { applyApiBaseUrl } from '@/api/http'
import { publicApi } from '@/api/public'
import type { PublicTenantInfo } from '@/types'
import { applySettlementProfile, settlementCurrency, settlementDigits, settlementLocale, settlementTimezone } from '@/utils/settlement'

const DEFAULT_SYSTEM_NAME = 'Huixinpay'
const DEFAULT_DOCUMENT_TITLE = 'huixinpay管理系统'
const STORAGE_SYSTEM_NAME = 'systemName'

let inflight: Promise<void> | null = null

/** 当前页面的专属网关，例如 didi1.com → https://api.didi1.com。本地开发不猜。 */
function sameSiteApiBase(hostname: string): string | null {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '')
  if (!host || host === 'localhost' || host.endsWith('.localhost') || /^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    return null
  }
  const base = `https://api.${host}`
  const configured = String(import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
  if (!configured || configured === base) return null
  return base
}

async function loadTenantInfo(hostname: string): Promise<PublicTenantInfo> {
  const sameSite = sameSiteApiBase(hostname)
  if (sameSite) {
    try {
      const info = await publicApi.getTenantInfo(hostname, sameSite)
      if (info?.tenantCode) return info
    } catch {
      // 专属网关被拦或不可达时，再问默认网关
    }
  }
  return publicApi.getTenantInfo(hostname)
}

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
    applySettlementProfile(null)
  }

  async function loadByDomain() {
    loading.value = true
    try {
      const info = await loadTenantInfo(window.location.hostname)
      tenantCode.value = info.tenantCode
      tenantName.value = info.tenantName
      applySystemName(info.systemName)
      applySettlementProfile({
        currency: info.currency ?? undefined,
        digits: info.currencyDigits ?? undefined,
        timezone: info.timezone ?? undefined,
        locale: info.locale ?? undefined,
      })
      applyApiBaseUrl(info.apiDomain)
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
    currency: computed(settlementCurrency),
    currencyDigits: computed(settlementDigits),
    timezone: computed(settlementTimezone),
    locale: computed(settlementLocale),
    applySystemName,
    resolveByDomain,
  }
})
