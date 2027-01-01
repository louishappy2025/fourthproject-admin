<template>
  <aside
    class="sidebar layout-sidebar"
    :class="{ collapsed: appStore.sidebarCollapsed && !appStore.isMobile, 'mobile-open': appStore.mobileNavOpen }"
  >
    <!-- Logo -->
    <div class="sidebar-logo">
      <div class="logo-icon">
        <el-icon size="24"><Money /></el-icon>
      </div>
      <transition name="sidebar-fade">
        <span v-show="!appStore.sidebarCollapsed || appStore.isMobile" class="logo-text" :title="tenantStore.displayName">{{ tenantStore.displayName }}</span>
      </transition>
    </div>

    <!-- Navigation -->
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
      <!-- ===== 超级管理员菜单（跨租户只读 + 平台管理）===== -->
      <template v-if="authStore.isSuperAdmin">
        <!-- 租户管理 -->
        <el-menu-item index="/platform/tenants">
          <el-icon><Grid /></el-icon>
          <template #title>租户管理</template>
        </el-menu-item>
        <el-menu-item index="/platform/cashier-crypto">
          <el-icon><Lock /></el-icon>
          <template #title>收银台加密</template>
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
          <el-menu-item index="/pay/cashier-orders">收银台订单</el-menu-item>
          <el-menu-item index="/pay/cashier-events">会员行为</el-menu-item>
          <el-menu-item index="/pay/cashier-review">实时审单</el-menu-item>
          <el-menu-item index="/pay/cashier-blacklist">付款方黑名单</el-menu-item>
          <el-menu-item index="/pay/cashier-scam-profiles">骗子画像</el-menu-item>
          <el-menu-item index="/pay/cashier-members">收银台会员</el-menu-item>
          <el-menu-item index="/pay/receipt-mails">支付宝回单</el-menu-item>
          <el-menu-item index="/pay/merchants">支付商户</el-menu-item>
          <el-menu-item index="/pay/cashier-lines">收银台线路</el-menu-item>
          <el-menu-item index="/pay/suppliers">支付供应商</el-menu-item>
          <el-menu-item index="/pay/channels">支付通道</el-menu-item>
          <el-menu-item index="/pay/products">支付产品</el-menu-item>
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
          <el-menu-item index="/withdraw/blacklist">账号黑名单</el-menu-item>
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
          <el-menu-item index="/finance/supplier-prepay">供应商预付</el-menu-item>
          <el-menu-item index="/finance/reports">财务报表</el-menu-item>
          <el-menu-item index="/finance/balance-report">每日余额报表</el-menu-item>
        </el-sub-menu>

        <!-- 数据分析 -->
        <el-sub-menu index="analytics">
          <template #title>
            <el-icon><TrendCharts /></el-icon>
            <span>数据分析</span>
          </template>
          <el-menu-item index="/analytics">实时统计</el-menu-item>
          <el-menu-item index="/analytics/pay-daily">代收日报</el-menu-item>
        </el-sub-menu>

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
          <el-menu-item index="/security/login-whitelists">登录 IP 白名单</el-menu-item>
          <el-menu-item index="/monitor/login-logs">登录日志</el-menu-item>
          <el-menu-item index="/monitor/op-logs">操作日志</el-menu-item>
        </el-sub-menu>

        <!-- 配置管理（按权限码；文档：system.config.platform_manage / system.robot.manage） -->
        <el-sub-menu v-if="showSystemConfig || showSystemRobot" index="config">
          <template #title>
            <el-icon><Tools /></el-icon>
            <span>配置管理</span>
          </template>
          <el-menu-item v-if="showSystemConfig" index="/config/sys">系统配置</el-menu-item>
          <el-menu-item v-if="showSystemRobot"  index="/config/robot">机器人配置</el-menu-item>
          <el-menu-item v-if="showSystemRobot"  index="/bot-user-commands">机器人命令权限</el-menu-item>
        </el-sub-menu>
      </template>

      <!-- ===== 租户管理员菜单（按权限码动态显示）===== -->
      <template v-else>
        <!-- Dashboard：所有已登录用户均可见 -->
        <el-menu-item index="/dashboard">
          <el-icon><DataLine /></el-icon>
          <template #title>数据概览</template>
        </el-menu-item>

        <!-- 支付管理 -->
        <el-sub-menu v-if="showPayMenu" index="pay">
          <template #title>
            <el-icon><CreditCard /></el-icon>
            <span>支付管理</span>
          </template>
          <el-menu-item v-if="showPayOrders"    index="/pay/orders">支付订单</el-menu-item>
          <el-menu-item v-if="showPayOrders"    index="/pay/cashier-orders">收银台订单</el-menu-item>
          <el-menu-item v-if="showPayOrders"    index="/pay/cashier-events">会员行为</el-menu-item>
          <el-menu-item v-if="showCashierReview" index="/pay/cashier-review">实时审单</el-menu-item>
          <el-menu-item v-if="showCashierAiRules" index="/pay/cashier-ai-rules">AI 审单</el-menu-item>
          <el-menu-item v-if="showCashierBlacklist" index="/pay/cashier-blacklist">付款方黑名单</el-menu-item>
          <el-menu-item v-if="showCashierBlacklist" index="/pay/cashier-scam-profiles">骗子画像</el-menu-item>
          <el-menu-item v-if="showCashierMember" index="/pay/cashier-members">收银台会员</el-menu-item>
          <el-menu-item v-if="showReceiptMail" index="/pay/receipt-mails">支付宝回单</el-menu-item>
          <el-menu-item v-if="showPayMerchants" index="/pay/merchants">支付商户</el-menu-item>
          <el-menu-item v-if="showCashierLines" index="/pay/cashier-lines">收银台线路</el-menu-item>
          <el-menu-item v-if="showPaySuppliers" index="/pay/suppliers">支付供应商</el-menu-item>
          <el-menu-item v-if="showPayChannels"  index="/pay/channels">支付通道</el-menu-item>
          <el-menu-item v-if="showPayProducts"  index="/pay/products">支付产品</el-menu-item>
        </el-sub-menu>

        <!-- 代付管理 -->
        <el-sub-menu v-if="showWithdrawMenu" index="withdraw">
          <template #title>
            <el-icon><Money /></el-icon>
            <span>代付管理</span>
          </template>
          <el-menu-item v-if="showWithdrawOrders"    index="/withdraw/orders">代付订单</el-menu-item>
          <el-menu-item v-if="showWithdrawMerchants" index="/withdraw/merchants">代付商户</el-menu-item>
          <el-menu-item v-if="showWithdrawMerchants" index="/withdraw/match-priorities">撮合优先级</el-menu-item>
          <el-menu-item v-if="showWithdrawDfAdmin"   index="/withdraw/df-admins">代付管理员</el-menu-item>
          <el-menu-item v-if="showWithdrawSuppliers" index="/withdraw/suppliers">代付供应商</el-menu-item>
          <el-menu-item v-if="showWithdrawChannels"  index="/withdraw/channels">代付通道</el-menu-item>
          <el-menu-item v-if="showWithdrawProducts"  index="/withdraw/products">代付产品</el-menu-item>
          <el-menu-item v-if="showBlacklist"         index="/withdraw/blacklist">账号黑名单</el-menu-item>
        </el-sub-menu>

        <!-- 账单管理 -->
        <el-sub-menu v-if="showBillMenu" index="bill">
          <template #title>
            <el-icon><Document /></el-icon>
            <span>账单管理</span>
          </template>
          <el-menu-item v-if="showBillView"   index="/bill/system">系统账单</el-menu-item>
          <el-menu-item v-if="showBillView"   index="/bill/customer">商户账单</el-menu-item>
          <el-menu-item v-if="showLedgerView" index="/bill/ledger-tx">账本流水</el-menu-item>
          <el-menu-item v-if="showLedgerView" index="/bill/ledger-adjust">调账记录</el-menu-item>
          <el-menu-item v-if="showLedgerPrepay" index="/bill/ledger-prepay">预付记录</el-menu-item>
          <el-menu-item v-if="showUsdtRecharge" index="/finance/usdt-recharge">U 充值</el-menu-item>
          <el-menu-item v-if="showSupplierPrepay" index="/finance/supplier-prepay">供应商预付</el-menu-item>
          <el-menu-item v-if="showFinanceReport" index="/finance/reports">财务报表</el-menu-item>
          <el-menu-item v-if="showBalanceReport" index="/finance/balance-report">每日余额报表</el-menu-item>
        </el-sub-menu>

        <!-- 数据分析 -->
        <el-sub-menu v-if="showAnalytics" index="analytics">
          <template #title>
            <el-icon><TrendCharts /></el-icon>
            <span>数据分析</span>
          </template>
          <el-menu-item index="/analytics">实时统计</el-menu-item>
          <el-menu-item index="/analytics/pay-daily">代收日报</el-menu-item>
        </el-sub-menu>

        <!-- 实时监控 -->
        <el-menu-item v-if="showRealtime" index="/realtime">
          <el-icon><VideoPlay /></el-icon>
          <template #title>实时监控</template>
        </el-menu-item>

        <!-- 系统管理 -->
        <el-sub-menu v-if="showSystemMenu" index="system">
          <template #title>
            <el-icon><Setting /></el-icon>
            <span>系统管理</span>
          </template>
          <el-menu-item v-if="showSystemRoles"  index="/system/roles">角色管理</el-menu-item>
          <el-menu-item v-if="showSystemUsers"  index="/system/users">用户管理</el-menu-item>
          <el-menu-item v-if="showSystemAgents" index="/system/agents">代理管理</el-menu-item>
          <el-menu-item v-if="showCodeMerchants" index="/system/code-merchants">码商管理</el-menu-item>
          <el-menu-item v-if="showMerchantGroups" index="/system/merchant-groups">商户分组</el-menu-item>
          <el-menu-item v-if="showCashierSupport" index="/system/cashier-support">加急客服</el-menu-item>
        </el-sub-menu>

        <!-- 配置管理（权限码见文档：system.config.tenant_manage / system.config.platform_manage / system.robot.manage）-->
        <el-sub-menu v-if="showSystemConfig || showSystemRobot" index="config">
          <template #title>
            <el-icon><Tools /></el-icon>
            <span>配置管理</span>
          </template>
          <el-menu-item v-if="showSystemConfig" index="/config/sys">系统配置</el-menu-item>
          <el-menu-item v-if="showSystemRobot"  index="/config/robot">机器人配置</el-menu-item>
          <el-menu-item v-if="showSystemRobot"  index="/bot-user-commands">机器人命令权限</el-menu-item>
        </el-sub-menu>

        <!-- 系统监控 -->
        <el-sub-menu v-if="showMonitorMenu" index="monitor">
          <template #title>
            <el-icon><Monitor /></el-icon>
            <span>系统监控</span>
          </template>
          <el-menu-item v-if="showIpLockPage" index="/security">IP 安全管理</el-menu-item>
          <el-menu-item v-if="showLoginWhitelist" index="/security/login-whitelists">登录 IP 白名单</el-menu-item>
          <el-menu-item v-if="showMonitorLog" index="/monitor/login-logs">登录日志</el-menu-item>
          <el-menu-item v-if="showMonitorLog" index="/monitor/op-logs">操作日志</el-menu-item>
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
import { useTenantStore } from '@/stores/tenant'
import {
  DataLine, CreditCard, Document, TrendCharts,
  Setting, Tools, Monitor, Money, Grid, Lock, VideoPlay,
} from '@element-plus/icons-vue'

