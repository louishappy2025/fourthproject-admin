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
      path: '/agent/login',
      redirect: (to) => ({ path: '/login', query: to.query }),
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
          path: 'pay/cashier-orders',
          name: 'PayCashierOrders',
          component: () => import('@/views/pay/CashierOrderList.vue'),
          meta: { title: '收银台订单', icon: 'CreditCard', group: '支付管理' },
        },
        {
          path: 'pay/cashier-events',
          name: 'PayCashierEvents',
          component: () => import('@/views/pay/CashierEventFunnel.vue'),
          meta: { title: '会员行为', icon: 'CreditCard', group: '支付管理' },
        },
        {
          path: 'pay/cashier-review',
          name: 'PayCashierReview',
          component: () => import('@/views/pay/CashierReviewQueue.vue'),
          meta: { title: '实时审单', icon: 'CreditCard', group: '支付管理' },
        },
        {
          path: 'pay/cashier-ai-rules',
          name: 'CashierAiReview',
          component: () => import('@/views/pay/CashierAiReview.vue'),
          meta: { title: 'AI 审单', icon: 'CreditCard', group: '支付管理' },
        },
        {
          path: 'pay/cashier-blacklist',
          name: 'CashierUserBlacklist',
          component: () => import('@/views/pay/CashierUserBlacklist.vue'),
          meta: { title: '付款方黑名单', icon: 'Warning', group: '支付管理' },
        },
        {
          path: 'pay/cashier-scam-profiles',
          name: 'CashierScamProfileList',
          component: () => import('@/views/pay/CashierScamProfileList.vue'),
          meta: { title: '骗子画像', icon: 'Warning', group: '支付管理' },
        },
        {
          path: 'pay/cashier-members',
          name: 'CashierMemberList',
          component: () => import('@/views/pay/CashierMemberList.vue'),
          meta: { title: '收银台会员', icon: 'User', group: '支付管理' },
        },
        {
          path: 'pay/receipt-mails',
          name: 'ReceiptMails',
          component: () => import('@/views/pay/ReceiptMailList.vue'),
          meta: { title: '支付宝回单', icon: 'Message', group: '支付管理' },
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
          path: 'withdraw/cashier',
          name: 'WithdrawCashier',
          component: () => import('@/views/cashier/WithdrawCashierView.vue'),
          meta: { title: '收银台(代付)', icon: 'Wallet', group: '代付管理' },
        },
        {
          path: 'withdraw/blacklist',
          name: 'AccountBlacklist',
          component: () => import('@/views/withdraw/AccountBlacklist.vue'),
          meta: { title: '账号黑名单', icon: 'Warning', group: '代付管理' },
        },
        // 支付商户
        {
          path: 'pay/merchants',
          name: 'PayMerchants',
          component: () => import('@/views/merchant/MerchantList.vue'),
          meta: { title: '支付商户', icon: 'Shop', group: '支付管理' },
        },
        {
          path: 'pay/cashier-lines',
          name: 'CashierLines',
          component: () => import('@/views/pay/CashierLineList.vue'),
          meta: { title: '收银台线路', icon: 'Link', group: '支付管理' },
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
          path: 'withdraw/match-priorities',
          name: 'CashierMatchPriority',
          component: () => import('@/views/pay/CashierMatchPriority.vue'),
          meta: { title: '撮合优先级', icon: 'Sort', group: '代付管理' },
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
        {
          path: 'finance/usdt-recharge',
          name: 'UsdtRecharge',
          component: () => import('@/views/finance/UsdtRechargeList.vue'),
          meta: { title: 'U 充值', icon: 'Coin', group: '账单管理' },
        },
        {
          path: 'finance/supplier-prepay',
          name: 'SupplierPrepay',
          component: () => import('@/views/finance/SupplierPrepayList.vue'),
          meta: { title: '供应商预付', icon: 'Wallet', group: '账单管理' },
        },
        {
          path: 'finance/reports',
          name: 'FinanceReports',
          component: () => import('@/views/finance/FinanceReportView.vue'),
          meta: { title: '财务报表', icon: 'DataAnalysis', group: '账单管理' },
        },
        {
          path: 'finance/balance-report',
          name: 'FinanceBalanceReport',
          component: () => import('@/views/finance/BalanceReportView.vue'),
          meta: { title: '每日余额报表', icon: 'Document', group: '账单管理' },
        },
        // 数据分析
        {
          path: 'analytics',
          name: 'Analytics',
          component: () => import('@/views/analytics/AnalyticsView.vue'),
          meta: { title: '实时统计', icon: 'TrendCharts', group: '数据分析' },
        },
        {
          path: 'analytics/pay-daily',
          name: 'PayDailyAnalytics',
          component: () => import('@/views/analytics/PayDailyAnalyticsView.vue'),
          meta: { title: '代收日报', icon: 'TrendCharts', group: '数据分析' },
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
        {
          path: 'system/code-merchants',
          name: 'CodeMerchants',
          component: () => import('@/views/system/CodeMerchantList.vue'),
          meta: { title: '码商管理', icon: 'Wallet', group: '系统管理' },
        },
        {
          path: 'system/merchant-groups',
          name: 'MerchantGroups',
          component: () => import('@/views/system/MerchantGroupList.vue'),
          meta: { title: '商户分组', icon: 'Collection', group: '系统管理' },
        },
        {
          path: 'system/cashier-support',
          name: 'CashierSupportStaff',
          component: () => import('@/views/system/CashierSupportStaffList.vue'),
          meta: { title: '加急客服', icon: 'Service', group: '系统管理' },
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
          path: 'bot-user-commands',
          name: 'BotUserCommands',
          component: () => import('@/views/bot/BotUserCommandList.vue'),
          meta: { title: '机器人命令权限', icon: 'ChatDotRound', group: '配置管理' },
        },
        // 安全 & 监控
        {
          path: 'security',
          name: 'Security',
          component: () => import('@/views/security/SecurityView.vue'),
          meta: { title: 'IP 安全管理', icon: 'Lock', group: '系统监控' },
        },
        {
          path: 'security/login-whitelists',
          name: 'LoginWhitelists',
          component: () => import('@/views/security/LoginWhitelistView.vue'),
          meta: { title: '登录 IP 白名单', icon: 'Lock', group: '系统监控' },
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
        {
          path: 'platform/cashier-crypto',
          name: 'PlatformCashierCrypto',
          component: () => import('@/views/platform/CashierCryptoStats.vue'),
          meta: { title: '收银台加密', icon: 'Lock', group: '平台管理', superAdminOnly: true },
        },
      ],
    },
    // 代理控制台（独立 layout）
    {
      path: '/agent',
      component: () => import('@/components/layout/AgentLayout.vue'),
      meta: { requiresAuth: true, agentOnly: true },
      children: [
        { path: '', redirect: '/agent/home' },
        {
          path: 'home',
          name: 'AgentHome',
          component: () => import('@/views/agent-portal/AgentHome.vue'),
          meta: { title: '首页概览' },
        },
        {
          path: 'pay-merchants',
          name: 'AgentPayMerchants',
          component: () => import('@/views/agent-portal/AgentPayMerchants.vue'),
          meta: { title: '代收商户' },
        },
        {
          path: 'withdraw-merchants',
          name: 'AgentWithdrawMerchants',
          component: () => import('@/views/agent-portal/AgentWithdrawMerchants.vue'),
          meta: { title: '代付商户' },
        },
        {
          path: 'pay-orders',
          name: 'AgentPayOrders',
          component: () => import('@/views/agent-portal/AgentOrders.vue'),
          meta: { title: '代收订单', orderKind: 'pay' },
        },
        {
          path: 'withdraw-orders',
          name: 'AgentWithdrawOrders',
          component: () => import('@/views/agent-portal/AgentOrders.vue'),
          meta: { title: '代付订单', orderKind: 'withdraw' },
        },
        {
          path: 'ledger',
          name: 'AgentLedger',
          component: () => import('@/views/agent-portal/AgentLedger.vue'),
          meta: { title: '佣金流水' },
        },
      ],
    },
    // 码商控制台（与运营同一登录入口，userType=code_merchant）
    {
      path: '/code-merchant',
      component: () => import('@/components/layout/CodeMerchantLayout.vue'),
      meta: { requiresAuth: true, codeMerchantOnly: true },
      children: [
        { path: '', redirect: '/code-merchant/home' },
        {
          path: 'home',
          name: 'CodeMerchantHome',
          component: () => import('@/views/code-merchant-portal/CodeMerchantHome.vue'),
          meta: { title: '首页概览' },
        },
        {
          path: 'accounts',
          name: 'CodeMerchantAccounts',
          component: () => import('@/views/code-merchant-portal/CodeMerchantAccounts.vue'),
          meta: { title: '收款号' },
        },
        {
          path: 'orders',
          name: 'CodeMerchantOrders',
          component: () => import('@/views/code-merchant-portal/CodeMerchantOrders.vue'),
          meta: { title: '收款订单' },
        },
        {
          path: 'ledger',
          name: 'CodeMerchantLedger',
          component: () => import('@/views/code-merchant-portal/CodeMerchantLedger.vue'),
          meta: { title: '资金流水' },
        },
      ],
    },
    // 商户控制台（独立 layout）
    {
      path: '/merchant',
      component: () => import('@/components/layout/MerchantLayout.vue'),
      meta: { requiresAuth: true, merchantOnly: true },
      children: [
        { path: '', redirect: '/merchant/home' },
        {
          path: 'home',
          name: 'MerchantHome',
          component: () => import('@/views/merchant-portal/MerchantHome.vue'),
          meta: { title: '首页概览' },
        },
        {
          path: 'pay-orders',
          name: 'MerchantPayOrders',
          component: () => import('@/views/merchant-portal/MerchantPayOrders.vue'),
          meta: { title: '代收订单' },
        },
        {
          path: 'withdraw-orders',
          name: 'MerchantWithdrawOrders',
          component: () => import('@/views/merchant-portal/MerchantWithdrawOrders.vue'),
          meta: { title: '代付订单' },
        },
        {
          path: 'ledger',
          name: 'MerchantLedger',
          component: () => import('@/views/merchant-portal/MerchantLedger.vue'),
          meta: { title: '资金流水' },
        },
        {
          path: 'usdt-recharge',
          name: 'MerchantUsdtRecharge',
          component: () => import('@/views/merchant-portal/MerchantUsdtRecharge.vue'),
          meta: { title: 'U 充值' },
        },
        {
          path: 'prepay',
          name: 'MerchantPrepay',
          component: () => import('@/views/merchant-portal/MerchantPrepay.vue'),
          meta: { title: '预付记录' },
        },
        {
          path: 'report',
          name: 'MerchantReport',
          component: () => import('@/views/merchant-portal/MerchantReport.vue'),
          meta: { title: '商户报表' },
        },
        {
          path: 'settings',
          name: 'MerchantSettings',
          component: () => import('@/views/merchant-portal/MerchantSettings.vue'),
          meta: { title: '账户设置' },
        },
        {
          path: 'system/users',
          name: 'MerchantSystemUsers',
          component: () => import('@/views/merchant-portal/MerchantSubUserList.vue'),
          meta: { title: '子账号管理' },
        },
        {
          path: 'system/roles',
          name: 'MerchantSystemRoles',
          component: () => import('@/views/merchant-portal/MerchantRoleList.vue'),
          meta: { title: '角色管理' },
        },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/dashboard',
    },
  ],
})

