<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>代收日报</h2>
      <div class="page-title-bar-actions">
        <el-button :loading="exporting" @click="onExport">导出 Excel</el-button>
      </div>
    </div>

    <SearchBar :model="searchModel" @search="onSearch" @reset="onReset">
      <el-form-item label="统计时间">
        <el-date-picker
          v-model="dateRange"
          type="datetimerange"
          :shortcuts="dateRangeShortcuts"
          :default-time="defaultDateRangeTime"
          :format="dateTimeDisplayFormat"
          range-separator="至"
          start-placeholder="开始时间"
          end-placeholder="结束时间"
          style="width: 360px"
          :value-format="dateTimeValueFormat"
        />
      </el-form-item>
      <el-form-item v-if="activeTab === 'merchant' || activeTab === 'merchantProduct'" label="商户">
        <el-select v-model="filters.merchantId" placeholder="全部" clearable filterable style="width: 180px">
          <el-option v-for="m in merchantOptions" :key="m.id" :label="m.merchantName" :value="m.id" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="activeTab === 'merchant' || activeTab === 'merchantProduct'" label="商户账号">
        <el-input v-model="filters.merchantAccount" placeholder="账号或名称" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item v-if="activeTab === 'channel'" label="通道">
        <el-select v-model="filters.channelId" placeholder="全部" clearable filterable style="width: 160px">
          <el-option v-for="c in channelOptions" :key="c.id" :label="c.channelName" :value="c.id" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="activeTab === 'channel'" label="通道名">
        <el-input v-model="filters.channelName" placeholder="模糊" clearable style="width: 140px" />
      </el-form-item>
      <el-form-item v-if="activeTab === 'channel' || activeTab === 'product' || activeTab === 'merchantProduct'" label="产品">
        <el-select v-model="filters.productId" placeholder="全部" clearable filterable style="width: 160px">
          <el-option v-for="p in productOptions" :key="p.id" :label="p.productName" :value="p.id" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="activeTab === 'merchantProduct'" label="产品名">
        <el-input v-model="filters.productName" placeholder="模糊" clearable style="width: 140px" />
      </el-form-item>
      <el-form-item v-if="activeTab === 'channel'" label="供应商">
        <el-select v-model="filters.supplierId" placeholder="全部" clearable filterable style="width: 160px">
          <el-option v-for="s in supplierOptions" :key="s.id" :label="s.supplierName" :value="s.id" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="activeTab === 'agent'" label="代理">
        <el-select v-model="filters.agentId" placeholder="全部" clearable filterable style="width: 160px">
          <el-option v-for="a in agentOptions" :key="a.id" :label="a.account" :value="a.id" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="activeTab === 'agent'" label="代理账号">
        <el-input v-model="filters.agentAccount" placeholder="模糊" clearable style="width: 140px" />
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <el-tabs v-model="activeTab" @tab-change="onTabChange">
        <el-tab-pane label="平台" name="platform" />
        <el-tab-pane label="商户" name="merchant" />
        <el-tab-pane label="通道" name="channel" />
        <el-tab-pane label="产品" name="product" />
        <el-tab-pane label="代理" name="agent" />
        <el-tab-pane label="商户-产品" name="merchantProduct" />
      </el-tabs>

      <div v-if="summaryItems.length" class="summary-row">
        <div v-for="item in summaryItems" :key="item.label" class="summary-item">
          <div class="summary-label">{{ item.label }}</div>
          <div class="summary-value">{{ item.value }}</div>
        </div>
      </div>

      <el-table v-loading="loading" :data="rows" stripe style="width: 100%">
        <el-table-column label="日期" prop="date" width="120" />
        <el-table-column v-if="showMerchantCol" label="商户" prop="merchantName" min-width="140" show-overflow-tooltip />
        <el-table-column v-if="showChannelCol" label="通道" prop="channelName" min-width="140" show-overflow-tooltip />
        <el-table-column v-if="showProductCol" label="产品" prop="productName" min-width="140" show-overflow-tooltip />
        <el-table-column v-if="showAgentCol" label="代理" prop="agentAccount" min-width="120" show-overflow-tooltip />
        <el-table-column label="总笔数" prop="totalCount" width="90" align="right" />
        <el-table-column v-if="showTotalAmount" label="总金额" min-width="120" align="right">
          <template #default="{ row }">{{ formatCnyYuan(row.totalAmount) }}</template>
        </el-table-column>
        <el-table-column label="成功笔数" prop="successCount" width="90" align="right" />
        <el-table-column label="成功金额" min-width="120" align="right">
          <template #default="{ row }">{{ formatCnyYuan(row.successAmount) }}</template>
        </el-table-column>
        <el-table-column v-if="showFee" label="手续费" min-width="110" align="right">
          <template #default="{ row }">{{ formatCnyYuan(row.fee) }}</template>
        </el-table-column>
        <el-table-column v-if="showChannelCost" label="通道成本" min-width="110" align="right">
          <template #default="{ row }">{{ formatCnyYuan(row.channelCost) }}</template>
        </el-table-column>
        <el-table-column v-if="showAgentCommission" label="代理佣金" min-width="110" align="right">
          <template #default="{ row }">{{ formatCnyYuan(row.agentCommission) }}</template>
        </el-table-column>
        <el-table-column v-if="showPlatformIncome" label="平台净收益" min-width="120" align="right">
          <template #default="{ row }">{{ formatCnyYuan(row.platformIncome) }}</template>
        </el-table-column>
        <el-table-column v-if="showMerchantIncome" label="商户实收" min-width="120" align="right">
          <template #default="{ row }">{{ formatCnyYuan(row.merchantIncome) }}</template>
        </el-table-column>
        <el-table-column label="成功率" width="100" align="center">
          <template #default="{ row }">{{ formatRate(row.successRate) }}</template>
        </el-table-column>
        <el-table-column v-if="activeTab === 'merchant'" label="收银台成功笔数" min-width="120" align="right">
          <template #default="{ row }">{{ row.cashierSuccessCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column v-if="activeTab === 'merchant'" label="骗单笔数" width="90" align="right">
          <template #default="{ row }">{{ row.scamCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column v-if="activeTab === 'merchant'" label="骗单率" width="100" align="center">
          <template #default="{ row }">{{ formatRate(row.scamRate) }}</template>
        </el-table-column>
        <el-table-column v-if="activeTab === 'merchantProduct' && canViewMerchant" label="操作" width="100" fixed="right" align="center">
          <template #default="{ row }">
            <el-button text type="primary" size="small" @click="goMerchantRate(row)">费率明细</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import SearchBar from '@/components/common/SearchBar.vue'
