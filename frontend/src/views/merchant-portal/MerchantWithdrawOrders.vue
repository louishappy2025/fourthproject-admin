<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>代付订单</h2>
      <div class="page-title-bar-actions">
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
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 130px">
          <el-option label="已创建" value="created" />
          <el-option label="待回调" value="waiting_callback" />
          <el-option label="转发失败" value="forward_failed" />
          <el-option label="成功" value="success" />
          <el-option label="失败" value="failed" />
          <el-option label="已过期" value="expired" />
          <el-option label="已撤销" value="cancelled" />
          <el-option label="已冲正" value="reversed" />
        </el-select>
      </el-form-item>
      <el-form-item label="金额区间">
        <el-input v-model.number="query.amountMin" placeholder="最小" style="width: 100px" />
        <span class="range-sep">-</span>
        <el-input v-model.number="query.amountMax" placeholder="最大" style="width: 100px" />
      </el-form-item>
      <el-form-item label="冲正过滤">
        <el-select v-model="query.isReversed" placeholder="全部" clearable style="width: 120px">
          <el-option label="仅冲正" :value="true" />
          <el-option label="排除冲正" :value="false" />
        </el-select>
      </el-form-item>
      <el-form-item label="创建时间">
        <el-date-picker
          v-model="dateRange"
          type="datetimerange"
          :shortcuts="dateRangeShortcuts"
          :default-time="defaultDateRangeTime"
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
          range-separator="至"
          start-placeholder="开始时间"
          end-placeholder="结束时间"
          style="width: 360px"
          :value-format="dateTimeValueFormat"
        />
      </el-form-item>
    </SearchBar>

    <div v-loading="statsLoading" class="order-stats order-stats--cols-4">
      <div
        v-for="card in statCards"
        :key="card.key"
        class="order-stat-card"
        :class="`order-stat-card--${card.key}`"
      >
        <div class="order-stat-title">{{ card.title }}</div>
        <div class="order-stat-metrics">
          <span><strong>{{ card.group.count }}</strong> 笔</span>
          <span>金额 <em class="amount-text">¥{{ formatMoney(card.group.totalAmount) }}</em></span>
          <span>手续费 <em class="fee-text">¥{{ formatMoney(card.group.totalFee) }}</em></span>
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
            <span class="amount-text">¥{{ row.amount?.toFixed(2) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="手续费" prop="fee" min-width="100" align="right">
          <template #default="{ row }">
            <span v-if="row.fee != null" class="fee-text">¥{{ row.fee.toFixed(2) }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="收款账号" prop="accountNo" min-width="160" show-overflow-tooltip />
        <el-table-column label="收款人" prop="accountName" min-width="100" show-overflow-tooltip />
        <el-table-column label="银行" prop="bankName" min-width="100" show-overflow-tooltip />
        <el-table-column label="状态" min-width="110" align="center">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" size="small">{{ row.statusName || statusLabel(row.status) }}</el-tag>
            <el-tag v-if="row.isReversed && row.status !== 'reversed'" size="small" type="info" style="margin-left: 4px">已冲正</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="通知状态" min-width="90" align="center">
          <template #default="{ row }">
            <el-tag
              v-if="row.notifyStatus"
              :type="row.notifyStatus === 'success' ? 'success' : row.notifyStatus === 'failed' ? 'danger' : 'info'"
              size="small"
            >{{ row.notifyStatusName || row.notifyStatus }}</el-tag>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="完成时间" min-width="160">
          <template #default="{ row }">{{ row.finishedAt || '-' }}</template>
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
import { dateTimeValueFormat, dateRangeShortcuts, defaultDateRangeTime, normalizeRangeStart, normalizeRangeEnd } from '@/utils/date'
import type {
  MerchantWithdrawOrder,
  MerchantOrderQuery,
  MerchantWithdrawOrderStats,
  MerchantOrderStatsQuery,
} from '@/types'

const authStore = useAuthStore()
const canExport = computed(() => authStore.hasPermission('merchant.withdraw.export'))

const EMPTY_WITHDRAW_STATS: MerchantWithdrawOrderStats = {
  pending: { count: 0, totalAmount: 0, totalFee: 0 },
  waitingCallback: { count: 0, totalAmount: 0, totalFee: 0 },
  success: { count: 0, totalAmount: 0, totalFee: 0 },
  failed: { count: 0, totalAmount: 0, totalFee: 0 },
}

const loading = ref(false)
const statsLoading = ref(false)
const exporting = ref(false)
const stats = ref<MerchantWithdrawOrderStats>({ ...EMPTY_WITHDRAW_STATS })
const list = ref<MerchantWithdrawOrder[]>([])
const total = ref(0)
const dateRange = ref<[string, string] | null>(null)
const finishedDateRange = ref<[string, string] | null>(null)

const query = reactive<MerchantOrderQuery>({
  pageNumber: 1,
  pageSize: 20,
  platformOrderNo: '',
  merchantOrderNo: '',
  status: '',
  amountMin: undefined,
  amountMax: undefined,
  isReversed: undefined,
})

const statusMap: Record<string, { label: string; type: string }> = {
  created: { label: '已创建', type: 'info' },
  waiting_callback: { label: '待回调', type: 'warning' },
  forward_failed: { label: '转发失败', type: 'danger' },
  success: { label: '成功', type: 'success' },
  failed: { label: '失败', type: 'danger' },
  expired: { label: '已过期', type: 'info' },
  cancelled: { label: '已撤销', type: 'warning' },
  reversed: { label: '已冲正', type: 'info' },
}

function statusLabel(s: string) { return statusMap[s]?.label ?? s }
function statusType(s: string) { return (statusMap[s]?.type ?? 'info') as 'success' | 'info' | 'warning' | 'danger' }

const statCards = computed(() => [
  { key: 'pending', title: '待处理', group: stats.value.pending },
  { key: 'waitingCallback', title: '待出款', group: stats.value.waitingCallback },
  { key: 'success', title: '出款成功', group: stats.value.success },
  { key: 'failed', title: '出款失败', group: stats.value.failed },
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
  if (params.amountMin == null) delete params.amountMin
  if (params.amountMax == null) delete params.amountMax
  if (params.isReversed === undefined) delete params.isReversed
  return params
}

async function loadData() {
  loading.value = true
  statsLoading.value = true
  try {
    const [res, s] = await Promise.all([
      merchantPortalApi.getWithdrawOrders(buildListParams()),
      merchantPortalApi.getWithdrawOrdersStats(buildStatsParams()),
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
  query.amountMin = undefined
  query.amountMax = undefined
  query.isReversed = undefined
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

async function onExport() {
  exporting.value = true
  try {
    await merchantPortalApi.exportWithdrawOrders(buildListParams())
  } finally {
    exporting.value = false
  }
}

onMounted(loadData)
</script>
