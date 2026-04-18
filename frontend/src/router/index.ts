import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/login',
      name: 'Login',
      component: () => import('@/views/login/LoginView.vue'),
      meta: { requiresAuth: false, title: '登录' },
    },
    {
      path: '/',
      component: () => import('@/components/layout/AppLayout.vue'),
      meta: { requiresAuth: true },
      children: [
        {
          path: '',
          redirect: '/dashboard',
        },
        {
          path: 'dashboard',
          name: 'Dashboard',
          component: () => import('@/views/dashboard/DashboardView.vue'),
          meta: { title: '数据概览', icon: 'DataLine' },
        },
        // 支付管理
        {
          path: 'pay/orders',
          name: 'PayOrders',
          component: () => import('@/views/pay/PayOrderList.vue'),
          meta: { title: '支付订单', icon: 'CreditCard', group: '支付管理' },
        },
        {
          path: 'pay/orders/:platformOrderNo',
          name: 'PayOrderDetail',
          component: () => import('@/views/pay/PayOrderDetail.vue'),
          meta: { title: '支付订单详情', hidden: true },
        },
        {
          path: 'pay/repair-logs',
          name: 'PayRepairLogs',
          component: () => import('@/views/pay/PayRepairLogs.vue'),
          meta: { title: '支付补单', icon: 'RefreshRight', group: '支付管理' },
        },
        {
          path: 'pay/cashier',
          name: 'PayCashier',
          component: () => import('@/views/cashier/PayCashierView.vue'),
          meta: { title: '收银台(支付)', icon: 'Sell', group: '支付管理' },
        },
        {
          path: 'withdraw/orders',
          name: 'WithdrawOrders',
          component: () => import('@/views/withdraw/WithdrawOrderList.vue'),
          meta: { title: '代付订单', icon: 'Money', group: '支付管理' },
        },
        {
          path: 'withdraw/repair-logs',
          name: 'WithdrawRepairLogs',
          component: () => import('@/views/withdraw/WithdrawRepairLogs.vue'),
          meta: { title: '代付补单', icon: 'RefreshLeft', group: '支付管理' },
        },
        {
          path: 'withdraw/cashier',
          name: 'WithdrawCashier',
          component: () => import('@/views/cashier/WithdrawCashierView.vue'),
          meta: { title: '收银台(代付)', icon: 'Wallet', group: '代付管理' },
        },
        // 支付商户
        {
          path: 'pay/merchants',
          name: 'PayMerchants',
          component: () => import('@/views/merchant/MerchantList.vue'),
          meta: { title: '支付商户', icon: 'Shop', group: '支付管理' },
        },
        {
          path: 'pay/merchants/:id',
          name: 'PayMerchantDetail',
          component: () => import('@/views/merchant/MerchantDetail.vue'),
          meta: { title: '支付商户详情', hidden: true },
        },
        // 代付商户
        {
          path: 'withdraw/merchants',
          name: 'WithdrawMerchants',
          component: () => import('@/views/merchant/WithdrawMerchantList.vue'),
          meta: { title: '代付商户', icon: 'Shop', group: '代付管理' },
        },
        {
          path: 'withdraw/merchants/:id',
          name: 'WithdrawMerchantDetail',
          component: () => import('@/views/merchant/WithdrawMerchantDetail.vue'),
          meta: { title: '代付商户详情', hidden: true },
        },
        {
          path: 'withdraw/df-admins',
          name: 'WithdrawDfAdmins',
          component: () => import('@/views/withdraw/WithdrawDfAdminList.vue'),
          meta: { title: '代付管理员', icon: 'User', group: '代付管理' },
        },
        // 代收管理
        {
          path: 'pay/suppliers',
          name: 'PaySuppliers',
          component: () => import('@/views/supplier/SupplierList.vue'),
          meta: { title: '支付供应商', icon: 'OfficeBuilding', group: '支付管理' },
        },
        {
          path: 'pay/channels',
          name: 'PayChannels',
          component: () => import('@/views/channel/ChannelList.vue'),
          meta: { title: '支付通道', icon: 'Switch', group: '支付管理' },
        },
        {
          path: 'pay/products',
          name: 'PayProducts',
          component: () => import('@/views/product/ProductList.vue'),
          meta: { title: '支付产品', icon: 'Goods', group: '支付管理' },
        },
        // 代付管理
        {
          path: 'withdraw/suppliers',
          name: 'WithdrawSuppliers',
          component: () => import('@/views/supplier/WithdrawSupplierList.vue'),
          meta: { title: '代付供应商', icon: 'OfficeBuilding', group: '代付管理' },
        },
        {
          path: 'withdraw/channels',
          name: 'WithdrawChannels',
          component: () => import('@/views/channel/WithdrawChannelList.vue'),
          meta: { title: '代付通道', icon: 'Switch', group: '代付管理' },
        },
        {
          path: 'withdraw/products',
          name: 'WithdrawProducts',
          component: () => import('@/views/product/WithdrawProductList.vue'),
          meta: { title: '代付产品', icon: 'Goods', group: '代付管理' },
        },
        // 账单模块
        {
          path: 'bill/system',
          name: 'SystemBill',
          component: () => import('@/views/bill/SystemBill.vue'),
          meta: { title: '系统账单', icon: 'Document', group: '账单管理' },
        },
        {
          path: 'bill/customer',
          name: 'CustomerBill',
          component: () => import('@/views/bill/CustomerBill.vue'),
          meta: { title: '商户账单', icon: 'DocumentCopy', group: '账单管理' },
        },
        {
          path: 'bill/ledger-tx',
          name: 'LedgerTx',
          component: () => import('@/views/bill/LedgerTx.vue'),
          meta: { title: '账本流水', icon: 'List', group: '账单管理' },
        },
        {
          path: 'bill/ledger-adjust',
          name: 'LedgerAdjust',
          component: () => import('@/views/bill/LedgerAdjust.vue'),
          meta: { title: '调账记录', icon: 'Edit', group: '账单管理' },
        },
        {
          path: 'bill/ledger-prepay',
          name: 'LedgerPrepay',
          component: () => import('@/views/bill/LedgerPrepay.vue'),
          meta: { title: '预付记录', icon: 'Wallet', group: '账单管理' },
        },
        // 数据分析
        {
          path: 'analytics',
          name: 'Analytics',
          component: () => import('@/views/analytics/AnalyticsView.vue'),
          meta: { title: '数据分析', icon: 'TrendCharts' },
        },
        // 实时监控
        {
          path: 'realtime',
          name: 'Realtime',
          component: () => import('@/views/realtime/RealtimeView.vue'),
          meta: { title: '实时监控', icon: 'VideoPlay' },
        },
        // 系统管理
        {
          path: 'system/roles',
          name: 'Roles',
          component: () => import('@/views/system/RoleList.vue'),
          meta: { title: '角色管理', icon: 'UserFilled', group: '系统管理' },
        },
        {
          path: 'system/users',
          name: 'Users',
          component: () => import('@/views/system/UserList.vue'),
          meta: { title: '用户管理', icon: 'User', group: '系统管理' },
        },
        {
          path: 'system/agents',
          name: 'Agents',
          component: () => import('@/views/system/AgentList.vue'),
          meta: { title: '代理管理', icon: 'Avatar', group: '系统管理' },
        },
        // 配置管理
        {
          path: 'config/sys',
          name: 'SysConfig',
          component: () => import('@/views/config/SysConfig.vue'),
          meta: { title: '系统配置', icon: 'Setting', group: '配置管理' },
        },
        {
          path: 'config/robot',
          name: 'RobotConfig',
          component: () => import('@/views/config/RobotConfig.vue'),
          meta: { title: '机器人配置', icon: 'Service', group: '配置管理' },
        },
        {
          path: 'robot-admins',
          name: 'RobotAdmins',
          component: () => import('@/views/robot-admin/RobotAdminList.vue'),
          meta: { title: '机器人管理员', icon: 'ChatDotRound', group: '配置管理' },
        },
        // 安全 & 监控
        {
          path: 'security',
          name: 'Security',
          component: () => import('@/views/security/SecurityView.vue'),
          meta: { title: 'IP 安全管理', icon: 'Lock', group: '系统监控' },
        },
        {
          path: 'monitor/login-logs',
          name: 'LoginLogs',
          component: () => import('@/views/monitor/LoginLogs.vue'),
          meta: { title: '登录日志', icon: 'Key', group: '系统监控' },
        },
        {
          path: 'monitor/op-logs',
          name: 'OpLogs',
          component: () => import('@/views/monitor/OpLogs.vue'),
          meta: { title: '操作日志', icon: 'Memo', group: '系统监控' },
        },
        // 平台管理（仅超级管理员）
        {
          path: 'platform/tenants',
          name: 'PlatformTenants',
          component: () => import('@/views/platform/TenantList.vue'),
          meta: { title: '租户管理', icon: 'Grid', group: '平台管理', superAdminOnly: true },
        },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/dashboard',
    },
  ],
})

function getHomePathForRole(): string {
  const raw = localStorage.getItem('tenantId')
  // 已登录且 tenantId 明确为 "null" 字符串 → 超级管理员
  return raw === 'null' ? '/platform/tenants' : '/dashboard'
}

router.beforeEach(async (to) => {
  const token = localStorage.getItem('token')

  if (to.name === 'Login' && token) {
    return { path: getHomePathForRole() }
  }

  if (to.meta.requiresAuth !== false && !token) {
    return { name: 'Login', query: { redirect: to.fullPath } }
  }

  // 刷新后 Pinia 状态清空，需重新拉取 /api/auth/me（避免循环依赖：动态 import store）
  if (to.meta.requiresAuth !== false && token) {
    const { useAuthStore } = await import('@/stores/auth')
    const authStore = useAuthStore()
    if (!authStore.user) {
      await authStore.fetchUserInfo()
    }
    if (!localStorage.getItem('token')) {
      return { name: 'Login', query: { redirect: to.fullPath } }
    }
  }
})

export default router
