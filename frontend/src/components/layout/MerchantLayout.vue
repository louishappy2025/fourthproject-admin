<template>
  <div class="merchant-layout">
    <!-- 顶部导航栏 -->
    <header class="merchant-header">
      <div class="header-brand">
        <el-icon size="22" color="#60a5fa"><Money /></el-icon>
        <span class="brand-name">商户控制台</span>
        <el-tag v-if="merchantAccount" size="small" type="info" style="margin-left: 8px">{{ merchantAccount }}</el-tag>
      </div>

      <nav class="header-nav">
        <router-link
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="nav-item"
          :class="{ active: $route.path === item.to }"
        >
          <el-icon><component :is="item.icon" /></el-icon>
          <span>{{ item.label }}</span>
        </router-link>
      </nav>

      <div class="header-right">
        <el-dropdown @command="handleCommand">
          <div class="user-info">
            <el-avatar :size="30" class="user-avatar">{{ userInitial }}</el-avatar>
            <span class="username">{{ authStore.user?.username }}</span>
            <el-icon class="arrow-icon"><ArrowDown /></el-icon>
          </div>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item disabled>
                <span class="role-badge">商户用户</span>
              </el-dropdown-item>
              <el-dropdown-item command="settings">
                <el-icon><Setting /></el-icon>
                账户设置
              </el-dropdown-item>
              <el-dropdown-item divided command="logout">
                <el-icon><SwitchButton /></el-icon>
                退出登录
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </header>

    <!-- 主内容区域 -->
    <main class="merchant-main">
      <router-view />
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { Money, ArrowDown, SwitchButton, Setting, DataLine, CreditCard, Money as MoneyIcon, List } from '@element-plus/icons-vue'

const authStore = useAuthStore()
const route = useRoute()
const router = useRouter()

const merchantAccount = computed(() => authStore.user?.merchantAccount)
const userInitial = computed(() => (authStore.user?.username || '').charAt(0).toUpperCase())

const navItems = [
  { to: '/merchant/home', label: '首页概览', icon: DataLine },
  { to: '/merchant/pay-orders', label: '代收订单', icon: CreditCard },
  { to: '/merchant/withdraw-orders', label: '代付订单', icon: MoneyIcon },
  { to: '/merchant/ledger', label: '资金流水', icon: List },
  { to: '/merchant/settings', label: '账户设置', icon: Setting },
]

async function handleCommand(command: string) {
  if (command === 'settings') {
    router.push('/merchant/settings')
    return
  }
  if (command === 'logout') {
    await ElMessageBox.confirm('确认退出登录？', '提示', {
      confirmButtonText: '退出',
      cancelButtonText: '取消',
      type: 'warning',
    })
    authStore.logout()
    router.push('/login')
  }
}
</script>

<style scoped>
.merchant-layout {
  min-height: 100vh;
  background: #0f1117;
  display: flex;
  flex-direction: column;
}

.merchant-header {
  height: 60px;
  display: flex;
  align-items: center;
  padding: 0 24px;
  background: #141824;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
  gap: 32px;
  flex-shrink: 0;
  position: sticky;
  top: 0;
  z-index: 100;
}

.header-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}

.brand-name {
  font-size: 16px;
  font-weight: 600;
  color: #e2e8f0;
}

.header-nav {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 7px;
  text-decoration: none;
  font-size: 14px;
  color: #9ca3af;
  transition: all 0.2s;
}

.nav-item:hover {
  color: #e2e8f0;
  background: rgba(255, 255, 255, 0.06);
}

.nav-item.active {
  color: #60a5fa;
  background: rgba(96, 165, 250, 0.12);
  font-weight: 500;
}

.header-right {
  margin-left: auto;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 5px 10px;
  border-radius: 8px;
  transition: background 0.2s;
}

.user-info:hover {
  background: rgba(255, 255, 255, 0.06);
}

.user-avatar {
  background: linear-gradient(135deg, #3b82f6, #6366f1);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
}

.username {
  font-size: 14px;
  color: #e2e8f0;
  font-weight: 500;
}

.arrow-icon {
  color: #6b7280;
  font-size: 12px;
}

.role-badge {
  font-size: 12px;
  color: #34d399;
  background: rgba(52, 211, 153, 0.12);
  padding: 2px 8px;
  border-radius: 4px;
}

.merchant-main {
  flex: 1;
  padding: 24px;
  overflow-y: auto;
}
</style>
