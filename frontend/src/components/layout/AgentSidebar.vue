<template>
  <aside
    class="sidebar layout-sidebar"
    :class="{ collapsed: appStore.sidebarCollapsed && !appStore.isMobile, 'mobile-open': appStore.mobileNavOpen }"
  >
    <div class="sidebar-logo">
      <div class="logo-icon">
        <el-icon size="24"><UserFilled /></el-icon>
      </div>
      <transition name="sidebar-fade">
        <div v-show="!appStore.sidebarCollapsed || appStore.isMobile" class="logo-brand">
          <span class="logo-text" :title="tenantStore.displayName">{{ tenantStore.displayName }}</span>
          <span class="logo-sub">代理控制台</span>
        </div>
      </transition>
    </div>

    <el-menu
      :default-active="activeMenu"
      :collapse="appStore.sidebarCollapsed && !appStore.isMobile"
      :collapse-transition="false"
      background-color="transparent"
      text-color="#475569"
      active-text-color="#2563eb"
      class="sidebar-menu"
      router
      @select="appStore.closeMobileNav()"
    >
      <el-menu-item index="/agent/home">
        <el-icon><DataLine /></el-icon>
        <template #title>首页概览</template>
      </el-menu-item>
      <el-menu-item index="/agent/pay-merchants">
        <el-icon><CreditCard /></el-icon>
        <template #title>代收商户</template>
      </el-menu-item>
      <el-menu-item index="/agent/withdraw-merchants">
        <el-icon><Money /></el-icon>
        <template #title>代付商户</template>
      </el-menu-item>
      <el-menu-item index="/agent/pay-orders">
        <el-icon><Tickets /></el-icon>
        <template #title>代收订单</template>
      </el-menu-item>
      <el-menu-item index="/agent/withdraw-orders">
        <el-icon><Tickets /></el-icon>
        <template #title>代付订单</template>
      </el-menu-item>
      <el-menu-item index="/agent/ledger">
        <el-icon><List /></el-icon>
        <template #title>佣金流水</template>
      </el-menu-item>
    </el-menu>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { UserFilled, DataLine, CreditCard, Money, List, Tickets } from '@element-plus/icons-vue'
import { useAppStore } from '@/stores/app'
import { useTenantStore } from '@/stores/tenant'

const route = useRoute()
const appStore = useAppStore()
const tenantStore = useTenantStore()

const activeMenu = computed(() => route.path)
</script>