const appStore = useAppStore()
const authStore = useAuthStore()
const tenantStore = useTenantStore()
const route = useRoute()
const activeMenu = computed(() => route.path)

// ── 代付管理员（超管 / 有对应权限 才显示）──
const showWithdrawDfAdminMenu = computed(
  () =>
    authStore.isSuperAdmin ||
    authStore.hasPermission('withdraw.df_admin.view') ||
    authStore.hasPermission('withdraw.df_admin.create') ||
    authStore.hasPermission('withdraw.df_admin.delete'),
)

// ─────────────────────────────────────────
// 租户管理员侧边栏：各菜单项/子菜单可见性
// 依赖 authStore.permissionSet（Pinia computed），
// fetchUserInfo() 后自动响应式更新。
// ─────────────────────────────────────────

// 支付管理
const showPayOrders    = computed(() => authStore.hasPermission('pay.order.view'))
const showCashierReview = computed(() => authStore.hasPermission('pay.order.match_review'))
const showCashierAiRules = computed(() =>
  authStore.hasPermission('cashier.ai_rule.view') ||
  authStore.hasPermission('cashier.ai_rule.manage'),
)
const showPayMerchants = computed(() => authStore.hasPermission('pay.merchant.view'))
const showCashierLines = computed(() => authStore.hasPermission('pay.cashier_line.view'))
const showPaySuppliers = computed(() => authStore.hasPermission('pay.supplier.view'))
const showPayChannels  = computed(() => authStore.hasPermission('pay.channel.view'))
const showPayProducts  = computed(() => authStore.hasPermission('pay.product.view'))
const showCashierBlacklist = computed(() =>
  authStore.hasPermission('cashier.blacklist.view') ||
  authStore.hasPermission('cashier.blacklist.manage'),
)
const showCashierMember = computed(() =>
  authStore.hasPermission('cashier.member.view') ||
  authStore.hasPermission('cashier.member.manage'),
)
const showReceiptMail = computed(() => authStore.hasPermission('cashier.receipt_mail.view'))
const showPayMenu = computed(() =>
  showPayOrders.value || showPayMerchants.value ||
  showPaySuppliers.value || showPayChannels.value || showPayProducts.value ||
  showCashierBlacklist.value || showCashierMember.value || showCashierReview.value ||
  showCashierAiRules.value || showCashierLines.value || showReceiptMail.value,
)

