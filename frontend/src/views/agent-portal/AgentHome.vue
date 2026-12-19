<template>
  <div class="page-container agent-home">
    <div class="page-title-bar">
      <h2>首页概览</h2>
    </div>

    <div v-if="loading" class="loading-wrap">
      <el-icon class="is-loading" size="32" color="#3b82f6"><Loading /></el-icon>
    </div>

    <template v-else-if="stats">
      <div v-if="profile" class="section-title">代理账号：{{ profile.account }}</div>
      <div class="stat-grid">
        <div class="stat-card">
          <div class="stat-icon" style="background: linear-gradient(135deg, #3b82f6, #6366f1)">
            <el-icon size="22" color="#fff"><Wallet /></el-icon>
          </div>
          <div class="stat-body">
            <div class="stat-value amount-green">{{ formatMoney(stats.balance) }}</div>
            <div class="stat-label">当前余额</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: linear-gradient(135deg, #059669, #10b981)">
            <el-icon size="22" color="#fff"><CreditCard /></el-icon>
          </div>
          <div class="stat-body">
            <div class="stat-value">{{ stats.payMerchantCount }}</div>
            <div class="stat-label">代收商户数</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: linear-gradient(135deg, #8b5cf6, #a78bfa)">
            <el-icon size="22" color="#fff"><Money /></el-icon>
          </div>
          <div class="stat-body">
            <div class="stat-value">{{ stats.withdrawMerchantCount }}</div>
            <div class="stat-label">代付商户数</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: linear-gradient(135deg, #f59e0b, #fbbf24)">
            <el-icon size="22" color="#fff"><TrendCharts /></el-icon>
          </div>
          <div class="stat-body">
            <div class="stat-value amount-green">{{ formatMoney(stats.totalCommission) }}</div>
            <div class="stat-label">累计净佣金</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: linear-gradient(135deg, #0ea5e9, #38bdf8)">
            <el-icon size="22" color="#fff"><TrendCharts /></el-icon>
          </div>
          <div class="stat-body">
            <div class="stat-value amount-green">{{ formatMoney(stats.todayCommission) }}</div>
            <div class="stat-label">今日净佣金</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: linear-gradient(135deg, #64748b, #94a3b8)">
            <el-icon size="22" color="#fff"><Wallet /></el-icon>
          </div>
          <div class="stat-body">
            <div class="stat-value">{{ formatMoney(stats.totalCreditAmount) }}</div>
            <div class="stat-label">累计入账</div>
          </div>
        </div>
      </div>

      <div v-if="profile" class="section-title section-gap">佣金配置</div>
      <div v-if="profile" class="config-card">
        <div class="config-row"><span>佣金方式</span><strong>{{ commissionModeText }}</strong></div>
        <div class="config-row"><span>{{ percentMode ? '代收比例' : '代收费率' }}</span><strong>{{ formatRate(profile.payRate) }}</strong></div>
        <div class="config-row"><span>{{ percentMode ? '代付比例' : '代付费率' }}</span><strong>{{ formatRate(profile.withdrawRate) }}</strong></div>
        <div v-if="percentMode" class="config-row"><span>代收单笔费</span><strong>{{ formatMoney(profile.paySingleFee) }}</strong></div>
        <div v-if="percentMode" class="config-row"><span>代付单笔费</span><strong>{{ formatMoney(profile.withdrawSingleFee) }}</strong></div>
        <div class="config-row"><span>U充值加价</span><strong>{{ profile.usdtMarkup != null ? profile.usdtMarkup : '-' }}</strong></div>
      </div>

      <div class="section-title section-gap">快捷入口</div>
      <div class="shortcut-grid">
        <router-link to="/agent/pay-merchants" class="shortcut-card">
          <el-icon size="28" color="#3b82f6"><CreditCard /></el-icon>
          <span>代收商户</span>
        </router-link>
        <router-link to="/agent/withdraw-merchants" class="shortcut-card">
          <el-icon size="28" color="#059669"><Money /></el-icon>
          <span>代付商户</span>
        </router-link>
        <router-link to="/agent/pay-orders" class="shortcut-card">
          <el-icon size="28" color="#3b82f6"><Tickets /></el-icon>
          <span>代收订单</span>
        </router-link>
        <router-link to="/agent/withdraw-orders" class="shortcut-card">
          <el-icon size="28" color="#059669"><Tickets /></el-icon>
          <span>代付订单</span>
        </router-link>
        <router-link to="/agent/ledger" class="shortcut-card">
          <el-icon size="28" color="#f59e0b"><List /></el-icon>
          <span>佣金流水</span>
        </router-link>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Loading, CreditCard, Money, List, Wallet, TrendCharts, Tickets } from '@element-plus/icons-vue'
import { agentPortalApi } from '@/api/agentPortal'
import { useAuthStore } from '@/stores/auth'
import type { AgentPortalStats } from '@/types'
import { formatBackendCny } from '@/utils/amountFormat'
import { withMoney } from '@/utils/settlement'

const authStore = useAuthStore()
const loading = ref(false)
const stats = ref<AgentPortalStats | null>(null)
const profile = ref(authStore.agentProfile)

const percentMode = computed(() => profile.value?.commissionMode === 'percent')
const commissionModeText = computed(() => {
  if (profile.value?.commissionModeName) return profile.value.commissionModeName
  if (profile.value?.commissionMode === 'percent') return '按比例'
  if (profile.value?.commissionMode === 'point') return '按点数'
  return '-'
})

function formatMoney(val?: number | null) {
  if (val == null) return '-'
  return withMoney(formatBackendCny(val))
}

function formatRate(rate?: number | null) {
  if (rate == null) return '-'
  return `${(rate * 100).toFixed(2)}%`
}

onMounted(async () => {
  loading.value = true
  try {
    if (!authStore.agentProfile) {
      await authStore.fetchUserInfo()
    }
    profile.value = authStore.agentProfile
    stats.value = await agentPortalApi.getStats()
  } catch {
    ElMessage.error('加载失败')
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.agent-home {
  max-width: 1200px;
}

.loading-wrap {
  text-align: center;
  padding: 60px 0;
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  color: #475569;
  margin-bottom: 12px;
  padding-left: 10px;
  border-left: 3px solid #3b82f6;
}

.section-gap {
  margin-top: 24px;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 16px;
}

.stat-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 20px;
  display: flex;
  align-items: center;
  gap: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  transition: border-color 0.2s, transform 0.2s;
}

.stat-card:hover {
  border-color: rgba(59, 130, 246, 0.25);
  transform: translateY(-2px);
}

.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-body {
  flex: 1;
  min-width: 0;
}

.stat-value {
  font-size: 20px;
  font-weight: 700;
  color: #1e293b;
  line-height: 1.3;
}

.stat-value.amount-green {
  color: #059669;
}

.stat-label {
  font-size: 12px;
  color: #334155;
  margin-top: 4px;
}

.config-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 8px 16px;
}

.config-row {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 0;
  border-bottom: 1px solid #f1f5f9;
  font-size: 14px;
  color: #475569;
}

.config-row:last-child {
  border-bottom: none;
}

.config-row strong {
  color: #1e293b;
  font-weight: 600;
}

.shortcut-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 14px;
}

.shortcut-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 24px 16px;
  text-decoration: none;
  color: #1e293b;
  font-size: 14px;
  font-weight: 500;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  transition: all 0.2s;
}

.shortcut-card:hover {
  border-color: rgba(59, 130, 246, 0.35);
  background: #f8fafc;
  transform: translateY(-2px);
}
</style>
