<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>代付订单</h2>
      <div class="page-title-bar-actions">
        <ListAutoRefresh v-model:enabled="autoRefreshEnabled" v-model:interval="intervalSeconds" />
        <el-button v-if="canSubmit" type="primary" :icon="Plus" @click="openSubmit">提交代付</el-button>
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
          <el-option label="待处理" value="created" />
          <el-option label="受理中" value="waiting_callback" />
          <el-option label="处理中" value="forward_failed" />
          <el-option label="处理中" value="matched" />
          <el-option label="出款成功" value="success" />
          <el-option label="出款失败" value="failed" />
          <el-option label="已过期" value="expired" />
          <el-option label="已撤销" value="cancelled" />
          <el-option label="已冲正" value="reversed" />
          <el-option label="已拆单" value="split" />
        </el-select>
      </el-form-item>
      <el-form-item label="通知状态">
        <el-select v-model="query.notifyStatus" placeholder="全部" clearable style="width: 110px">
          <el-option label="待通知" value="pending" />
          <el-option label="已通知" value="success" />
          <el-option label="通知失败" value="failed" />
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
        <el-table-column label="收款账号" prop="accountNo" min-width="160" show-overflow-tooltip />
        <el-table-column label="收款人" prop="accountName" min-width="100" show-overflow-tooltip />
        <el-table-column label="银行" prop="bankName" min-width="100" show-overflow-tooltip />
        <el-table-column label="状态" min-width="110" align="center">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" size="small">{{ statusLabel(row.status) }}</el-tag>
            <el-tag v-if="row.isReversed && row.status !== 'reversed'" size="small" type="info" style="margin-left: 4px">已冲正</el-tag>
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
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="完成时间" min-width="160">
          <template #default="{ row }">{{ row.finishedAt || '-' }}</template>
        </el-table-column>
        <el-table-column label="失败原因" prop="failReason" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">{{ row.status === 'failed' ? (row.failReason || '-') : '-' }}</template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="submitVisible" title="提交代付" width="960px" destroy-on-close @closed="resetSubmitForm">
      <div class="submit-toolbar">
        <el-button type="primary" plain :icon="Plus" @click="addSubmitRow">添加一行</el-button>
        <el-input
          v-model="batchGoogleCode"
          placeholder="谷歌验证码（必填）"
          maxlength="6"
          clearable
          style="width: 180px"
        />
      </div>
      <el-table
        :data="submitRows"
        border
        size="small"
        class="submit-table"
        :row-class-name="submitRowClassName"
      >
        <el-table-column label="#" width="44" align="center">
          <template #default="{ $index }">{{ $index + 1 }}</template>
        </el-table-column>
        <el-table-column label="出款方式" width="108">
          <template #default="{ row }">
            <el-select v-model="row.paymentType" size="small" @change="onSubmitRowTypeChange(row)">
              <el-option label="银行卡" value="bank_card" />
              <el-option label="支付宝" value="alipay" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="银行名称" min-width="120">
          <template #default="{ row }">
            <el-input
              v-if="row.paymentType === 'bank_card'"
              v-model="row.bankName"
              size="small"
              placeholder="如：中国农业银行"
            />
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="开户支行" min-width="110">
          <template #default="{ row }">
            <el-input
              v-if="row.paymentType === 'bank_card'"
              v-model="row.subbranch"
              size="small"
              placeholder="选填"
            />
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="收款账号" min-width="150">
          <template #default="{ row }">
            <el-input v-model="row.accountNo" size="small" :placeholder="row.paymentType === 'alipay' ? '支付宝账号' : '银行卡号'" />
          </template>
        </el-table-column>
        <el-table-column label="收款人" min-width="90">
          <template #default="{ row }">
            <el-input v-model="row.accountName" size="small" placeholder="姓名" />
          </template>
        </el-table-column>
        <el-table-column :label="`金额(${moneyUnit()})`" width="110">
          <template #default="{ row }">
            <el-input v-model="row.amount" size="small" placeholder="请输入金额" />
          </template>
        </el-table-column>
        <el-table-column label="商户单号" min-width="130">
          <template #default="{ row }">
            <el-input v-model="row.merchantOrderNo" size="small" placeholder="选填" />
          </template>
        </el-table-column>
        <el-table-column v-if="hasSubmitErrors" label="失败原因" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="submit-error">{{ row.errorMessage || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="56" fixed="right" align="center">
          <template #default="{ $index }">
            <el-button
              link
              type="danger"
              size="small"
              :disabled="submitRows.length <= 1"
              @click="removeSubmitRow($index)"
            >删</el-button>
          </template>
        </el-table-column>
      </el-table>
      <p class="submit-hint">可一次提交多笔；某笔失败不影响其余笔。提交后由平台处理出款。</p>
      <template #footer>
        <el-button @click="submitVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitSaving" @click="handleSubmit">确认提交</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import ListAutoRefresh from '@/components/common/ListAutoRefresh.vue'
import { useListAutoRefresh } from '@/composables/useListAutoRefresh'
import { merchantPortalApi } from '@/api/merchantPortal'
import { useAuthStore } from '@/stores/auth'
import { dateTimeValueFormat, dateTimeDisplayFormat, dateRangeShortcuts, defaultDateRangeTime, normalizeRangeStart, normalizeRangeEnd } from '@/utils/date'
import { parsePositiveDecimal } from '@/utils/financeValidation'
import type {
  MerchantWithdrawOrder,
  MerchantOrderQuery,
  MerchantWithdrawOrderStats,
  MerchantOrderStatsQuery,
  MerchantWithdrawPaymentType,
  MerchantWithdrawSubmitItem,
} from '@/types'
import { formatBackendCny, formatCnyYuan } from '@/utils/amountFormat'
import { withMoney, moneyUnit } from '@/utils/settlement'

interface SubmitRow {
  paymentType: MerchantWithdrawPaymentType
  bankName: string
  subbranch: string
  accountNo: string
  accountName: string
  amount: string
  merchantOrderNo: string
  errorMessage?: string
}

const authStore = useAuthStore()
const canExport = computed(() => authStore.hasPermission('merchant.withdraw.export'))
const canSubmit = computed(() => authStore.hasPermission('merchant.withdraw.submit'))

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
  notifyStatus: '',
  amountMin: undefined,
  amountMax: undefined,
  isReversed: undefined,
})

