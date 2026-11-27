import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { RouteLocationNormalized } from 'vue-router'
import { useAuthStore, getPortalHomePath } from '@/stores/auth'
import { MOBILE_MEDIA_QUERY } from '@/utils/viewport'

export interface TabItem {
  path: string
  title: string
  name: string
}

const TENANT_HOME: TabItem = { path: '/dashboard', title: '数据概览', name: 'Dashboard' }
const SUPER_HOME: TabItem = { path: '/platform/tenants', title: '租户管理', name: 'PlatformTenants' }
const MERCHANT_HOME: TabItem = { path: '/merchant/home', title: '首页概览', name: 'MerchantHome' }
const AGENT_HOME: TabItem = { path: '/agent/home', title: '首页概览', name: 'AgentHome' }
const CODE_MERCHANT_HOME: TabItem = { path: '/code-merchant/home', title: '首页概览', name: 'CodeMerchantHome' }

function getHomeTab(): TabItem {
  const ut = localStorage.getItem('userType')
  if (ut === 'merchant_user') return { ...MERCHANT_HOME }
  if (ut === 'agent_user') return { ...AGENT_HOME }
  if (ut === 'code_merchant') return { ...CODE_MERCHANT_HOME }
  if (ut === 'super_admin') return { ...SUPER_HOME }
  return { ...TENANT_HOME }
}

export const useAppStore = defineStore('app', () => {
  const homeTab = ref<TabItem>(getHomeTab())
  const sidebarCollapsed = ref(false)
  const isMobile = ref(false)
  const mobileNavOpen = ref(false)
  const tabs = ref<TabItem[]>([{ ...homeTab.value }])
  const activeTabPath = ref(homeTab.value.path)

  const cachedPages = computed(() => tabs.value.map((t) => t.name).filter(Boolean))

  function applyMobileMatch(matches: boolean) {
    isMobile.value = matches
    if (!matches) mobileNavOpen.value = false
  }

  let viewportInited = false
  function initViewport() {
    if (viewportInited || typeof window === 'undefined') return
    viewportInited = true
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY)
    applyMobileMatch(mq.matches)
    mq.addEventListener('change', (e) => applyMobileMatch(e.matches))
  }

  function toggleSidebar() {
    if (isMobile.value) {
      mobileNavOpen.value = !mobileNavOpen.value
      return
    }
    sidebarCollapsed.value = !sidebarCollapsed.value
  }

  function closeMobileNav() {
    mobileNavOpen.value = false
  }

  // 登录/登出后重置首页 tab
  function resetHomeTab() {
    const authStore = useAuthStore()
    const path = getPortalHomePath(authStore.userType)
    homeTab.value =
      path === '/merchant/home' ? { ...MERCHANT_HOME }
      : path === '/agent/home' ? { ...AGENT_HOME }
      : path === '/code-merchant/home' ? { ...CODE_MERCHANT_HOME }
      : path === '/platform/tenants' ? { ...SUPER_HOME }
      : { ...TENANT_HOME }
    tabs.value = [{ ...homeTab.value }]
    activeTabPath.value = homeTab.value.path
  }

  function addTab(route: RouteLocationNormalized) {
    if (route.meta?.hidden) return
    const path = route.path
    const title = (route.meta?.title as string) || (route.name as string) || path
    const name = (route.name as string) || ''
    const exists = tabs.value.some((t) => t.path === path)
    if (!exists) {
      tabs.value.push({ path, title, name })
    }
  }

  function removeTab(path: string) {
    if (path === homeTab.value.path) return
    const idx = tabs.value.findIndex((t) => t.path === path)
    if (idx === -1) return
    tabs.value.splice(idx, 1)
    if (activeTabPath.value === path) {
      const next = tabs.value[idx] ?? tabs.value[idx - 1] ?? tabs.value[0]
      activeTabPath.value = next?.path ?? homeTab.value.path
    }
  }

  function removeOtherTabs(path: string) {
    tabs.value = tabs.value.filter((t) => t.path === homeTab.value.path || t.path === path)
    if (!tabs.value.some((t) => t.path === activeTabPath.value)) {
      activeTabPath.value = path
    }
  }

  function removeAllTabs() {
    tabs.value = [{ ...homeTab.value }]
    activeTabPath.value = homeTab.value.path
  }

  function setActiveTab(path: string) {
    activeTabPath.value = path
  }

  function clearTabs() {
    removeAllTabs()
  }

  if (typeof window !== 'undefined') initViewport()

  return {
    homeTab,
    sidebarCollapsed,
    isMobile,
    mobileNavOpen,
    tabs,
    activeTabPath,
    cachedPages,
    toggleSidebar,
    closeMobileNav,
    initViewport,
    resetHomeTab,
    addTab,
    removeTab,
    removeOtherTabs,
    removeAllTabs,
    setActiveTab,
    clearTabs,
  }
})
