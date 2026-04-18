<template>
  <aside class="sidebar" :class="{ collapsed: appStore.sidebarCollapsed }">
    <!-- Logo -->
    <div class="sidebar-logo">
      <div class="logo-icon">
        <el-icon size="24"><Money /></el-icon>
      </div>
      <transition name="fade">
        <span v-show="!appStore.sidebarCollapsed" class="logo-text">FourSide Admin</span>
      </transition>
    </div>

    <!-- Navigation -->
    <el-menu
      :default-active="activeMenu"
      :collapse="appStore.sidebarCollapsed"
      :collapse-transition="false"
      background-color="transparent"
      text-color="#9ca3af"
      active-text-color="#60a5fa"
      class="sidebar-menu"
      router
    >
      <!-- ===== 超级管理员菜单（跨租户只读 + 平台管理）===== -->
      <template v-if="authStore.isSuperAdmin">
        <!-- 租户管理 -->
        <el-menu-item index="/platform/tenants">
          <el-icon><Grid /></el-icon>
          <template #title>租户管理</template>
        </el-menu-item>

        <!-- 数据概览 -->
        <el-menu-item index="/dashboard">
          <el-icon><DataLine /></el-icon>
          <template #title>数据概览</template>
        </el-menu-item>

        <!-- 支付管理（只读）-->
        <el-sub-menu index="pay">
          <template #title>
            <el-icon><CreditCard /></el-icon>
            <span>支付管理</span>
          </template>
          <el-menu-item index="/pay/orders">支付订单</el-menu-item>
          <el-menu-item index="/pay/merchants">支付商户</el-menu-item>
          <el-menu-item index="/pay/suppliers">支付供应商</el-menu-item>
          <el-menu-item index="/pay/channels">支付通道</el-menu-item>
          <el-menu-item index="/pay/products">支付产品</el-menu-item>
          <el-menu-item index="/pay/cashier">收银台(支付)</el-menu-item>
          <el-menu-item index="/pay/repair-logs">补单日志(支付)</el-menu-item>
        </el-sub-menu>

        <!-- 代付管理（只读）-->
        <el-sub-menu index="withdraw">
          <template #title>
            <el-icon><Money /></el-icon>
            <span>代付管理</span>
          </template>
          <el-menu-item index="/withdraw/orders">代付订单</el-menu-item>
          <el-menu-item index="/withdraw/merchants">代付商户</el-menu-item>
          <el-menu-item v-if="showWithdrawDfAdminMenu" index="/withdraw/df-admins">代付管理员</el-menu-item>
          <el-menu-item index="/withdraw/suppliers">代付供应商</el-menu-item>
          <el-menu-item index="/withdraw/channels">代付通道</el-menu-item>
          <el-menu-item index="/withdraw/products">代付产品</el-menu-item>
          <el-menu-item index="/withdraw/cashier">收银台(代付)</el-menu-item>
          <el-menu-item index="/withdraw/repair-logs">补单日志(代付)</el-menu-item>
        </el-sub-menu>

        <!-- 账单管理（只读）-->
        <el-sub-menu index="bill">
          <template #title>
            <el-icon><Document /></el-icon>
            <span>账单管理</span>
          </template>
          <el-menu-item index="/bill/system">系统账单</el-menu-item>
          <el-menu-item index="/bill/customer">商户账单</el-menu-item>
          <el-menu-item index="/bill/ledger-tx">账本流水</el-menu-item>
          <el-menu-item index="/bill/ledger-adjust">调账记录</el-menu-item>
          <el-menu-item index="/bill/ledger-prepay">预付记录</el-menu-item>
        </el-sub-menu>

        <!-- 数据分析 -->
        <el-menu-item index="/analytics">
          <el-icon><TrendCharts /></el-icon>
          <template #title>数据分析</template>
        </el-menu-item>

        <!-- 实时监控 -->
        <el-menu-item index="/realtime">
          <el-icon><VideoPlay /></el-icon>
          <template #title>实时监控</template>
        </el-menu-item>

        <!-- 平台角色与用户 -->
        <el-sub-menu index="system">
          <template #title>
            <el-icon><Setting /></el-icon>
            <span>平台账号管理</span>
          </template>
          <el-menu-item index="/system/roles">角色管理</el-menu-item>
          <el-menu-item index="/system/users">用户管理</el-menu-item>
        </el-sub-menu>

        <!-- 系统监控 -->
        <el-sub-menu index="monitor">
          <template #title>
            <el-icon><Monitor /></el-icon>
            <span>系统监控</span>
          </template>
          <el-menu-item index="/security">IP 安全管理</el-menu-item>
          <el-menu-item index="/monitor/login-logs">登录日志</el-menu-item>
          <el-menu-item index="/monitor/op-logs">操作日志</el-menu-item>
        </el-sub-menu>
      </template>

      <!-- ===== 租户管理员菜单 ===== -->
      <template v-else>
        <!-- Dashboard -->
        <el-menu-item index="/dashboard">
          <el-icon><DataLine /></el-icon>
          <template #title>数据概览</template>
        </el-menu-item>

        <!-- 支付管理 -->
        <el-sub-menu index="pay">
          <template #title>
            <el-icon><CreditCard /></el-icon>
            <span>支付管理</span>
          </template>
          <el-menu-item index="/pay/orders">支付订单</el-menu-item>
          <el-menu-item index="/pay/merchants">支付商户</el-menu-item>
          <el-menu-item index="/pay/suppliers">支付供应商</el-menu-item>
          <el-menu-item index="/pay/channels">支付通道</el-menu-item>
          <el-menu-item index="/pay/products">支付产品</el-menu-item>
          <el-menu-item index="/pay/cashier">收银台(支付)</el-menu-item>
          <el-menu-item index="/pay/repair-logs">补单日志(支付)</el-menu-item>
        </el-sub-menu>

        <!-- 代付管理 -->
        <el-sub-menu index="withdraw">
          <template #title>
            <el-icon><Money /></el-icon>
            <span>代付管理</span>
          </template>
          <el-menu-item index="/withdraw/orders">代付订单</el-menu-item>
          <el-menu-item index="/withdraw/merchants">代付商户</el-menu-item>
          <el-menu-item v-if="showWithdrawDfAdminMenu" index="/withdraw/df-admins">代付管理员</el-menu-item>
          <el-menu-item index="/withdraw/suppliers">代付供应商</el-menu-item>
          <el-menu-item index="/withdraw/channels">代付通道</el-menu-item>
          <el-menu-item index="/withdraw/products">代付产品</el-menu-item>
          <el-menu-item index="/withdraw/cashier">收银台(代付)</el-menu-item>
          <el-menu-item index="/withdraw/repair-logs">补单日志(代付)</el-menu-item>
        </el-sub-menu>

        <!-- 账单管理 -->
        <el-sub-menu index="bill">
          <template #title>
            <el-icon><Document /></el-icon>
            <span>账单管理</span>
          </template>
          <el-menu-item index="/bill/system">系统账单</el-menu-item>
          <el-menu-item index="/bill/customer">商户账单</el-menu-item>
          <el-menu-item index="/bill/ledger-tx">账本流水</el-menu-item>
          <el-menu-item index="/bill/ledger-adjust">调账记录</el-menu-item>
          <el-menu-item index="/bill/ledger-prepay">预付记录</el-menu-item>
        </el-sub-menu>

        <!-- 数据分析 -->
        <el-menu-item index="/analytics">
          <el-icon><TrendCharts /></el-icon>
          <template #title>数据分析</template>
        </el-menu-item>

        <!-- 实时监控 -->
        <el-menu-item index="/realtime">
          <el-icon><VideoPlay /></el-icon>
          <template #title>实时监控</template>
        </el-menu-item>

        <!-- 系统管理 -->
        <el-sub-menu index="system">
          <template #title>
            <el-icon><Setting /></el-icon>
            <span>系统管理</span>
          </template>
          <el-menu-item index="/system/roles">角色管理</el-menu-item>
          <el-menu-item index="/system/users">用户管理</el-menu-item>
          <el-menu-item index="/system/agents">代理管理</el-menu-item>
        </el-sub-menu>

        <!-- 配置管理 -->
        <el-sub-menu index="config">
          <template #title>
            <el-icon><Tools /></el-icon>
            <span>配置管理</span>
          </template>
          <el-menu-item index="/config/sys">系统配置</el-menu-item>
          <el-menu-item index="/config/robot">机器人配置</el-menu-item>
          <el-menu-item index="/robot-admins">机器人管理员</el-menu-item>
        </el-sub-menu>

        <!-- 安全 & 监控 -->
        <el-sub-menu index="monitor">
          <template #title>
            <el-icon><Monitor /></el-icon>
            <span>系统监控</span>
          </template>
          <el-menu-item index="/security">IP 安全管理</el-menu-item>
          <el-menu-item index="/monitor/login-logs">登录日志</el-menu-item>
          <el-menu-item index="/monitor/op-logs">操作日志</el-menu-item>
        </el-sub-menu>
      </template>
    </el-menu>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'
