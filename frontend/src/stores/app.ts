import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { RouteLocationNormalized } from 'vue-router'

export interface TabItem {
  path: string
  title: string
  name: string
}

const HOME_TAB: TabItem = { path: '/dashboard', title: '数据概览', name: 'Dashboard' }

export const useAppStore = defineStore('app', () => {
  const sidebarCollapsed = ref(false)
  const tabs = ref<TabItem[]>([{ ...HOME_TAB }])
  const activeTabPath = ref('/dashboard')

  const cachedPages = computed(() => tabs.value.map((t) => t.name).filter(Boolean))

  function toggleSidebar() {
    sidebarCollapsed.value = !sidebarCollapsed.value
  }

  function addTab(route: RouteLocationNormalized) {
    if (route.meta?.hidden) return
    const path = route.path
    const title = (route.meta?.title as string) || route.name as string || path
    const name = route.name as string || ''
    const exists = tabs.value.some((t) => t.path === path)
    if (!exists) {
      tabs.value.push({ path, title, name })
    }
  }

  function removeTab(path: string) {
    if (path === HOME_TAB.path) return
    const idx = tabs.value.findIndex((t) => t.path === path)
    if (idx === -1) return
    tabs.value.splice(idx, 1)
    if (activeTabPath.value === path) {
      const next = tabs.value[idx] ?? tabs.value[idx - 1] ?? tabs.value[0]
      activeTabPath.value = next?.path ?? HOME_TAB.path
    }
  }

  function removeOtherTabs(path: string) {
    tabs.value = tabs.value.filter((t) => t.path === HOME_TAB.path || t.path === path)
    if (!tabs.value.some((t) => t.path === activeTabPath.value)) {
      activeTabPath.value = path
    }
  }

  function removeAllTabs() {
    tabs.value = [{ ...HOME_TAB }]
    activeTabPath.value = HOME_TAB.path
  }

  function setActiveTab(path: string) {
    activeTabPath.value = path
  }

  function clearTabs() {
    removeAllTabs()
  }

  return {
    sidebarCollapsed,
    tabs,
    activeTabPath,
    cachedPages,
    toggleSidebar,
    addTab,
    removeTab,
    removeOtherTabs,
    removeAllTabs,
    setActiveTab,
    clearTabs,
  }
})
