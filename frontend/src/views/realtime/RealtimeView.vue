<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>实时监控</h2>
      <el-button type="primary" :icon="Refresh" :loading="loading" @click="loadAll">刷新</el-button>
    </div>

    <el-tabs v-model="activeTab" class="realtime-tabs">
      <!-- 支付监控（商户维度）-->
      <el-tab-pane label="支付监控（商户维度）" name="merchants">
        <div v-loading="loadingMerchants" class="table-card">
          <el-table :data="merchants" stripe style="width: 100%">
            <el-table-column label="商户ID" prop="merchantId" width="80" />
            <el-table-column label="商户名称" prop="merchantName" min-width="130" show-overflow-tooltip />
            <el-table-column label="账号" prop="account" min-width="120">
              <template #default="{ row }"><span class="mono-text">{{ row.account }}</span></template>
            </el-table-column>
            <el-table-column label="余额" prop="balance" min-width="110" align="right">
              <template #default="{ row }"><span class="amount-green">¥{{ row.balance?.toFixed(2) }}</span></template>
            </el-table-column>
            <el-table-column label="状态" min-width="70" align="center">
              <template #default="{ row }">
                <el-tag :type="row.status ? 'success' : 'danger'" size="small">{{ row.status ? '启用' : '禁用' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="接单" min-width="70" align="center">
              <template #default="{ row }">
                <el-tag :type="row.orderEnabled ? 'success' : 'info'" size="small">{{ row.orderEnabled ? '开启' : '关闭' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="今日成功单数" prop="todaySuccessCount" min-width="110" align="center" />
            <el-table-column label="今日成功金额" prop="todaySuccessAmount" min-width="120" align="right">
              <template #default="{ row }"><span class="amount-blue">¥{{ row.todaySuccessAmount?.toFixed(2) }}</span></template>
            </el-table-column>
            <el-table-column label="今日平台收益" prop="todayPlatformIncome" min-width="120" align="right">
              <template #default="{ row }"><span class="amount-orange">¥{{ row.todayPlatformIncome?.toFixed(2) }}</span></template>
            </el-table-column>
            <el-table-column label="近1h成功率" min-width="110" align="center">
              <template #default="{ row }">
                <span :class="rateClass(row.last1hSuccessRate)">
                  {{ row.last1hTotalCount > 0 ? `${row.last1hSuccessRate?.toFixed(1)}%` : '-' }}
                </span>
                <span class="rate-sub">（{{ row.last1hSuccessCount }}/{{ row.last1hTotalCount }}）</span>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-tab-pane>

      <!-- 代付监控（供应商维度）-->
      <el-tab-pane label="代付监控（供应商维度）" name="suppliers">
        <div v-loading="loadingSuppliers" class="table-card">
          <el-table :data="suppliers" stripe style="width: 100%">
            <el-table-column label="供应商ID" prop="supplierId" width="90" />
            <el-table-column label="供应商名称" prop="supplierName" min-width="140" show-overflow-tooltip />
            <el-table-column label="类型" prop="orderType" min-width="80" align="center">
              <template #default="{ row }">
                <el-tag :type="row.orderType === 'pay' ? 'success' : 'warning'" size="small">
                  {{ row.orderType === 'pay' ? '支付' : '代付' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="余额" prop="balance" min-width="110" align="right">
              <template #default="{ row }"><span class="amount-green">¥{{ row.balance?.toFixed(2) }}</span></template>
            </el-table-column>
            <el-table-column label="状态" min-width="70" align="center">
              <template #default="{ row }">
                <el-tag :type="row.status ? 'success' : 'danger'" size="small">{{ row.status ? '启用' : '禁用' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="今日成功单数" prop="todaySuccessCount" min-width="110" align="center" />
            <el-table-column label="今日成功金额" prop="todaySuccessAmount" min-width="120" align="right">
              <template #default="{ row }"><span class="amount-blue">¥{{ row.todaySuccessAmount?.toFixed(2) }}</span></template>
            </el-table-column>
            <el-table-column label="今日平台收益" prop="todayPlatformIncome" min-width="120" align="right">
              <template #default="{ row }"><span class="amount-orange">¥{{ row.todayPlatformIncome?.toFixed(2) }}</span></template>
            </el-table-column>
            <el-table-column label="近1h成功率" min-width="110" align="center">
              <template #default="{ row }">
                <span :class="rateClass(row.last1hSuccessRate)">
                  {{ row.last1hTotalCount > 0 ? `${row.last1hSuccessRate?.toFixed(1)}%` : '-' }}
                </span>
                <span class="rate-sub">（{{ row.last1hSuccessCount }}/{{ row.last1hTotalCount }}）</span>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { realtimeApi } from '@/api/realtime'
import type { RealtimeMerchant, RealtimeSupplier } from '@/types'

const activeTab = ref('merchants')
const merchants = ref<RealtimeMerchant[]>([])
const suppliers = ref<RealtimeSupplier[]>([])
const loadingMerchants = ref(false)
const loadingSuppliers = ref(false)
const loading = computed(() => loadingMerchants.value || loadingSuppliers.value)

function rateClass(rate: number) {
  if (rate >= 80) return 'rate-high'
  if (rate >= 50) return 'rate-mid'
  return 'rate-low'
}

async function loadAll() {
  loadingMerchants.value = true
  loadingSuppliers.value = true
  const [m, s] = await Promise.allSettled([
    realtimeApi.getMerchants(),
    realtimeApi.getSuppliers(),
  ])
  if (m.status === 'fulfilled') merchants.value = m.value || []
  if (s.status === 'fulfilled') suppliers.value = s.value || []
  loadingMerchants.value = false
  loadingSuppliers.value = false
}

onMounted(loadAll)
</script>

<style scoped>
.realtime-tabs { margin-top: 4px; }
:deep(.el-tabs__item) { color: #6b7280; font-size: 14px; }
:deep(.el-tabs__item.is-active) { color: #60a5fa; }
:deep(.el-tabs__active-bar) { background: #3b82f6; }
:deep(.el-tabs__nav-wrap::after) { background: rgba(255,255,255,0.06); }
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #94a3b8; }
.amount-green { color: #10b981; font-weight: 600; }
.amount-blue { color: #60a5fa; font-weight: 600; }
.amount-orange { color: #f59e0b; font-weight: 600; }
.rate-high { color: #10b981; font-weight: 600; }
.rate-mid { color: #f59e0b; font-weight: 600; }
.rate-low { color: #ef4444; font-weight: 600; }
.rate-sub { font-size: 11px; color: #6b7280; margin-left: 2px; }
</style>
