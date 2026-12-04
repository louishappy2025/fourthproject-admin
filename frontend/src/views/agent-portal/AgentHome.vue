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
            <div class="stat-value amount-green">{{ formatMoney(stats.totalCreditAmount) }}</div>
            <div class="stat-label">累计佣金入账</div>
          </div>
        </div>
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
        <router-link to="/agent/ledger" class="shortcut-card">
          <el-icon size="28" color="#f59e0b"><List /></el-icon>
          <span>佣金流水</span>
        </router-link>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Loading, CreditCard, Money, List, Wallet, TrendCharts } from '@element-plus/icons-vue'
import { agentPortalApi } from '@/api/agentPortal'
import { useAuthStore } from '@/stores/auth'
import type { AgentPortalStats } from '@/types'
import { formatBackendCny } from '@/utils/amountFormat'
import { withMoney } from '@/utils/settlement'

const authStore = useAuthStore()
const loading = ref(false)
const stats = ref<AgentPortalStats | null>(null)
const profile = ref(authStore.agentProfile)

function formatMoney(val?: number | null) {
  if (val == null) return '-'
  return withMoney(formatBackendCny(val))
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
