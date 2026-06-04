<template>
  <aside class="sidebar" :class="{ collapsed: appStore.sidebarCollapsed }">
    <div class="sidebar-logo">
      <div class="logo-icon">
        <el-icon size="24"><Money /></el-icon>
      </div>
      <transition name="fade">
        <span v-show="!appStore.sidebarCollapsed" class="logo-text">Huixinpay</span>
      </transition>
    </div>

    <el-menu
      :default-active="activeMenu"
      :collapse="appStore.sidebarCollapsed"
      :collapse-transition="false"
      background-color="transparent"
      text-color="#475569"
      active-text-color="#2563eb"
      class="sidebar-menu"
      router
    >
      <el-menu-item index="/merchant/home">
        <el-icon><DataLine /></el-icon>
        <template #title>首页概览</template>
      </el-menu-item>
      <el-menu-item index="/merchant/pay-orders">
        <el-icon><CreditCard /></el-icon>
        <template #title>代收订单</template>
      </el-menu-item>
      <el-menu-item index="/merchant/withdraw-orders">
        <el-icon><Money /></el-icon>
        <template #title>代付订单</template>
      </el-menu-item>
      <el-menu-item index="/merchant/ledger">
        <el-icon><List /></el-icon>
        <template #title>资金流水</template>
      </el-menu-item>
      <el-menu-item index="/merchant/settings">
        <el-icon><Setting /></el-icon>
        <template #title>账户设置</template>
      </el-menu-item>
      <el-sub-menu v-if="showSystemMenu" index="merchant-system">
        <template #title>
          <el-icon><UserFilled /></el-icon>
          <span>系统管理</span>
        </template>
        <el-menu-item v-if="canUserView" index="/merchant/system/users">子账号</el-menu-item>
        <el-menu-item v-if="canRoleView" index="/merchant/system/roles">角色管理</el-menu-item>
      </el-sub-menu>
    </el-menu>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Money, DataLine, CreditCard, List, Setting, UserFilled } from '@element-plus/icons-vue'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const appStore = useAppStore()
const authStore = useAuthStore()

const canUserView = computed(() => authStore.hasPermission('merchant.system.user.view'))
const canRoleView = computed(() => authStore.hasPermission('merchant.system.role.view'))
const showSystemMenu = computed(() => canUserView.value || canRoleView.value)

const activeMenu = computed(() => route.path)
</script>

<style scoped>
.sidebar {
  position: fixed;
  left: 0;
  top: 0;
  bottom: 0;
  width: 220px;
  background: #ffffff;
  border-right: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  transition: width 0.3s ease;
  z-index: 100;
  overflow: hidden;
  box-shadow: 1px 0 4px rgba(0, 0, 0, 0.06);
}

.sidebar.collapsed {
  width: 64px;
}

.sidebar-logo {
  display: flex;
  align-items: center;
  padding: 0 16px;
  height: 64px;
  gap: 10px;
  border-bottom: 1px solid #f1f5f9;
  flex-shrink: 0;
}

.logo-icon {
  width: 36px;
  height: 36px;
  background: linear-gradient(135deg, #3b82f6, #6366f1);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  flex-shrink: 0;
}

.logo-text {
  font-size: 15px;
  font-weight: 600;
  color: #1e293b;
  white-space: nowrap;
  overflow: hidden;
}

.sidebar-menu {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  border-right: none !important;
  padding: 8px 0;
}

.sidebar-menu::-webkit-scrollbar {
  width: 4px;
}

.sidebar-menu::-webkit-scrollbar-track {
  background: transparent;
}

.sidebar-menu::-webkit-scrollbar-thumb {
  background: #e2e8f0;
  border-radius: 2px;
}

:deep(.el-menu-item) {
  height: 44px;
  line-height: 44px;
  border-radius: 6px;
  margin: 2px 8px;
  padding: 0 12px !important;
  width: calc(100% - 16px);
  box-sizing: border-box;
  color: #475569;
}

:deep(.el-menu-item:hover) {
  background: #eff6ff !important;
  color: #2563eb !important;
}

:deep(.el-menu-item.is-active) {
  background: #dbeafe !important;
  color: #2563eb !important;
  font-weight: 500;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