import { analyticsApi } from '@/api/analytics'
import { payMerchantApi } from '@/api/merchant'
import { payChannelApi } from '@/api/channel'
import { payProductApi } from '@/api/product'
import { paySupplierApi } from '@/api/supplier'
import { agentApi } from '@/api/system'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import {
  dateTimeValueFormat, dateTimeDisplayFormat, dateRangeShortcuts, defaultDateRangeTime,
  normalizeRangeStart, normalizeRangeEnd, todayDateRange, last30DaysDateRange,
} from '@/utils/date'
import { formatCnyYuan } from '@/utils/amountFormat'
import type {
  PayDailyQuery, PayDailyResp, PayDailyRow, PayDailySummary,
  MerchantOption, ChannelOption, ProductOption, SupplierOption, AgentOption,
} from '@/types'

type DailyTab = 'platform' | 'merchant' | 'channel' | 'product' | 'agent' | 'merchantProduct'

const router = useRouter()
const { hasPermission } = useTenantBusinessWrite()
const canViewMerchant = computed(() => hasPermission('pay.merchant.view'))

const activeTab = ref<DailyTab>('platform')
const loading = ref(false)
const exporting = ref(false)
const dateRange = ref<[string, string] | null>(null)
const rows = ref<PayDailyRow[]>([])
const summary = ref<PayDailySummary | null>(null)
const searchModel = {} as Record<string, unknown>