import {
  DataLine, CreditCard, Document, TrendCharts,
  Setting, Tools, Monitor, Money, Grid, VideoPlay,
} from '@element-plus/icons-vue'

const appStore = useAppStore()
const authStore = useAuthStore()
const route = useRoute()
const activeMenu = computed(() => route.path)

/** 代付管理员：需 API 权限；超管始终可见 */
const showWithdrawDfAdminMenu = computed(
  () =>
    authStore.isSuperAdmin ||
    authStore.hasPermission('withdraw.df_admin.view') ||
    authStore.hasPermission('withdraw.df_admin.manage'),
)
</script>

<style scoped>
.sidebar {
  position: fixed;
  left: 0;
  top: 0;
  bottom: 0;
  width: 220px;
  background: linear-gradient(180deg, #141824 0%, #0d1117 100%);
  border-right: 1px solid rgba(255, 255, 255, 0.06);
  display: flex;
  flex-direction: column;
  transition: width 0.3s ease;
  z-index: 100;
  overflow: hidden;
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
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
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
  color: #f1f5f9;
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
  background: rgba(255, 255, 255, 0.1);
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
}

:deep(.el-menu-item:hover) {
  background: rgba(96, 165, 250, 0.1) !important;
  color: #93c5fd !important;
}

:deep(.el-menu-item.is-active) {
  background: rgba(59, 130, 246, 0.2) !important;
  color: #60a5fa !important;
}

:deep(.el-sub-menu__title) {
  height: 44px;
  line-height: 44px;
  border-radius: 6px;
  margin: 2px 8px;
  padding: 0 12px !important;
  width: calc(100% - 16px);
  box-sizing: border-box;
}

:deep(.el-sub-menu__title:hover) {
  background: rgba(96, 165, 250, 0.08) !important;
  color: #93c5fd !important;
}

:deep(.el-sub-menu .el-menu-item) {
  padding-left: 40px !important;
  height: 38px;
  line-height: 38px;
  font-size: 13px;
}

:deep(.el-menu--collapse .el-sub-menu__title) {
  padding: 0 !important;
  display: flex;
  justify-content: center;
  width: 48px;
  margin: 2px 8px;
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
