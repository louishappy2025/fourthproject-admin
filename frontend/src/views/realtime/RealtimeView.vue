<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>实时监控</h2>
      <el-button type="primary" :icon="Refresh" :loading="loading" @click="loadAll">刷新</el-button>
    </div>

    <el-tabs v-model="activeTab" class="realtime-tabs">
      <!-- 支付监控（商户维度）-->
      <el-tab-pane label="支付监控（商户维度）" name="merchants">
        <div class="tab-toolbar">
          <el-input
            v-model="merchantKeyword"
            placeholder="商户账号或名称"
            clearable
            style="width: 220px"
            @clear="loadMerchants"
            @keyup.enter="loadMerchants"
          />
          <el-button @click="loadMerchants">搜索</el-button>
        </div>
        <div v-loading="loadingMerchants" class="table-card">
          <el-table :data="merchants" stripe style="width: 100%">
            <el-table-column label="商户ID" prop="merchantId" width="80" />
            <el-table-column label="商户名称" prop="merchantName" min-width="130" show-overflow-tooltip />
            <el-table-column label="账号" prop="account" min-width="120">
              <template #default="{ row }"><span class="mono-text">{{ row.account }}</span></template>
            </el-table-column>
            <el-table-column label="余额" prop="balance" min-width="110" align="right">
              <template #default="{ row }"><span class="amount-green">{{ formatCnyYuan(row.balance) }}</span></template>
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
            <el-table-column label="今日总单数" prop="todayTotalCount" min-width="100" align="center" />
            <el-table-column label="今日成功单数" prop="todaySuccessCount" min-width="110" align="center" />
            <el-table-column label="今日成功金额" prop="todaySuccessAmount" min-width="120" align="right">
              <template #default="{ row }"><span class="amount-blue">{{ formatCnyYuan(row.todaySuccessAmount) }}</span></template>
            </el-table-column>
            <el-table-column label="今日平台收益" prop="todayPlatformIncome" min-width="120" align="right">
              <template #default="{ row }"><span class="amount-orange">{{ formatCnyYuan(row.todayPlatformIncome) }}</span></template>
            </el-table-column>
            <el-table-column label="近1h成功率" min-width="130" align="center">
              <template #default="{ row }">
                <span :class="rateClass(row.last1hSuccessRate)">{{ rateText(row.last1hSuccessRate) }}</span>
                <span class="rate-sub">（{{ row.last1hSuccessCount }}/{{ row.last1hTotalCount }}）</span>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-tab-pane>

      <!-- 代付监控（供应商维度）-->
      <el-tab-pane label="代付监控（供应商维度）" name="suppliers">
        <div class="tab-toolbar">
          <el-input
            v-model="supplierKeyword"
            placeholder="供应商名称"
            clearable
            style="width: 220px"
            @clear="loadSuppliers"
            @keyup.enter="loadSuppliers"
          />
          <el-button @click="loadSuppliers">搜索</el-button>
        </div>
        <div v-loading="loadingSuppliers" class="table-card">
          <el-table :data="suppliers" stripe style="width: 100%">
            <el-table-column label="供应商ID" prop="supplierId" width="90" />
            <el-table-column label="供应商名称" prop="supplierName" min-width="140" show-overflow-tooltip />
            <el-table-column label="余额" prop="balance" min-width="110" align="right">
              <template #default="{ row }"><span class="amount-green">{{ formatCnyYuan(row.balance) }}</span></template>
            </el-table-column>
            <el-table-column label="状态" min-width="70" align="center">
              <template #default="{ row }">
                <el-tag :type="row.status ? 'success' : 'danger'" size="small">{{ row.status ? '启用' : '禁用' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="今日总单数" prop="todayTotalCount" min-width="100" align="center" />
            <el-table-column label="今日成功单数" prop="todaySuccessCount" min-width="110" align="center" />
            <el-table-column label="今日成功金额" prop="todaySuccessAmount" min-width="120" align="right">
              <template #default="{ row }"><span class="amount-blue">{{ formatCnyYuan(row.todaySuccessAmount) }}</span></template>
            </el-table-column>
            <el-table-column label="今日平台收益" prop="todayPlatformIncome" min-width="120" align="right">
              <template #default="{ row }"><span class="amount-orange">{{ formatCnyYuan(row.todayPlatformIncome) }}</span></template>
            </el-table-column>
            <el-table-column label="近1h成功率" min-width="130" align="center">
              <template #default="{ row }">
                <span :class="rateClass(row.last1hSuccessRate)">{{ rateText(row.last1hSuccessRate) }}</span>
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
import { formatCnyYuan } from '@/utils/amountFormat'

const activeTab = ref('merchants')
const merchantKeyword = ref('')
const supplierKeyword = ref('')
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

function rateText(rate: number) {
  const n = Number(rate)
  return `${(Number.isFinite(n) ? n : 0).toFixed(2)}%`
}

function keywordOf(value: string) {
  const text = value.trim()
  return text || undefined
}

async function loadMerchants() {
  loadingMerchants.value = true
  try {
    merchants.value = (await realtimeApi.getMerchants(keywordOf(merchantKeyword.value))) || []
  } finally {
    loadingMerchants.value = false
  }
}

async function loadSuppliers() {
  loadingSuppliers.value = true
  try {
    suppliers.value = (await realtimeApi.getSuppliers(keywordOf(supplierKeyword.value))) || []
  } finally {
    loadingSuppliers.value = false
  }
}

async function loadAll() {
  await Promise.allSettled([loadMerchants(), loadSuppliers()])
}

onMounted(loadAll)
</script>

<style scoped>
.realtime-tabs { margin-top: 4px; }
.tab-toolbar { display: flex; gap: 8px; margin-bottom: 12px; }
:deep(.el-tabs__item) { color: #334155; font-size: 14px; }
:deep(.el-tabs__item.is-active) { color: #3b82f6; }
:deep(.el-tabs__active-bar) { background: #3b82f6; }
:deep(.el-tabs__nav-wrap::after) { background: #e2e8f0; }
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }
.amount-green { color: #059669; font-weight: 600; }
.amount-blue { color: #2563eb; font-weight: 600; }
.amount-orange { color: #f59e0b; font-weight: 600; }
.rate-high { color: #10b981; font-weight: 600; }
.rate-mid { color: #f59e0b; font-weight: 600; }
.rate-low { color: #ef4444; font-weight: 600; }
.rate-sub { font-size: 11px; color: #334155; margin-left: 2px; }
</style>