const filters = reactive({
  merchantId: undefined as number | undefined,
  merchantAccount: '',
  channelId: undefined as number | undefined,
  channelName: '',
  productId: undefined as number | undefined,
  productName: '',
  supplierId: undefined as number | undefined,
  agentId: undefined as number | undefined,
  agentAccount: '',
})

const merchantOptions = ref<MerchantOption[]>([])
const channelOptions = ref<ChannelOption[]>([])
const productOptions = ref<ProductOption[]>([])
const supplierOptions = ref<SupplierOption[]>([])
const agentOptions = ref<AgentOption[]>([])

const showMerchantCol = computed(() => activeTab.value === 'merchant' || activeTab.value === 'merchantProduct')
const showChannelCol = computed(() => activeTab.value === 'channel')
const showProductCol = computed(() => activeTab.value === 'product' || activeTab.value === 'channel' || activeTab.value === 'merchantProduct')
const showAgentCol = computed(() => activeTab.value === 'agent')
const showTotalAmount = computed(() => activeTab.value === 'platform' || activeTab.value === 'product' || activeTab.value === 'agent')
const showFee = computed(() => activeTab.value === 'platform' || activeTab.value === 'merchant' || activeTab.value === 'merchantProduct')
const showChannelCost = computed(() => activeTab.value === 'channel')
const showAgentCommission = computed(() => activeTab.value === 'agent')
const showPlatformIncome = computed(() => activeTab.value !== 'channel' && activeTab.value !== 'agent')
const showMerchantIncome = computed(() => activeTab.value === 'merchantProduct')

const summaryItems = computed(() => {
  const s = summary.value
  if (!s) return []
  const items: { label: string; value: string }[] = []
  if (s.totalCount != null) items.push({ label: '总笔数', value: String(s.totalCount) })
  if (s.successCount != null) items.push({ label: '成功笔数', value: String(s.successCount) })
  if (s.totalAmount != null) items.push({ label: '总金额', value: formatCnyYuan(s.totalAmount) })
  if (s.successAmount != null) items.push({ label: '成功金额', value: formatCnyYuan(s.successAmount) })
  if (s.fee != null) items.push({ label: '手续费', value: formatCnyYuan(s.fee) })
  if (s.channelCost != null) items.push({ label: '通道成本', value: formatCnyYuan(s.channelCost) })
  if (s.agentCommission != null) items.push({ label: '代理佣金', value: formatCnyYuan(s.agentCommission) })
  if (s.platformIncome != null) items.push({ label: '平台净收益', value: formatCnyYuan(s.platformIncome) })
  if (s.merchantIncome != null) items.push({ label: '商户实收', value: formatCnyYuan(s.merchantIncome) })
  if (s.successRate != null) items.push({ label: '成功率', value: formatRate(s.successRate) })
  if (activeTab.value === 'merchant') {
    items.push({ label: '收银台成功笔数', value: String(s.cashierSuccessCount ?? 0) })
    items.push({ label: '骗单笔数', value: String(s.scamCount ?? 0) })
    items.push({ label: '骗单率', value: formatRate(s.scamRate) })
  }
  return items
})

function formatRate(rate?: number | null): string {
  return rate != null ? `${Number(rate).toFixed(2)}%` : '-'
}

function applyDefaultRange() {
  dateRange.value = activeTab.value === 'platform' ? last30DaysDateRange() : todayDateRange()
}

