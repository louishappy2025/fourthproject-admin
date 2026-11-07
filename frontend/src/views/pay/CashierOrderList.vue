<template>
  <div class="page-container">
    <div class="page-title-bar">
      <div class="page-title-text">
        <h2>收银台订单</h2>
        <span class="page-title-hint">仅收银台撮合成功的代收单</span>
      </div>
      <div class="page-title-bar-actions">
        <ListAutoRefresh v-model:enabled="autoRefreshEnabled" v-model:interval="intervalSeconds" />
        <el-button type="primary" :icon="Refresh" @click="loadData()">刷新</el-button>
      </div>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="平台订单号">
        <el-input v-model="query.platformOrderNo" placeholder="请输入" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="商户订单号">
        <el-input v-model="query.merchantOrderNo" placeholder="请输入" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 130px">
          <el-option label="已撮合-待付款" value="matched" />
          <el-option label="待审核" value="pending_review" />
          <el-option label="成功" value="success" />
          <el-option label="失败" value="failed" />
          <el-option label="已过期" value="expired" />
          <el-option label="已取消" value="cancelled" />
          <el-option label="已冲正" value="reversed" />
        </el-select>
      </el-form-item>
      <el-form-item label="是否测试">
        <el-select v-model="query.isTest" placeholder="全部" clearable style="width: 100px">
          <el-option label="正式" :value="0" />
          <el-option label="测试" :value="1" />
        </el-select>
      </el-form-item>
      <el-form-item label="金额区间">
        <el-input v-model.number="query.amountMin" placeholder="最小" style="width: 100px" />
        <span class="range-sep">-</span>
        <el-input v-model.number="query.amountMax" placeholder="最大" style="width: 100px" />
      </el-form-item>
      <el-form-item label="创建时间">
        <el-date-picker
          v-model="dateRange"
          type="daterange"
          :shortcuts="dateRangeShortcuts"
          range-separator="至"
          start-placeholder="开始"
          end-placeholder="结束"
          :value-format="dateTimeValueFormat"
          style="width: 300px"
        />
      </el-form-item>
      <el-form-item label="商户">
        <el-select v-model="query.merchantId" placeholder="全部" clearable filterable style="width: 160px">
          <el-option v-for="m in merchantOptions" :key="m.id" :label="m.merchantName" :value="m.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="代理">
        <el-select v-model="query.agentId" placeholder="全部" clearable filterable style="width: 160px">
          <el-option v-for="a in agentOptions" :key="a.id" :label="a.account" :value="a.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="会员 ID">
        <el-input v-model="query.payerUserName" placeholder="精确匹配" clearable style="width: 180px" />
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable
        :data="list"
        :total="total"
        :loading="loading"
        :page="query.pageNumber"
        :size="query.pageSize"
        @page-change="onPageChange"
      >
        <el-table-column label="平台订单号" prop="platformOrderNo" min-width="180" show-overflow-tooltip />
        <el-table-column label="商户订单号" prop="merchantOrderNo" min-width="160" show-overflow-tooltip />
        <el-table-column label="商户" prop="merchantName" min-width="120" show-overflow-tooltip />
        <el-table-column label="订单金额" prop="amount" min-width="100" align="right">
          <template #default="{ row }">
            <span class="amount-text">{{ formatCnyYuan(row.amount) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="会员 ID" prop="payerUserName" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.payerUserName || '-' }}</template>
        </el-table-column>
        <el-table-column label="付款人" prop="payerRealName" min-width="100" show-overflow-tooltip>
          <template #default="{ row }">{{ row.payerRealName || '-' }}</template>
        </el-table-column>
        <el-table-column label="会员统计" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">
            <div v-if="row.payerStats" class="payer-stats">
              <div>充值次数 {{ row.payerStats.totalBuyCount }}</div>
              <div>近一个月 {{ row.payerStats.monthBuyCount }} / 今日 {{ row.payerStats.todayBuyCount }}</div>
              <div v-if="row.payerStats.maxBuyAmount != null">最高 {{ formatCnyYuan(row.payerStats.maxBuyAmount) }}</div>
              <div v-if="row.payerStats.avgBuyAmount != null">平均 {{ formatCnyYuan(row.payerStats.avgBuyAmount) }}</div>
            </div>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" prop="status" min-width="96" align="center" class-name="order-status-col">
          <template #default="{ row }">
            <StatusTag :status="row.status" :status-name="row.statusName" :fail-reason="row.failReason" />
          </template>
        </el-table-column>
        <el-table-column label="撮合状态" min-width="110" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.matchStatus" :type="matchStatusTag(row.matchStatus)" size="small">
              {{ matchStatusLabel(row.matchStatus) }}
            </el-tag>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="关联代付单" prop="withdrawOrderNo" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">{{ row.withdrawOrderNo || '-' }}</template>
        </el-table-column>
        <el-table-column label="撮合超时" prop="matchExpireAt" min-width="160">
          <template #default="{ row }">{{ row.matchExpireAt || '-' }}</template>
        </el-table-column>
        <el-table-column label="异常说明" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">{{ row.matchAbnormalRemark || '-' }}</template>
        </el-table-column>
        <el-table-column label="类型" min-width="70" align="center">
          <template #default="{ row }">
            <el-tag :type="isPayTestOrder(row.isTest) ? 'warning' : 'success'" size="small">
              {{ isPayTestOrder(row.isTest) ? '测试' : '正式' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="170" />
        <el-table-column label="操作" min-width="280" fixed="right" align="center" class-name="cashier-ops-col">
          <template #default="{ row }">
            <div class="table-actions table-actions--cols-3">
              <el-button text type="primary" size="small" @click="viewDetail(row.platformOrderNo)">详情</el-button>
              <el-button
                v-if="canMatchReview && canShowPayMatchReview(row)"
                text
                type="success"
                size="small"
                @click="openMatchReview(row.platformOrderNo)"
              >审核通过</el-button>
              <el-button
                v-if="canMatchReview && canShowPayMatchReview(row)"
                text
                type="warning"
                size="small"
                :loading="abnormalId === row.platformOrderNo"
                @click="handleAbnormal(row)"
              >异常</el-button>
              <el-button
                v-if="canMatchReview && canShowPayMatchReview(row)"
                text
                type="danger"
                size="small"
                @click="openMatchReview(row.platformOrderNo)"
              >审核驳回</el-button>
              <el-button
                v-if="canReverse && canShowPayReverse(row)"
                text
                type="danger"
                size="small"
                :loading="reversingId === row.platformOrderNo"
                @click="handleReverse(row.platformOrderNo)"
              >冲正</el-button>
              <el-button
                v-if="canOpLog"
                text
                type="info"
                size="small"
                @click="openOpLogs(row.platformOrderNo)"
              >操作记录</el-button>
            </div>
          </template>
        </el-table-column>
      </PageTable>
    </div>
  </div>

  <PayOrderDetail ref="detailDialogRef" @refreshList="loadData" />
  <PayMatchReviewDialog ref="matchReviewRef" @success="loadData" />
  <OrderOpLogsDialog ref="opLogsDialogRef" :fetch-logs="payApi.getOpLogs" />
</template>

<script setup lang="ts">
import { ref, reactive, watch, onMounted, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import ListAutoRefresh from '@/components/common/ListAutoRefresh.vue'
import { useListAutoRefresh } from '@/composables/useListAutoRefresh'
import StatusTag from './components/StatusTag.vue'
import PayOrderDetail from './PayOrderDetail.vue'
import PayMatchReviewDialog from '@/components/order/PayMatchReviewDialog.vue'
import OrderOpLogsDialog from '@/components/order/OrderOpLogsDialog.vue'
import { payApi } from '@/api/pay'
import { payMerchantApi } from '@/api/merchant'
import { agentApi } from '@/api/system'
import { useAuthStore } from '@/stores/auth'
import type { PayOrder, PayOrderQuery, MerchantOption, AgentOption } from '@/types'
import { dateTimeValueFormat, normalizeRangeStart, normalizeRangeEnd, dateRangeShortcuts } from '@/utils/date'
import {
  canShowPayMatchReview,
  canShowPayReverse,
  isPayTestOrder,
  isOrderConcurrentConflict,
  matchStatusLabel,
  confirmPayReverseDeductMerchant,
} from '@/utils/order'
import { formatCnyYuan } from '@/utils/amountFormat'

const authStore = useAuthStore()
const canMatchReview = computed(() => authStore.hasPermission('pay.order.match_review'))
const canReverse = computed(() => authStore.hasPermission('pay.order.reverse'))
const canOpLog = computed(() => authStore.hasPermission('pay.order.op_log'))

const detailDialogRef = ref<InstanceType<typeof PayOrderDetail> | null>(null)
const matchReviewRef = ref<InstanceType<typeof PayMatchReviewDialog> | null>(null)
const opLogsDialogRef = ref<InstanceType<typeof OrderOpLogsDialog> | null>(null)
const reversingId = ref<string | null>(null)
const abnormalId = ref<string | null>(null)

const list = ref<PayOrder[]>([])
const total = ref(0)
const loading = ref(false)
const dateRange = ref<[string, string] | null>(null)
const merchantOptions = ref<MerchantOption[]>([])
const agentOptions = ref<AgentOption[]>([])

const query = reactive<PayOrderQuery>({
  pageNumber: 1,
  pageSize: 20,
  platformOrderNo: '',
  merchantOrderNo: '',
  status: '',
  isTest: undefined,
  amountMin: undefined,
  amountMax: undefined,
  payerUserName: '',
})

watch(dateRange, (v) => {
  query.startAt = normalizeRangeStart(v?.[0])
  query.endAt = normalizeRangeEnd(v?.[1])
})

async function loadData(opts?: { silent?: boolean }) {
  const silent = !!opts?.silent
  if (!silent) loading.value = true
  try {
    const res = await payApi.getCashierOrders(query, silent)
    list.value = res.records
    total.value = res.totalRow
  } finally {
    if (!silent) loading.value = false
  }
}

const { enabled: autoRefreshEnabled, intervalSeconds } = useListAutoRefresh(
  'pay-cashier-order-list-auto-refresh',
  () => loadData({ silent: true }),
)

function onSearch() {
  query.pageNumber = 1
  loadData()
}

function onReset() {
  Object.assign(query, {
    pageNumber: 1,
    pageSize: 20,
    platformOrderNo: '',
    merchantOrderNo: '',
    status: '',
    isTest: undefined,
    amountMin: undefined,
    amountMax: undefined,
    merchantId: undefined,
    agentId: undefined,
    payerUserName: '',
    startAt: undefined,
    endAt: undefined,
  })
  dateRange.value = null
  loadData()
}

function onPageChange(page: number, size: number) {
  query.pageNumber = page
  query.pageSize = size
  loadData()
}

function viewDetail(platformOrderNo: string) {
  detailDialogRef.value?.open(platformOrderNo, { cashier: true })
}

function openOpLogs(platformOrderNo: string) {
  opLogsDialogRef.value?.open(platformOrderNo)
}

function openMatchReview(platformOrderNo: string) {
  matchReviewRef.value?.open(platformOrderNo)
}

async function handleAbnormal(row: PayOrder) {
  let remark = ''
  try {
    const { value } = await ElMessageBox.prompt(
      '异常说明会展示给付款方，请勿填写内部信息。订单仍为待审核，之后仍可通过或驳回。',
      '标记异常',
      {
        inputPlaceholder: '请输入异常说明（不超过 200 字）',
        inputValue: row.matchAbnormalRemark || '',
        confirmButtonText: '确认标记',
        cancelButtonText: '取消',
        type: 'warning',
        inputValidator: (v) => {
          const text = v?.trim() ?? ''
          if (!text) return '异常说明不能为空'
          if (text.length > 200) return '异常说明不能超过200个字'
          return true
        },
      },
    )
    remark = value?.trim() ?? ''
  } catch {
    return
  }
  abnormalId.value = row.platformOrderNo
  try {
    await payApi.matchAbnormal(row.platformOrderNo, remark, row.status)
    ElMessage.success('已标记异常')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
  } finally {
    abnormalId.value = null
  }
}

function matchStatusTag(status: string): 'success' | 'warning' | 'danger' | 'info' {
  if (status === 'success') return 'success'
  if (status === 'proof_submitted') return 'warning'
  if (status === 'failed') return 'danger'
  return 'info'
}

function expectedStatusOf(platformOrderNo: string) {
  return list.value.find(o => o.platformOrderNo === platformOrderNo)?.status
}

async function handleReverse(platformOrderNo: string) {
  const row = list.value.find(o => o.platformOrderNo === platformOrderNo)
  if (row && isPayTestOrder(row.isTest)) {
    ElMessage.warning('测试订单无需冲正')
    return
  }
  const deductMerchantBalance = await confirmPayReverseDeductMerchant()
  if (deductMerchantBalance == null) return
  reversingId.value = platformOrderNo
  try {
    await payApi.reverse(platformOrderNo, expectedStatusOf(platformOrderNo), deductMerchantBalance)
    ElMessage.success('冲正成功')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
    else ElMessage.error('冲正失败，请稍后重试')
  } finally {
    reversingId.value = null
  }
}

async function loadOptions() {
  const opts = { includeDisabled: true }
  const results = await Promise.allSettled([
    payMerchantApi.getOptions(opts),
    agentApi.getOptions(opts),
  ])
  if (results[0].status === 'fulfilled') merchantOptions.value = results[0].value || []
  if (results[1].status === 'fulfilled') agentOptions.value = results[1].value || []
}

onMounted(() => { loadData(); loadOptions() })
</script>

<style scoped>
.page-title-text {
  display: flex;
  align-items: baseline;
  gap: 12px;
  min-width: 0;
}

.page-title-hint {
  font-size: 13px;
  font-weight: 400;
  color: #94a3b8;
}

.range-sep {
  padding: 0 6px;
  color: #6b7280;
}

.amount-text {
  color: #60a5fa;
  font-weight: 600;
}

.text-muted {
  color: #6b7280;
}

.payer-stats {
  font-size: 12px;
  line-height: 1.45;
  color: #cbd5e1;
}

:deep(td.cashier-ops-col) {
  height: auto !important;
}

:deep(td.cashier-ops-col .cell) {
  display: flex;
  align-items: center;
  justify-content: center;
  height: auto;
  min-height: 52px;
  padding: 8px 8px;
  overflow: visible;
  white-space: normal;
}
</style>