const statusMap: Record<string, { label: string; type: string }> = {
  created: { label: '待处理', type: 'warning' },
  waiting_callback: { label: '受理中', type: 'warning' },
  forward_failed: { label: '处理中', type: 'warning' },
  matched: { label: '处理中', type: 'warning' },
  success: { label: '出款成功', type: 'success' },
  failed: { label: '出款失败', type: 'danger' },
  expired: { label: '已过期', type: 'info' },
  cancelled: { label: '已撤销', type: 'info' },
  reversed: { label: '已冲正', type: 'info' },
  split: { label: '已拆单', type: 'info' },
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
  if (params.isReversed === undefined) delete params.isReversed
  return params
}

async function loadData(opts?: { silent?: boolean }) {
  const silent = !!opts?.silent
  if (!silent) {
    loading.value = true
    statsLoading.value = true
  }
  try {
    const [res, s] = await Promise.all([
      merchantPortalApi.getWithdrawOrders(buildListParams(), silent),
      merchantPortalApi.getWithdrawOrdersStats(buildStatsParams(), silent),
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

const { enabled: autoRefreshEnabled, intervalSeconds } = useListAutoRefresh('merchant-withdraw-order-list-auto-refresh', () => loadData({ silent: true }))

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

const submitVisible = ref(false)
const submitSaving = ref(false)
const batchGoogleCode = ref('')
const submitRows = ref<SubmitRow[]>([])

const hasSubmitErrors = computed(() => submitRows.value.some((r) => !!r.errorMessage))

function createEmptySubmitRow(): SubmitRow {
  return {
    paymentType: 'bank_card',
    bankName: '',
    subbranch: '',
    accountNo: '',
    accountName: '',
    amount: '',
    merchantOrderNo: '',
  }
}

function addSubmitRow() {
  submitRows.value.push(createEmptySubmitRow())
}

function removeSubmitRow(index: number) {
  if (submitRows.value.length <= 1) return
  submitRows.value.splice(index, 1)
}

function onSubmitRowTypeChange(row: SubmitRow) {
  if (row.paymentType === 'alipay') {
    row.bankName = ''
    row.subbranch = ''
  }
}

function submitRowClassName({ row }: { row: SubmitRow }) {
  return row.errorMessage ? 'submit-row--failed' : ''
}

function validateSubmitRow(row: SubmitRow, index: number): string | null {
  if (row.paymentType === 'bank_card' && !row.bankName.trim()) {
    return `第 ${index + 1} 行：银行卡出款须填写银行名称`
  }
  if (!row.accountNo.trim()) {
    return `第 ${index + 1} 行：收款账号不能为空`
  }
  if (!row.accountName.trim()) {
    return `第 ${index + 1} 行：收款人姓名不能为空`
  }
  const raw = row.amount.trim()
  if (!raw) {
    return `第 ${index + 1} 行：请输入代付金额`
  }
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
    return `第 ${index + 1} 行：金额最多保留 2 位小数`
  }
  const parsed = parsePositiveDecimal(raw, '代付金额')
  if (!parsed.ok) {
    return `第 ${index + 1} 行：${parsed.message}`
  }
  return null
}

function resetSubmitForm() {
  batchGoogleCode.value = ''
  submitRows.value = [createEmptySubmitRow()]
}

function openSubmit() {
  resetSubmitForm()
  submitVisible.value = true
}

function applySubmitResults(results: { index: number; success: boolean; errorMessage: string | null }[]) {
  submitRows.value.forEach((row) => {
    row.errorMessage = undefined
  })
  for (const r of results) {
    const row = submitRows.value[r.index]
    if (row && !r.success) {
      row.errorMessage = r.errorMessage || '提交失败'
    }
  }
}

async function handleSubmit() {
  if (submitRows.value.length === 0) {
    ElMessage.warning('请至少添加一行代付明细')
    return
  }

  submitRows.value.forEach((row) => {
    row.errorMessage = undefined
  })

  const items: MerchantWithdrawSubmitItem[] = []
  for (let i = 0; i < submitRows.value.length; i++) {
    const row = submitRows.value[i]
    const err = validateSubmitRow(row, i)
    if (err) {
      ElMessage.warning(err)
      return
    }
    const amountParsed = parsePositiveDecimal(row.amount.trim(), '代付金额')
    if (!amountParsed.ok) {
      ElMessage.warning(`第 ${i + 1} 行：${amountParsed.message}`)
      return
    }
    const item: MerchantWithdrawSubmitItem = {
      paymentType: row.paymentType,
      accountNo: row.accountNo.trim(),
      accountName: row.accountName.trim(),
      amount: Number(amountParsed.value),
    }
    if (row.paymentType === 'bank_card') {
      item.bankName = row.bankName.trim()
      const sub = row.subbranch.trim()
      if (sub) item.subbranch = sub
    }
    const merchantOrderNo = row.merchantOrderNo.trim()
    if (merchantOrderNo) item.merchantOrderNo = merchantOrderNo
    items.push(item)
  }

  const googleCode = batchGoogleCode.value.trim()
  if (!/^\d{6}$/.test(googleCode)) {
    ElMessage.warning('请输入 6 位谷歌验证码')
    return
  }
  const payload: Parameters<typeof merchantPortalApi.submitWithdraw>[0] = { items, googleCode }

  submitSaving.value = true
  try {
    const res = await merchantPortalApi.submitWithdraw(payload)
    applySubmitResults(res.results ?? [])
    const okCount = (res.results ?? []).filter((r) => r.success).length
    const failCount = (res.results ?? []).length - okCount
    if (failCount === 0) {
      ElMessage.success(`全部提交成功，共 ${okCount} 笔`)
      submitVisible.value = false
      loadData()
    } else if (okCount > 0) {
      batchGoogleCode.value = ''
      ElMessage.warning(`成功 ${okCount} 笔，失败 ${failCount} 笔。请换一个新的谷歌验证码后重试失败行`)
      loadData()
    } else {
      batchGoogleCode.value = ''
      ElMessage.error('全部提交失败。请换一个新的谷歌验证码后重试')
    }
  } catch (err) {
    const status = (err as { response?: { status?: number } })?.response?.status
    if (status === 400 || status === 403) batchGoogleCode.value = ''
  } finally {
    submitSaving.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.range-sep { padding: 0 6px; color: #334155; }
.submit-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.submit-table { margin-bottom: 8px; }
.submit-hint { margin: 0; font-size: 12px; color: #334155; line-height: 1.5; }
.submit-error { color: #f87171; font-size: 12px; }
:deep(.submit-row--failed) {
  --el-table-tr-bg-color: rgba(248, 113, 113, 0.08);
}
:deep(.submit-row--failed td) {
  background-color: rgba(248, 113, 113, 0.08) !important;
}
</style>