// 代付管理
const showWithdrawOrders    = computed(() => authStore.hasPermission('withdraw.order.view'))
const showWithdrawMerchants = computed(() => authStore.hasPermission('withdraw.merchant.view'))
const showWithdrawSuppliers = computed(() => authStore.hasPermission('withdraw.supplier.view'))
const showWithdrawChannels  = computed(() => authStore.hasPermission('withdraw.channel.view'))
const showWithdrawProducts  = computed(() => authStore.hasPermission('withdraw.product.view'))
const showWithdrawDfAdmin   = computed(() =>
  authStore.hasPermission('withdraw.df_admin.view') ||
  authStore.hasPermission('withdraw.df_admin.create') ||
  authStore.hasPermission('withdraw.df_admin.delete'),
)
const showBlacklist = computed(() =>
  authStore.hasPermission('blacklist.view') ||
  authStore.hasPermission('blacklist.manage'),
)
const showWithdrawMenu = computed(() =>
  showWithdrawOrders.value || showWithdrawMerchants.value ||
  showWithdrawSuppliers.value || showWithdrawChannels.value || showWithdrawProducts.value ||
  showWithdrawDfAdmin.value || showBlacklist.value,
)

// 账单管理
const showBillView   = computed(() => authStore.hasPermission('bill.view'))
const showLedgerView = computed(() => authStore.hasPermission('ledger.view'))
const showLedgerPrepay = computed(() =>
  authStore.hasPermission('ledger.view') ||
  authStore.hasPermission('finance.prepay.view') ||
  authStore.hasPermission('finance.prepay.manage'),
)
const showUsdtRecharge = computed(() =>
  authStore.hasPermission('finance.usdt_recharge.view') ||
  authStore.hasPermission('finance.usdt_recharge.manage'),
)
const showSupplierPrepay = computed(() =>
  authStore.hasPermission('finance.supplier_prepay.view') ||
  authStore.hasPermission('finance.supplier_prepay.manage'),
)
const showFinanceReport = computed(() =>
  authStore.hasPermission('finance.channel_report.view') ||
  authStore.hasPermission('finance.merchant_report.view') ||
  authStore.hasPermission('finance.agent_report.view'),
)
const showBalanceReport = computed(() => authStore.hasPermission('finance.balance_report.manage'))
const showBillMenu   = computed(() =>
  showBillView.value || showLedgerView.value || showLedgerPrepay.value || showUsdtRecharge.value
  || showSupplierPrepay.value || showFinanceReport.value || showBalanceReport.value,
)