function buildParams(): PayDailyQuery {
  const params: PayDailyQuery = {}
  if (dateRange.value) {
    params.startAt = normalizeRangeStart(dateRange.value[0])
    params.endAt = normalizeRangeEnd(dateRange.value[1])
  }
  if (activeTab.value === 'merchant' || activeTab.value === 'merchantProduct') {
    if (filters.merchantId) params.merchantId = filters.merchantId
    if (filters.merchantAccount) params.merchantAccount = filters.merchantAccount
  }
  if (activeTab.value === 'channel') {
    if (filters.channelId) params.channelId = filters.channelId
    if (filters.channelName) params.channelName = filters.channelName
    if (filters.productId) params.productId = filters.productId
    if (filters.supplierId) params.supplierId = filters.supplierId
  }
  if (activeTab.value === 'product' && filters.productId) params.productId = filters.productId
  if (activeTab.value === 'agent') {
    if (filters.agentId) params.agentId = filters.agentId
    if (filters.agentAccount) params.agentAccount = filters.agentAccount
  }
  if (activeTab.value === 'merchantProduct') {
    if (filters.productId) params.productId = filters.productId
    if (filters.productName) params.productName = filters.productName
  }
  return params
}

function fetchDaily(params: PayDailyQuery): Promise<PayDailyResp> {
  switch (activeTab.value) {
    case 'platform': return analyticsApi.platformDaily(params)
    case 'merchant': return analyticsApi.merchantDaily(params)
    case 'channel': return analyticsApi.channelDaily(params)
    case 'product': return analyticsApi.productDaily(params)
    case 'agent': return analyticsApi.agentDaily(params)
    default: return analyticsApi.merchantProductDaily(params)
  }
}

function exportDaily(params: PayDailyQuery): Promise<void> {
  switch (activeTab.value) {
    case 'platform': return analyticsApi.exportPlatformDaily(params)
    case 'merchant': return analyticsApi.exportMerchantDaily(params)
    case 'channel': return analyticsApi.exportChannelDaily(params)
    case 'product': return analyticsApi.exportProductDaily(params)
    case 'agent': return analyticsApi.exportAgentDaily(params)
    default: return analyticsApi.exportMerchantProductDaily(params)
  }
}

async function loadData() {
  loading.value = true
  try {
    const res = await fetchDaily(buildParams())
    summary.value = res?.summary ?? null
    rows.value = res?.rows ?? []
  } catch {
    summary.value = null
    rows.value = []
  } finally {
    loading.value = false
  }
}

async function onExport() {
  exporting.value = true
  try {
    await exportDaily(buildParams())
  } finally {
    exporting.value = false
  }
}

function clearFilters() {
  filters.merchantId = undefined
  filters.merchantAccount = ''
  filters.channelId = undefined
  filters.channelName = ''
  filters.productId = undefined
  filters.productName = ''
  filters.supplierId = undefined
  filters.agentId = undefined
  filters.agentAccount = ''
}

function onSearch() {
  loadData()
}

function onReset() {
  clearFilters()
  applyDefaultRange()
  loadData()
}

function onTabChange() {
  clearFilters()
  applyDefaultRange()
  loadData()
}

function goMerchantRate(row: PayDailyRow) {
  if (!row.merchantId) return
  router.push({
    path: `/pay/merchants/${row.merchantId}`,
    query: row.productId != null ? { productId: String(row.productId) } : undefined,
  })
}

async function loadOptions() {
  const opts = { includeDisabled: true }
  const [m, c, p, s, a] = await Promise.allSettled([
    payMerchantApi.getOptions(opts),
    payChannelApi.getOptions(opts),
    payProductApi.getOptions(opts),
    paySupplierApi.getOptions(opts),
    agentApi.getOptions(opts),
  ])
  if (m.status === 'fulfilled') merchantOptions.value = m.value || []
  if (c.status === 'fulfilled') channelOptions.value = c.value || []
  if (p.status === 'fulfilled') productOptions.value = p.value || []
  if (s.status === 'fulfilled') supplierOptions.value = s.value || []
  if (a.status === 'fulfilled') agentOptions.value = a.value || []
}

onMounted(() => {
  applyDefaultRange()
  loadOptions()
  loadData()
})
</script>

<style scoped>
.summary-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}
.summary-item {
  min-width: 120px;
  padding: 10px 14px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
}
.summary-label { font-size: 12px; color: #334155; margin-bottom: 4px; }
.summary-value { font-size: 16px; font-weight: 600; color: #1e293b; }
</style>
