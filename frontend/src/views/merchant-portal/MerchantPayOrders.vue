<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>代收订单</h2>
      <el-button v-if="canExport" :loading="exporting" @click="onExport">导出 Excel</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="平台单号">
        <el-input v-model="query.platformOrderNo" placeholder="请输入" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="商户单号">
        <el-input v-model="query.merchantOrderNo" placeholder="请输入" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 120px">
          <el-option label="待处理" value="pending" />
          <el-option label="成功" value="success" />
          <el-option label="失败" value="failed" />
          <el-option label="已过期" value="expired" />
        </el-select>
      </el-form-item>
      <el-form-item label="创建时间">
        <el-date-picker
          v-model="dateRange"
          type="datetimerange"
          :shortcuts="dateRangeShortcuts"
          range-separator="至"
          start-placeholder="开始时间"
          end-placeholder="结束时间"
          style="width: 360px"
          value-format="YYYY-MM-DDTHH:mm:ss"
        />
      </el-form-item>
    </SearchBar>

    <div v-loading="statsLoading" class="merchant-order-stats merchant-order-stats--3">
      <div
        v-for="card in statCards"
        :key="card.key"
        class="merchant-stat-card"
        :class="`merchant-stat-card--${card.key}`"
      >
        <div class="merchant-stat-title">{{ card.title }}</div>
        <div class="merchant-stat-metrics">
          <span><strong>{{ card.group.count }}</strong> 笔</span>
          <span>金额 <em>¥{{ formatMoney(card.group.totalAmount) }}</em></span>
          <span>手续费 <em>¥{{ formatMoney(card.group.totalFee) }}</em></span>
        </div>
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
        <el-table-column label="平台单号" prop="platformOrderNo" min-width="180" />
        <el-table-column label="商户单号" prop="merchantOrderNo" min-width="160" show-overflow-tooltip />
        <el-table-column label="金额" prop="amount" min-width="100" align="right">
          <template #default="{ row }">{{ row.amount?.toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="手续费" prop="fee" min-width="100" align="right">
          <template #default="{ row }">{{ row.fee?.toFixed(2) ?? '-' }}</template>
        </el-table-column>
        <el-table-column label="状态" min-width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" size="small">{{ statusLabel(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="测试单" min-width="80" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.isTest" type="warning" size="small">测试</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="回调时间" prop="callbackAt" min-width="160">
          <template #default="{ row }">{{ row.callbackAt || '-' }}</template>
        </el-table-column>
        <el-table-column label="失败原因" prop="failReason" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">{{ row.failReason || '-' }}</template>
        </el-table-column>
      </PageTable>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { ElMessage } from 'element-plus'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { merchantPortalApi } from '@/api/merchantPortal'
import { useAuthStore } from '@/stores/auth'
import { dateRangeShortcuts } from '@/utils/date'
import type { MerchantPayOrder, MerchantOrderQuery, MerchantPayOrderStats, MerchantOrderStatsQuery } from '@/types'

const authStore = useAuthStore()
const canExport = computed(() => authStore.hasPermission('merchant.order.export'))

const EMPTY_PAY_STATS: MerchantPayOrderStats = {
  processing: { count: 0, totalAmount: 0, totalFee: 0 },
  success: { count: 0, totalAmount: 0, totalFee: 0 },
  failed: { count: 0, totalAmount: 0, totalFee: 0 },
}

const loading = ref(false)
const statsLoading = ref(false)
const exporting = ref(false)
const stats = ref<MerchantPayOrderStats>({ ...EMPTY_PAY_STATS })
const list = ref<MerchantPayOrder[]>([])
const total = ref(0)
const dateRange = ref<[string, string] | null>(null)

const query = reactive<MerchantOrderQuery>({
  pageNumber: 1,
  pageSize: 20,
  platformOrderNo: '',
  merchantOrderNo: '',
  status: '',
})

const statusMap: Record<string, { label: string; type: string }> = {
  pending: { label: '待处理', type: 'info' },
  success: { label: '成功', type: 'success' },
  failed: { label: '失败', type: 'danger' },
  expired: { label: '已过期', type: 'warning' },
  cancelled: { label: '已撤销', type: 'warning' },
}

function statusLabel(s: string) { return statusMap[s]?.label ?? s }
function statusType(s: string) { return (statusMap[s]?.type ?? 'info') as 'success' | 'info' | 'warning' | 'danger' }

const statCards = computed(() => [
  { key: 'processing', title: '进行中', group: stats.value.processing },
  { key: 'success', title: '收款成功', group: stats.value.success },
  { key: 'failed', title: '失败', group: stats.value.failed },
])

function formatMoney(n: number | string) {
  return Number(n ?? 0).toFixed(2)
}

function buildStatsParams(): MerchantOrderStatsQuery {
  const params = buildListParams()
  const out: MerchantOrderStatsQuery = {}
  if (params.startAt) out.startAt = params.startAt
  if (params.endAt) out.endAt = params.endAt
  return out
}

async function loadData() {
  loading.value = true
  statsLoading.value = true
  try {
    const [res, s] = await Promise.all([
      merchantPortalApi.getPayOrders(buildListParams()),
      merchantPortalApi.getPayOrdersStats(buildStatsParams()),
    ])
    list.value = res.records ?? []
    total.value = res.totalRow ?? 0
    stats.value = s
  } catch {
    ElMessage.error('加载失败')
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
  query.platformOrderNo = ''
  query.merchantOrderNo = ''
  query.status = ''
  dateRange.value = null
  query.pageNumber = 1
  loadData()
}

function onPageChange(page: number, size: number) {
  query.pageNumber = page
  query.pageSize = size
  loadData()
}

function buildListParams(): MerchantOrderQuery {
  const params: MerchantOrderQuery = {
    ...query,
    startAt: dateRange.value?.[0],
    endAt: dateRange.value?.[1],
  }
  if (!params.platformOrderNo) delete params.platformOrderNo
  if (!params.merchantOrderNo) delete params.merchantOrderNo
  if (!params.status) delete params.status
  return params
}

async function onExport() {
  exporting.value = true
  try {
    await merchantPortalApi.exportPayOrders(buildListParams())
  } finally {
    exporting.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.merchant-order-stats {
  display: grid;
  gap: 12px;
  margin-bottom: 16px;
}
.merchant-order-stats--3 { grid-template-columns: repeat(3, 1fr); }
.merchant-order-stats--4 { grid-template-columns: repeat(4, 1fr); }
.merchant-stat-card {
  padding: 14px 16px;
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  border-left-width: 4px;
}
.merchant-stat-card--processing,
.merchant-stat-card--pending { border-left-color: #94a3b8; }
.merchant-stat-card--waitingCallback { border-left-color: #3b82f6; }
.merchant-stat-card--success { border-left-color: #10b981; }
.merchant-stat-card--failed { border-left-color: #f87171; }
.merchant-stat-title {
  font-size: 14px;
  font-weight: 600;
  color: #334155;
  margin-bottom: 8px;
}
.merchant-stat-metrics {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  color: #64748b;
}
.merchant-stat-metrics em { font-style: normal; color: #0f172a; font-weight: 600; }
</style>
