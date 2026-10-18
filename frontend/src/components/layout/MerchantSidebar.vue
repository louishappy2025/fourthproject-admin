<template>
  <aside
    class="sidebar layout-sidebar"
    :class="{ collapsed: appStore.sidebarCollapsed && !appStore.isMobile, 'mobile-open': appStore.mobileNavOpen }"
  >
    <div class="sidebar-logo">
      <div class="logo-icon">
        <el-icon size="24"><Money /></el-icon>
      </div>
      <transition name="sidebar-fade">
        <div v-show="!appStore.sidebarCollapsed || appStore.isMobile" class="logo-brand">
          <span class="logo-text" :title="tenantStore.displayName">{{ tenantStore.displayName }}</span>
          <span class="logo-sub">商户门户</span>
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
      <el-menu-item index="/merchant/home">
        <el-icon><DataLine /></el-icon>
        <template #title>首页概览</template>
      </el-menu-item>
      <el-menu-item v-if="canPayOrders" index="/merchant/pay-orders">
        <el-icon><CreditCard /></el-icon>
        <template #title>代收订单</template>
      </el-menu-item>
      <el-menu-item v-if="canWithdrawOrders" index="/merchant/withdraw-orders">
        <el-icon><Money /></el-icon>
        <template #title>代付订单</template>
      </el-menu-item>
      <el-menu-item v-if="canLedger" index="/merchant/ledger">
        <el-icon><List /></el-icon>
        <template #title>资金流水</template>
      </el-menu-item>
      <el-menu-item v-if="canUsdtRecharge" index="/merchant/usdt-recharge">
        <el-icon><Coin /></el-icon>
        <template #title>U 充值</template>
      </el-menu-item>
      <el-menu-item v-if="canPrepay" index="/merchant/prepay">
        <el-icon><Wallet /></el-icon>
        <template #title>预付记录</template>
      </el-menu-item>
      <el-menu-item v-if="canReport" index="/merchant/report">
        <el-icon><TrendCharts /></el-icon>
        <template #title>商户报表</template>
      </el-menu-item>
      <el-menu-item v-if="canSettings" index="/merchant/settings">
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
import { Money, DataLine, CreditCard, List, Setting, UserFilled, Coin, TrendCharts, Wallet } from '@element-plus/icons-vue'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'
import { useTenantStore } from '@/stores/tenant'

const route = useRoute()
const appStore = useAppStore()
const authStore = useAuthStore()
const tenantStore = useTenantStore()

const canPayOrders = computed(() => authStore.hasPermission('merchant.order.view'))
const canWithdrawOrders = computed(() => authStore.hasPermission('merchant.withdraw.view'))
const canLedger = computed(() => authStore.hasPermission('merchant.ledger.view'))
const canUsdtRecharge = computed(() =>
  authStore.hasPermission('merchant.usdt_recharge.view') ||
  authStore.hasPermission('merchant.usdt_recharge.submit'),
)
const canPrepay = computed(() =>
  authStore.hasPermission('merchant.prepay.view') ||
  authStore.hasPermission('merchant.prepay.submit'),
)
const canReport = computed(() => authStore.hasPermission('merchant.report.view'))
const canSettings = computed(() => authStore.hasPermission('merchant.self.view'))
const canUserView = computed(() => authStore.hasPermission('merchant.system.user.view'))
const canRoleView = computed(() => authStore.hasPermission('merchant.system.role.view'))
const showSystemMenu = computed(() => canUserView.value || canRoleView.value)

const activeMenu = computed(() => route.path)
</script>
