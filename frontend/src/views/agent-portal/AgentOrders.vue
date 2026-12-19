<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>{{ withdraw ? '代付订单' : '代收订单' }}</h2>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="平台单号">
        <el-input v-model="query.platformOrderNo" placeholder="精确匹配" clearable style="width: 200px" />
      </el-form-item>
      <el-form-item label="商户单号">
        <el-input v-model="query.merchantOrderNo" placeholder="精确匹配" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="商户">
        <el-select v-model="query.merchantId" placeholder="全部" clearable filterable style="width: 180px">
          <el-option
            v-for="item in merchants"
            :key="item.id"
            :label="merchantLabel(item)"
            :value="item.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 130px">
          <el-option v-for="item in statusOptions" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="下单时间">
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
    </SearchBar>
    <p class="range-hint">不选时间默认查今天。只填平台单号且不选时间时不限时间。查询跨度不能超过 31 天。{{ withdraw ? '代付填父单号可查出全部子单。' : '' }}</p>

    <div v-loading="statsLoading" class="stat-row">
      <div class="stat-card">
        <div class="stat-label">全部订单</div>
        <div class="stat-value">{{ stats.totalCount }} 笔</div>
        <div class="stat-sub">{{ formatMoney(stats.totalAmount) }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">成功订单</div>
        <div class="stat-value">{{ stats.successCount }} 笔</div>
        <div class="stat-sub">{{ formatMoney(stats.successAmount) }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">代理佣金</div>
        <div class="stat-value amount-green">{{ formatMoney(stats.agentCommission) }}</div>
        <div class="stat-sub">{{ statsRangeText }}</div>
      </div>
    </div>

    <div class="table-card">
      <PageTable
        :data="list"
        :total="total"
        :loading="loading"
        :page="query.pageNumber"
        :size="query.pageSize"
        @page-change="onPageChange"
      >
        <el-table-column label="平台单号" prop="platformOrderNo" min-width="180" show-overflow-tooltip />
        <el-table-column label="商户单号" min-width="150" show-overflow-tooltip>
          <template #default="{ row }">{{ row.merchantOrderNo || '-' }}</template>
        </el-table-column>
        <el-table-column v-if="withdraw" label="父单号" min-width="170" show-overflow-tooltip>
          <template #default="{ row }">{{ row.parentOrderNo || '-' }}</template>
        </el-table-column>
        <el-table-column label="商户" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ merchantText(row) }}</template>
        </el-table-column>
        <el-table-column label="产品" min-width="110" show-overflow-tooltip>
          <template #default="{ row }">{{ row.productName || '-' }}</template>
        </el-table-column>
        <el-table-column label="金额" min-width="110" align="right">
          <template #default="{ row }">{{ formatMoney(row.amount) }}</template>
        </el-table-column>
        <el-table-column label="商户费率" min-width="90" align="right">
          <template #default="{ row }">{{ formatRate(row.merchantRate) }}</template>
        </el-table-column>
        <el-table-column label="单笔费" min-width="90" align="right">
          <template #default="{ row }">{{ formatMoney(row.singleFee) }}</template>
        </el-table-column>
        <el-table-column label="手续费" min-width="100" align="right">
          <template #default="{ row }">{{ formatMoney(row.fee) }}</template>
        </el-table-column>
        <el-table-column label="佣金方式" min-width="90">
          <template #default="{ row }">{{ row.agentCommissionMode === 'percent' ? '按比例' : '按点数' }}</template>
        </el-table-column>
        <el-table-column label="代理费率" min-width="90" align="right">
          <template #default="{ row }">{{ formatRate(row.agentRate) }}</template>
        </el-table-column>
        <el-table-column label="代理单笔费" min-width="100" align="right">
          <template #default="{ row }">{{ row.agentCommissionMode === 'percent' ? formatMoney(row.agentSingleFee) : '-' }}</template>
        </el-table-column>
        <el-table-column label="代理佣金" min-width="100" align="right">
          <template #default="{ row }">{{ formatMoney(row.agentCommission) }}</template>
        </el-table-column>
        <el-table-column label="状态" min-width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" size="small">{{ row.statusName || row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="测试" width="70" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.isTest" type="warning" size="small">测试</el-tag>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="下单时间" prop="createdAt" min-width="160" />
        <el-table-column label="完成时间" min-width="160">
          <template #default="{ row }">{{ row.finishedAt || '-' }}</template>
        </el-table-column>
      </PageTable>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { agentPortalApi } from '@/api/agentPortal'
import {
  dateRangeShortcuts,
  dateTimeDisplayFormat,
  dateTimeValueFormat,
  defaultDateRangeTime,
  normalizeRangeEnd,
  normalizeRangeStart,
} from '@/utils/date'
import { formatBackendCny } from '@/utils/amountFormat'
import { withMoney } from '@/utils/settlement'
import type { AgentPortalMerchant, AgentPortalOrder, AgentPortalOrderQuery, AgentPortalOrderStats } from '@/types'

const route = useRoute()
const withdraw = computed(() => route.meta.orderKind === 'withdraw')

const loading = ref(false)
const statsLoading = ref(false)
const list = ref<AgentPortalOrder[]>([])
const total = ref(0)
const merchants = ref<AgentPortalMerchant[]>([])
const dateRange = ref<[string, string] | null>(null)
const stats = ref<AgentPortalOrderStats>({
  totalCount: 0,
  totalAmount: 0,
  successCount: 0,
  successAmount: 0,
  agentCommission: 0,
})

const query = reactive<AgentPortalOrderQuery>({
  pageNumber: 1,
  pageSize: 20,
  platformOrderNo: '',
  merchantOrderNo: '',
  status: '',
})

