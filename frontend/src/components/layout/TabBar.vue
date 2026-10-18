<template>
  <div class="tab-bar">
    <el-tabs
      v-model="activeTab"
      type="card"
      class="tab-bar__tabs"
      @tab-click="onTabClick"
      @tab-remove="onTabRemove"
    >
      <el-tab-pane
        v-for="tab in appStore.tabs"
        :key="tab.path"
        :label="tab.title"
        :name="tab.path"
        :closable="tab.path !== homePath"
      />
    </el-tabs>

    <!-- 右键菜单触发区 -->
    <div
      v-if="contextMenu.visible"
      class="tab-bar__context-mask"
      @click="closeContextMenu"
      @contextmenu.prevent="closeContextMenu"
    />
    <div
      v-if="contextMenu.visible"
      class="tab-bar__context-menu"
      :style="{ left: contextMenu.x + 'px', top: contextMenu.y + 'px' }"
    >
      <div class="context-item" @click="closeCurrentTab">
        <el-icon><Close /></el-icon> 关闭当前
      </div>
      <div class="context-item" @click="closeOtherTabs">
        <el-icon><Remove /></el-icon> 关闭其他
      </div>
      <div class="context-item" @click="closeAllTabs">
        <el-icon><Delete /></el-icon> 关闭全部
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { Close, Remove, Delete } from '@element-plus/icons-vue'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'
import type { TabsPaneContext } from 'element-plus'

const appStore = useAppStore()
const authStore = useAuthStore()

const homePath = computed(() => authStore.getPortalHomePath())
const router = useRouter()

const activeTab = computed({
  get: () => appStore.activeTabPath,
  set: (val) => appStore.setActiveTab(val),
})

function onTabClick(pane: TabsPaneContext) {
  const path = pane.paneName as string
  if (path !== router.currentRoute.value.path) {
    router.push(path)
  }
}

function onTabRemove(path: string | number) {
  const removePath = path as string
  const wasActive = appStore.activeTabPath === removePath
  appStore.removeTab(removePath)
  if (wasActive) {
    router.push(appStore.activeTabPath)
  }
}

// 右键菜单
const contextMenu = ref({ visible: false, x: 0, y: 0, targetPath: '' })

function closeContextMenu() {
  contextMenu.value.visible = false
}

function closeCurrentTab() {
  closeContextMenu()
  onTabRemove(contextMenu.value.targetPath)
}

function closeOtherTabs() {
  closeContextMenu()
  appStore.removeOtherTabs(contextMenu.value.targetPath)
  if (router.currentRoute.value.path !== appStore.activeTabPath) {
    router.push(appStore.activeTabPath)
  }
}

function closeAllTabs() {
  closeContextMenu()
  appStore.removeAllTabs()
  router.push(homePath.value)
}

// 将右键事件绑定到标签元素（通过事件委托）
function onContextMenu(e: MouseEvent) {
  const target = (e.target as HTMLElement).closest('.el-tabs__item') as HTMLElement | null
  if (!target) return
  e.preventDefault()
  const tabName = target.getAttribute('id')?.replace(/^tab-/, '')
  if (!tabName) return
  contextMenu.value = { visible: true, x: e.clientX, y: e.clientY, targetPath: tabName }
}

defineExpose({ onContextMenu })
</script>

<style scoped>
.tab-bar {
  position: relative;
  flex-shrink: 0;
  background: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color-light);
  padding: 0 12px;
  user-select: none;
}

.tab-bar__tabs {
  height: 36px;
}

.tab-bar__tabs :deep(.el-tabs__header) {
  margin: 0;
  border-bottom: none;
}

.tab-bar__tabs :deep(.el-tabs__nav-wrap) {
  margin-bottom: 0;
}

@media (max-width: 768px) {
  .tab-bar {
    padding: 0 8px;
    overflow-x: auto;
  }
}

.tab-bar__tabs :deep(.el-tabs__nav-wrap::after) {
  display: none;
}

.tab-bar__tabs :deep(.el-tabs__item) {
  height: 32px;
  line-height: 32px;
  font-size: 13px;
  padding: 0 12px;
  border-radius: 4px 4px 0 0;
  transition: background 0.15s;
}

.tab-bar__tabs :deep(.el-tabs__item.is-active) {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-weight: 500;
}

.tab-bar__context-mask {
  position: fixed;
  inset: 0;
  z-index: 999;
}

.tab-bar__context-menu {
  position: fixed;
  z-index: 1000;
  background: var(--el-bg-color-overlay);
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  box-shadow: var(--el-box-shadow-light);
  padding: 4px 0;
  min-width: 130px;
}

.context-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  font-size: 13px;
  cursor: pointer;
  color: var(--el-text-color-regular);
  transition: background 0.15s;
}

.context-item:hover {
  background: var(--el-fill-color-light);
  color: var(--el-color-primary);
}
</style>