// 数据分析 / 实时监控
const showAnalytics = computed(() => authStore.hasPermission('analytics.view'))
const showRealtime  = computed(() => authStore.hasPermission('realtime.view'))

// 系统管理
const showSystemRoles  = computed(() => authStore.hasPermission('system.role.view'))
const showSystemUsers  = computed(() => authStore.hasPermission('system.user.view'))
const showSystemAgents = computed(() => authStore.hasPermission('system.agent.view'))
const showCodeMerchants = computed(() => authStore.hasPermission('system.code_merchant.view'))
const showMerchantGroups = computed(() => authStore.hasPermission('system.merchant_group.view'))
const showCashierSupport = computed(() => authStore.hasPermission('system.cashier_support.view'))
// 配置管理：兼容新旧权限码
const showSystemConfig = computed(() =>
  authStore.hasPermission('system.config.manage') ||
  authStore.hasPermission('system.config.tenant_manage') ||
  authStore.hasPermission('system.config.platform_manage'),
)
const showSystemRobot  = computed(() => authStore.hasPermission('system.robot.manage'))
const showSystemMenu   = computed(() =>
  showSystemRoles.value || showSystemUsers.value || showSystemAgents.value || showCodeMerchants.value || showMerchantGroups.value || showCashierSupport.value,
)

// 系统监控
const showIpLock     = computed(() => authStore.hasPermission('system.ip_lock.manage'))
const showMonitorLog = computed(() => authStore.hasPermission('system.monitor.view'))
const showIpLockPage = computed(() => showIpLock.value || showMonitorLog.value)
const showLoginWhitelist = computed(() =>
  authStore.hasPermission('system.login_whitelist.view')
  || authStore.hasPermission('system.login_whitelist.manage'),
)
const showMonitorMenu = computed(() => showIpLockPage.value || showLoginWhitelist.value)
</script>

