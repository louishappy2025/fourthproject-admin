<template>
  <div class="page-container merchant-home">
    <div class="page-title-bar">
      <h2>首页概览</h2>
    </div>

    <div v-if="loading" class="loading-wrap">
      <el-icon class="is-loading" size="32" color="#3b82f6"><Loading /></el-icon>
    </div>

    <template v-else-if="self">
      <div v-if="self.payMerchantId" class="section-title">代收商户：{{ self.payMerchantName }}</div>
      <div v-if="self.payMerchantId" class="stat-grid">
        <div class="stat-card">
          <div class="stat-icon" style="background: linear-gradient(135deg, #3b82f6, #6366f1)">
            <el-icon size="22" color="#fff"><Wallet /></el-icon>
          </div>
          <div class="stat-body">
            <div class="stat-value amount-green">{{ formatMoney(self.payBalance) }}</div>
            <div class="stat-label">代收余额</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: linear-gradient(135deg, #0f172a, #334155)">
            <el-icon size="22" color="#fff"><Money /></el-icon>
          </div>
          <div class="stat-body">
            <div class="stat-value">{{ formatMoney(self.payPrepayCny ?? 0) }}</div>
            <div class="stat-label">人民币预付</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: linear-gradient(135deg, #64748b, #94a3b8)">
            <el-icon size="22" color="#fff"><TrendCharts /></el-icon>
          </div>
          <div class="stat-body">
            <div
              class="stat-value"
              :class="Number(self.payPrepayRemaining) < 0 ? 'amount-red' : ''"
            >
              {{ formatMoney(self.payPrepayRemaining ?? 0) }}
            </div>
            <div class="stat-label">剩余预付</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: linear-gradient(135deg, #8b5cf6, #a78bfa)">
            <el-icon size="22" color="#fff"><Bell /></el-icon>
          </div>
          <div class="stat-body">
            <div class="stat-value">{{ formatMoney(self.payRemindAmount) }}</div>
            <div class="stat-label">余额提醒阈值</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: linear-gradient(135deg, #10b981, #34d399)">
            <el-icon size="22" color="#fff"><CircleCheck /></el-icon>
          </div>
          <div class="stat-body">
            <div class="stat-value">
              <el-tag :type="self.payOrderEnabled ? 'success' : 'danger'" size="small">
                {{ self.payOrderEnabled ? '已启用' : '已禁用' }}
              </el-tag>
            </div>
            <div class="stat-label">代收订单状态</div>
          </div>
        </div>
        <div v-if="(self.payPrepayUsdt ?? 0) > 0" class="stat-card stat-card-warn">
          <div class="stat-icon" style="background: linear-gradient(135deg, #f59e0b, #fbbf24)">
            <el-icon size="22" color="#fff"><Coin /></el-icon>
          </div>
          <div class="stat-body">
            <div class="stat-value amount-warn">{{ formatPrepayUsdt(self.payPrepayUsdt) }}</div>
            <div class="stat-label">代收 USDT 欠款</div>
            <router-link v-if="canUsdtRecharge" to="/merchant/usdt-recharge" class="repay-link">去还预付款 →</router-link>
          </div>
        </div>
      </div>

      <div v-if="self.withdrawMerchantId" class="section-title section-gap">代付商户：{{ self.withdrawMerchantName }}</div>
      <div v-if="self.withdrawMerchantId" class="stat-grid">
        <div class="stat-card">
          <div class="stat-icon" style="background: linear-gradient(135deg, #059669, #10b981)">
            <el-icon size="22" color="#fff"><Wallet /></el-icon>
          </div>
          <div class="stat-body">
            <div class="stat-value amount-green">{{ formatMoney(self.withdrawBalance) }}</div>
            <div class="stat-label">代付余额</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: linear-gradient(135deg, #8b5cf6, #a78bfa)">
            <el-icon size="22" color="#fff"><Bell /></el-icon>
          </div>
          <div class="stat-body">
            <div class="stat-value">{{ formatMoney(self.withdrawRemindAmount) }}</div>
            <div class="stat-label">余额提醒阈值</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: linear-gradient(135deg, #10b981, #34d399)">
            <el-icon size="22" color="#fff"><CircleCheck /></el-icon>
          </div>
          <div class="stat-body">
            <div class="stat-value">
              <el-tag :type="self.withdrawOrderEnabled ? 'success' : 'danger'" size="small">
                {{ self.withdrawOrderEnabled ? '已启用' : '已禁用' }}
              </el-tag>
            </div>
            <div class="stat-label">代付订单状态</div>
          </div>
        </div>
        <div v-if="(self.withdrawPrepayUsdt ?? 0) > 0" class="stat-card stat-card-warn">
          <div class="stat-icon" style="background: linear-gradient(135deg, #f59e0b, #fbbf24)">
            <el-icon size="22" color="#fff"><Coin /></el-icon>
          </div>
          <div class="stat-body">
            <div class="stat-value amount-warn">{{ formatPrepayUsdt(self.withdrawPrepayUsdt) }}</div>
            <div class="stat-label">代付 USDT 欠款</div>
            <router-link v-if="canUsdtRecharge" to="/merchant/usdt-recharge" class="repay-link">去还预付款 →</router-link>
          </div>
        </div>
      </div>

      <div class="section-title section-gap">快捷入口</div>
      <div class="shortcut-grid">
        <router-link v-if="self.payMerchantId" to="/merchant/pay-orders" class="shortcut-card">
          <el-icon size="28" color="#3b82f6"><CreditCard /></el-icon>
          <span>代收订单</span>
        </router-link>
        <router-link v-if="self.withdrawMerchantId" to="/merchant/withdraw-orders" class="shortcut-card">
          <el-icon size="28" color="#059669"><Money /></el-icon>
          <span>代付订单</span>
        </router-link>
        <router-link to="/merchant/ledger" class="shortcut-card">
          <el-icon size="28" color="#f59e0b"><List /></el-icon>
          <span>资金流水</span>
        </router-link>
        <router-link v-if="canUsdtRecharge" to="/merchant/usdt-recharge" class="shortcut-card">
          <el-icon size="28" color="#eab308"><Coin /></el-icon>
          <span>U 充值</span>
        </router-link>
        <router-link v-if="canPrepay" to="/merchant/prepay" class="shortcut-card">
          <el-icon size="28" color="#f97316"><Wallet /></el-icon>
          <span>预付借款</span>
        </router-link>
        <router-link to="/merchant/settings" class="shortcut-card">
          <el-icon size="28" color="#8b5cf6"><Setting /></el-icon>
          <span>账户设置</span>
        </router-link>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { Loading, CreditCard, Money, List, Setting, Wallet, Bell, CircleCheck, Coin, TrendCharts } from '@element-plus/icons-vue'
import { merchantPortalApi } from '@/api/merchantPortal'
import { useAuthStore } from '@/stores/auth'
import { formatBackendCny, formatBackendUsdt } from '@/utils/amountFormat'
import { withMoney } from '@/utils/settlement'
import type { MerchantSelf } from '@/types'

const authStore = useAuthStore()
const canUsdtRecharge = computed(() => authStore.hasPermission('merchant.usdt_recharge.view'))
const canPrepay = computed(() =>
  authStore.hasPermission('merchant.prepay.view') ||
  authStore.hasPermission('merchant.prepay.submit'),
)

const loading = ref(false)
const self = ref<MerchantSelf | null>(null)

function formatMoney(val?: number | null) {
  if (val == null) return '-'
  return withMoney(formatBackendCny(val))
}

function formatPrepayUsdt(val?: number | null) {
  if (val == null) return '-'
  return `${formatBackendUsdt(val)} U`
}

onMounted(async () => {
  loading.value = true
  try {
    self.value = await merchantPortalApi.getSelf()
  } catch {
    ElMessage.error('加载失败')
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.merchant-home {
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

.stat-value.amount-warn {
  color: #d97706;
}

.stat-value.amount-red {
  color: #ef4444;
}

.repay-link {
  display: inline-block;
  margin-top: 6px;
  font-size: 12px;
  color: #2563eb;
  text-decoration: none;
}

.repay-link:hover {
  text-decoration: underline;
}

.stat-card-warn {
  border-color: rgba(245, 158, 11, 0.35);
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