const payStatusOptions = [
  { label: '已创建', value: 'created' },
  { label: '受理中', value: 'waiting_callback' },
  { label: '处理中', value: 'forward_failed' },
  { label: '付款中', value: 'matched' },
  { label: '审核中', value: 'pending_review' },
  { label: '审核异常', value: 'abnormal' },
  { label: '支付成功', value: 'success' },
  { label: '支付失败', value: 'failed' },
  { label: '已过期', value: 'expired' },
  { label: '已撤销', value: 'cancelled' },
  { label: '已冲正', value: 'reversed' },
]

const withdrawStatusOptions = [
  { label: '已创建', value: 'created' },
  { label: '受理中', value: 'waiting_callback' },
  { label: '处理中', value: 'forward_failed' },
  { label: '出款成功', value: 'success' },
  { label: '出款失败', value: 'failed' },
  { label: '已过期', value: 'expired' },
  { label: '已撤销', value: 'cancelled' },
  { label: '已冲正', value: 'reversed' },
]

const statusOptions = computed(() => (withdraw.value ? withdrawStatusOptions : payStatusOptions))

const statsRangeText = computed(() => {
  if (!stats.value.startAt || !stats.value.endAt) return '成功订单佣金合计'
  return `${stats.value.startAt} 至 ${stats.value.endAt}`
})

function formatMoney(val?: number | null) {
  if (val == null) return '-'
  return withMoney(formatBackendCny(val))
}

function formatRate(rate?: number | null) {
  if (rate == null) return '-'
  return `${(rate * 100).toFixed(2)}%`
}

function merchantLabel(item: AgentPortalMerchant) {
  return item.merchantName ? `${item.account} ${item.merchantName}` : item.account
}

function merchantText(row: AgentPortalOrder) {
  const account = row.merchantAccount || ''
  const name = row.merchantName || ''
  if (account && name) return `${account} ${name}`
  return account || name || '-'
}

function statusType(status: string) {
  if (status === 'success') return 'success'
  if (status === 'failed' || status === 'abnormal') return 'danger'
  if (status === 'expired' || status === 'cancelled' || status === 'reversed') return 'info'
  return 'warning'
}

function buildParams(): AgentPortalOrderQuery {
  const params: AgentPortalOrderQuery = {
    pageNumber: query.pageNumber,
    pageSize: query.pageSize,
  }
  if (query.merchantId) params.merchantId = query.merchantId
  if (query.platformOrderNo) params.platformOrderNo = query.platformOrderNo
  if (query.merchantOrderNo) params.merchantOrderNo = query.merchantOrderNo
  if (query.status) params.status = query.status
  const startAt = normalizeRangeStart(dateRange.value?.[0])
  const endAt = normalizeRangeEnd(dateRange.value?.[1])
  if (startAt) params.startAt = startAt
  if (endAt) params.endAt = endAt
  return params
}

async function loadMerchants() {
  const fetchPage = withdraw.value ? agentPortalApi.getWithdrawMerchants : agentPortalApi.getPayMerchants
  const all: AgentPortalMerchant[] = []
  let pageNumber = 1
  let totalRow = 0
  do {
    const res = await fetchPage({ pageNumber, pageSize: 200 })
    all.push(...(res.records ?? []))
    totalRow = res.totalRow ?? all.length
    pageNumber += 1
  } while (all.length < totalRow && pageNumber <= 20)
  merchants.value = all
}

async function loadData() {
  loading.value = true
  statsLoading.value = true
  const params = buildParams()
  const statsParams: AgentPortalOrderQuery = {}
  if (params.merchantId) statsParams.merchantId = params.merchantId
  if (params.startAt) statsParams.startAt = params.startAt
  if (params.endAt) statsParams.endAt = params.endAt
  try {
    const listReq = withdraw.value ? agentPortalApi.getWithdrawOrders(params) : agentPortalApi.getPayOrders(params)
    const statsReq = withdraw.value ? agentPortalApi.getWithdrawOrderStats(statsParams) : agentPortalApi.getPayOrderStats(statsParams)
    const [res, stat] = await Promise.all([listReq, statsReq])
    list.value = res.records ?? []
    total.value = res.totalRow ?? 0
    stats.value = stat
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
    statsLoading.value = false
  }
}

function onSearch() {
  query.pageNumber = 1
  loadData()
}

function onReset() {
  query.pageNumber = 1
  query.platformOrderNo = ''
  query.merchantOrderNo = ''
  query.merchantId = undefined
  query.status = ''
  dateRange.value = null
  loadData()
}

function onPageChange(page: number, size: number) {
  query.pageNumber = page
  query.pageSize = size
  loadData()
}

function applyRouteOrderNo() {
  const orderNo = typeof route.query.platformOrderNo === 'string' ? route.query.platformOrderNo : ''
  if (!orderNo) return
  query.platformOrderNo = orderNo
  dateRange.value = null
}

watch(() => route.fullPath, () => {
  if (route.path !== '/agent/pay-orders' && route.path !== '/agent/withdraw-orders') return
  applyRouteOrderNo()
  query.pageNumber = 1
  loadMerchants().catch(() => { merchants.value = [] })
  loadData()
}, { immediate: true })
</script>

<style scoped>
.range-hint {
  margin: -4px 0 12px;
  font-size: 12px;
  color: #334155;
  line-height: 1.4;
}

.stat-row {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

.stat-card {
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 14px 16px;
}

.stat-label {
  font-size: 12px;
  color: #334155;
}

.stat-value {
  margin-top: 6px;
  font-size: 18px;
  font-weight: 700;
  color: #1e293b;
}

.stat-value.amount-green {
  color: #059669;
}

.stat-sub {
  margin-top: 4px;
  font-size: 12px;
  color: #475569;
}
</style>