async function getHomePathForRole(): Promise<string> {
  const { useAuthStore, getPortalHomePath } = await import('@/stores/auth')
  const authStore = useAuthStore()
  if (!authStore.isProfileLoaded() && authStore.token) {
    await authStore.fetchUserInfo()
  }
  return getPortalHomePath(authStore.userType)
}

router.beforeEach(async (to) => {
  const { useTenantStore } = await import('@/stores/tenant')
  await useTenantStore().resolveByDomain()

  const token = localStorage.getItem('token')

  if (to.name === 'Login' && token) {
    return { path: await getHomePathForRole() }
  }

  if (to.meta.agentOnly && !token) {
    return { name: 'Login', query: { redirect: to.fullPath } }
  }

  if (to.meta.requiresAuth !== false && !to.meta.agentOnly && !token) {
    return { name: 'Login', query: { redirect: to.fullPath } }
  }

  // 刷新后 Pinia 状态清空，需重新拉取用户信息（避免循环依赖：动态 import store）
  if (to.meta.requiresAuth !== false && token) {
    const { useAuthStore } = await import('@/stores/auth')
    const authStore = useAuthStore()
    if (!authStore.isProfileLoaded()) {
      await authStore.fetchUserInfo()
    }
    if (!localStorage.getItem('token')) {
      return { name: 'Login', query: { redirect: to.fullPath } }
    }
    const { useAppStore } = await import('@/stores/app')
    const appStore = useAppStore()
    const { getPortalHomePath } = await import('@/stores/auth')
    const expectedHome = getPortalHomePath(authStore.userType)
    if (appStore.homeTab.path !== expectedHome) {
      appStore.resetHomeTab()
    }
    // 登录后预加载全量枚举（已加载则跳过；代理门户不需要）
    if (!authStore.isAgentUser && !authStore.isCodeMerchant) {
      import('@/stores/enums').then(({ useEnumsStore }) => {
        useEnumsStore().load().catch(() => {})
      })
    }
    // 代理用户只能访问 /agent/** 路由
    if (authStore.isAgentUser && !to.path.startsWith('/agent')) {
      return { path: '/agent/home' }
    }
    // 商户用户只能访问 /merchant/** 路由
    if (authStore.isMerchantUser && !to.path.startsWith('/merchant')) {
      return { path: '/merchant/home' }
    }
    // 码商只能访问码商控制台
    if (authStore.isCodeMerchant && !to.path.startsWith('/code-merchant')) {
      return { path: '/code-merchant/home' }
    }
    const home = getPortalHomePath(authStore.userType)
    // 非商户用户不能访问 /merchant/** 路由
    if (!authStore.isMerchantUser && to.meta.merchantOnly) {
      return { path: home }
    }
    // 非代理用户不能访问 /agent/** 路由
    if (!authStore.isAgentUser && to.meta.agentOnly) {
      return { path: home }
    }
    if (!authStore.isCodeMerchant && to.meta.codeMerchantOnly) {
      return { path: home }
    }
  }
})

export default router
