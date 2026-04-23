<template>
  <div class="merchant-home">
    <h2 class="page-title">首页概览</h2>

    <div v-if="loading" class="loading-wrap">
      <el-icon class="is-loading" size="32" color="#60a5fa"><Loading /></el-icon>
    </div>

    <template v-else-if="self">
      <!-- 代收概览 -->
      <div v-if="self.payMerchantId" class="section-title">代收商户：{{ self.payMerchantName }}</div>
      <div v-if="self.payMerchantId" class="stat-grid">
        <div class="stat-card">
          <div class="stat-label">代收余额</div>
          <div class="stat-value green">{{ formatMoney(self.payBalance) }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">余额提醒阈值</div>
          <div class="stat-value">{{ formatMoney(self.payRemindAmount) }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">代收订单状态</div>
          <div class="stat-value">
            <el-tag :type="self.payOrderEnabled ? 'success' : 'danger'" size="large">
              {{ self.payOrderEnabled ? '已启用' : '已禁用' }}
            </el-tag>
          </div>
        </div>
      </div>

      <!-- 代付概览 -->
      <div v-if="self.withdrawMerchantId" class="section-title" style="margin-top: 24px">代付商户：{{ self.withdrawMerchantName }}</div>
      <div v-if="self.withdrawMerchantId" class="stat-grid">
        <div class="stat-card">
          <div class="stat-label">代付余额</div>
          <div class="stat-value green">{{ formatMoney(self.withdrawBalance) }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">余额提醒阈值</div>
          <div class="stat-value">{{ formatMoney(self.withdrawRemindAmount) }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">代付订单状态</div>
          <div class="stat-value">
            <el-tag :type="self.withdrawOrderEnabled ? 'success' : 'danger'" size="large">
              {{ self.withdrawOrderEnabled ? '已启用' : '已禁用' }}
            </el-tag>
          </div>
        </div>
      </div>

      <!-- 快捷入口 -->
      <div class="section-title" style="margin-top: 24px">快捷入口</div>
      <div class="shortcut-grid">
        <router-link v-if="self.payMerchantId" to="/merchant/pay-orders" class="shortcut-card">
          <el-icon size="28" color="#60a5fa"><CreditCard /></el-icon>
          <span>代收订单</span>
        </router-link>
        <router-link v-if="self.withdrawMerchantId" to="/merchant/withdraw-orders" class="shortcut-card">
          <el-icon size="28" color="#34d399"><Money /></el-icon>
          <span>代付订单</span>
        </router-link>
        <router-link to="/merchant/ledger" class="shortcut-card">
          <el-icon size="28" color="#f59e0b"><List /></el-icon>
          <span>资金流水</span>
        </router-link>
        <router-link to="/merchant/settings" class="shortcut-card">
          <el-icon size="28" color="#a78bfa"><Setting /></el-icon>
          <span>账户设置</span>
        </router-link>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Loading, CreditCard, Money, List, Setting } from '@element-plus/icons-vue'
import { merchantPortalApi } from '@/api/merchantPortal'
import type { MerchantSelf } from '@/types'

const loading = ref(false)
const self = ref<MerchantSelf | null>(null)

function formatMoney(val?: number | null) {
  if (val == null) return '-'
  return val.toFixed(2)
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
  max-width: 960px;
}

.page-title {
  font-size: 20px;
  font-weight: 600;
  color: #e2e8f0;
  margin: 0 0 20px 0;
}

.loading-wrap {
  text-align: center;
  padding: 60px 0;
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  color: #9ca3af;
  margin-bottom: 12px;
  padding-left: 4px;
  border-left: 3px solid #3b82f6;
  padding-left: 10px;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
}

.stat-card {
  background: #1e2433;
  border: 1px solid rgba(255,255,255,0.07);
  border-radius: 10px;
  padding: 20px 24px;
}

.stat-label {
  font-size: 13px;
  color: #6b7280;
  margin-bottom: 10px;
}

.stat-value {
  font-size: 22px;
  font-weight: 600;
  color: #e2e8f0;
}

.stat-value.green {
  color: #34d399;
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
  background: #1e2433;
  border: 1px solid rgba(255,255,255,0.07);
  border-radius: 10px;
  padding: 24px 16px;
  text-decoration: none;
  color: #e2e8f0;
  font-size: 14px;
  font-weight: 500;
  transition: all 0.2s;
}

.shortcut-card:hover {
  background: #252d42;
  border-color: rgba(96, 165, 250, 0.3);
  transform: translateY(-2px);
}
</style>
