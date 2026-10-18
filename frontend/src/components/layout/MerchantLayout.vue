<template>
  <div class="app-layout">
    <div
      class="mobile-nav-mask"
      :class="{ visible: appStore.mobileNavOpen }"
      @click="appStore.closeMobileNav()"
    />
    <MerchantSidebar />
    <div class="main-container" :class="{ collapsed: appStore.sidebarCollapsed }">
      <AppHeader />
      <div @contextmenu.prevent="onTabBarContextMenu">
        <TabBar ref="tabBarRef" />
      </div>
      <main class="page-content">
        <router-view v-slot="{ Component, route }">
          <keep-alive :include="appStore.cachedPages">
            <component :is="Component" :key="route.path" />
          </keep-alive>
        </router-view>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import MerchantSidebar from './MerchantSidebar.vue'
import AppHeader from './AppHeader.vue'
import TabBar from './TabBar.vue'
import { useAppStore } from '@/stores/app'

const appStore = useAppStore()
const route = useRoute()
const tabBarRef = ref<InstanceType<typeof TabBar>>()

watch(
  route,
  (to) => {
    if (to.meta?.hidden) return
    appStore.addTab(to)
    appStore.setActiveTab(to.path)
    appStore.closeMobileNav()
  },
  { immediate: true },
)

function onTabBarContextMenu(e: MouseEvent) {
  tabBarRef.value?.onContextMenu(e)
}
</script>

<style scoped>
.app-layout {
  display: flex;
  height: 100vh;
  background: #f5f7fa;
  overflow: hidden;
}

.main-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  margin-left: 220px;
  transition: margin-left 0.3s ease;
  overflow: hidden;
}

.main-container.collapsed {
  margin-left: 64px;
}

.page-content {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  background: #f5f7fa;
}

@media (max-width: 768px) {
  .main-container,
  .main-container.collapsed {
    margin-left: 0;
  }
  .page-content {
    padding: 12px;
  }
}
</style>
