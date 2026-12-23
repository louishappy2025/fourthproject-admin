<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>代收订单</h2>
      <div class="page-title-bar-actions">
        <ListAutoRefresh v-model:enabled="autoRefreshEnabled" v-model:interval="intervalSeconds" />
        <el-button v-if="canExport" :loading="exporting" @click="onExport">导出 Excel</el-button>
      </div>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="平台单号">
        <el-input v-model="query.platformOrderNo" placeholder="请输入" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="商户单号">
        <el-input v-model="query.merchantOrderNo" placeholder="请输入" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 140px">
          <el-option label="受理中" value="waiting_callback" />
          <el-option label="处理中" value="forward_failed" />
          <el-option label="付款中" value="matched" />
          <el-option label="审核中" value="pending_review" />
          <el-option label="审核异常" value="abnormal" />
          <el-option label="支付成功" value="success" />
          <el-option label="支付失败" value="failed" />
          <el-option label="已过期" value="expired" />
          <el-option label="已撤销" value="cancelled" />
        </el-select>
      </el-form-item>
      <el-form-item label="通知状态">
        <el-select v-model="query.notifyStatus" placeholder="全部" clearable style="width: 110px">
          <el-option label="待通知" value="pending" />
          <el-option label="已通知" value="success" />
          <el-option label="通知失败" value="failed" />
        </el-select>
      </el-form-item>
      <el-form-item label="金额">
        <el-input-number v-model="query.amountMin" :min="0" :precision="2" placeholder="最小" controls-position="right" style="width: 120px" />
        <span style="margin: 0 6px; color: #334155">-</span>
        <el-input-number v-model="query.amountMax" :min="0" :precision="2" placeholder="最大" controls-position="right" style="width: 120px" />
      </el-form-item>
      <el-form-item label="创建时间">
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
      <el-form-item label="完成时间">
        <el-date-picker
          v-model="finishedDateRange"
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

    <div v-loading="statsLoading" class="order-stats order-stats--cols-3">
      <div
        v-for="card in statCards"
        :key="card.key"
        class="order-stat-card"
        :class="`order-stat-card--${card.key}`"
      >
        <div class="order-stat-title">{{ card.title }}</div>
        <div class="order-stat-metrics">
          <span><strong>{{ card.group.count }}</strong> 笔</span>
          <span>金额 <em class="amount-text">{{ formatMoney(card.group.totalAmount) }}</em></span>
          <span>手续费 <em class="fee-text">{{ formatMoney(card.group.totalFee) }}</em></span>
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
          <template #default="{ row }">
            <span class="amount-text">{{ formatCnyYuan(row.amount) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="手续费" prop="fee" min-width="100" align="right">
          <template #default="{ row }">
            <span v-if="row.fee != null" class="fee-text">{{ formatCnyYuan(row.fee) }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" size="small">{{ statusLabel(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="通知状态" min-width="90" align="center">
          <template #default="{ row }">
            <el-tag
              v-if="row.notifyStatus"
              :type="row.notifyStatus === 'success' ? 'success' : row.notifyStatus === 'failed' ? 'warning' : 'info'"
              size="small"
            >{{ row.notifyStatusName || row.notifyStatus }}</el-tag>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="测试单" min-width="80" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.isTest" type="warning" size="small">测试</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="完成时间" min-width="160">
          <template #default="{ row }">{{ row.finishedAt || '-' }}</template>
        </el-table-column>
        <el-table-column label="回调时间" prop="callbackAt" min-width="160">
          <template #default="{ row }">{{ row.callbackAt || '-' }}</template>
        </el-table-column>
        <el-table-column label="失败原因" prop="failReason" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">{{ row.status === 'failed' ? (row.failReason || '-') : '-' }}</template>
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
import ListAutoRefresh from '@/components/common/ListAutoRefresh.vue'
import { useListAutoRefresh } from '@/composables/useListAutoRefresh'
import { merchantPortalApi } from '@/api/merchantPortal'
import { useAuthStore } from '@/stores/auth'
import { dateTimeValueFormat, dateTimeDisplayFormat, dateRangeShortcuts, defaultDateRangeTime, normalizeRangeStart, normalizeRangeEnd } from '@/utils/date'
import type { MerchantPayOrder, MerchantOrderQuery, MerchantPayOrderStats, MerchantOrderStatsQuery } from '@/types'
import { formatBackendCny, formatCnyYuan } from '@/utils/amountFormat'
import { withMoney } from '@/utils/settlement'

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
const finishedDateRange = ref<[string, string] | null>(null)

const query = reactive<MerchantOrderQuery>({
  pageNumber: 1,
  pageSize: 20,
  platformOrderNo: '',
  merchantOrderNo: '',
  status: '',
  notifyStatus: '',
})

const statusMap: Record<string, { label: string; type: string }> = {
  waiting_callback: { label: '受理中', type: 'warning' },
  forward_failed: { label: '处理中', type: 'warning' },
  matched: { label: '付款中', type: 'warning' },
  pending_review: { label: '审核中', type: 'warning' },
  abnormal: { label: '审核异常', type: 'danger' },
  success: { label: '支付成功', type: 'success' },
  failed: { label: '支付失败', type: 'danger' },
  expired: { label: '已过期', type: 'info' },
  cancelled: { label: '已撤销', type: 'info' },
}

function statusLabel(s: string) { return statusMap[s]?.label ?? s }
function statusType(s: string) { return (statusMap[s]?.type ?? 'info') as 'success' | 'info' | 'warning' | 'danger' }

const statCards = computed(() => [
  { key: 'processing', title: '进行中', group: stats.value.processing },
  { key: 'success', title: '收款成功', group: stats.value.success },
  { key: 'failed', title: '失败', group: stats.value.failed },
])

function formatMoney(n: number | string) {
  return withMoney(formatBackendCny(Number(n ?? 0)))
}

function buildStatsParams(): MerchantOrderStatsQuery {
  const params = buildListParams()
  const out: MerchantOrderStatsQuery = {}
  if (params.startAt) out.startAt = params.startAt
  if (params.endAt) out.endAt = params.endAt
  if (params.finishedStartAt) out.finishedStartAt = params.finishedStartAt
  if (params.finishedEndAt) out.finishedEndAt = params.finishedEndAt
  return out
}

async function loadData(opts?: { silent?: boolean }) {
  const silent = !!opts?.silent
  if (!silent) {
    loading.value = true
    statsLoading.value = true
  }
  try {
    const [res, s] = await Promise.all([
      merchantPortalApi.getPayOrders(buildListParams(), silent),
      merchantPortalApi.getPayOrdersStats(buildStatsParams(), silent),
    ])
    list.value = res.records ?? []
    total.value = res.totalRow ?? 0
    stats.value = s
  } catch {
    if (!silent) ElMessage.error('加载失败')
  } finally {
    if (!silent) {
      loading.value = false
      statsLoading.value = false
    }
  }
}

const { enabled: autoRefreshEnabled, intervalSeconds } = useListAutoRefresh('merchant-pay-order-list-auto-refresh', () => loadData({ silent: true }))

function onSearch() {
  query.pageNumber = 1
  loadData()
}

function onReset() {
  query.platformOrderNo = ''
  query.merchantOrderNo = ''
  query.status = ''
  query.notifyStatus = ''
  query.amountMin = undefined
  query.amountMax = undefined
  dateRange.value = null
  finishedDateRange.value = null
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
    startAt: normalizeRangeStart(dateRange.value?.[0]),
    endAt: normalizeRangeEnd(dateRange.value?.[1]),
    finishedStartAt: normalizeRangeStart(finishedDateRange.value?.[0]),
    finishedEndAt: normalizeRangeEnd(finishedDateRange.value?.[1]),
  }
  if (!params.platformOrderNo) delete params.platformOrderNo
  if (!params.merchantOrderNo) delete params.merchantOrderNo
  if (!params.status) delete params.status
  if (!params.notifyStatus) delete params.notifyStatus
  if (params.amountMin == null) delete params.amountMin
  if (params.amountMax == null) delete params.amountMax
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
