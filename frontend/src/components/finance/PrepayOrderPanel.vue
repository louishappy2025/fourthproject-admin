<template>
  <div>
    <div v-if="canManage || canExport" class="panel-toolbar">
      <el-button v-if="canManage" type="primary" :icon="Plus" @click="openCreateBorrow">代商户创建借款</el-button>
      <el-button v-if="canManage" type="warning" :icon="Plus" @click="openCreateRepay">代商户还预付</el-button>
      <el-button v-if="canExport" :loading="exporting" @click="onExport">导出 Excel</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="平台单号">
        <el-input v-model="query.platformOrderNo" placeholder="模糊搜索" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="商户账号">
        <el-input v-model="query.merchantAccount" placeholder="模糊搜索" clearable style="width: 140px" />
      </el-form-item>
      <el-form-item label="商户类型">
        <el-select v-model="query.merchantType" placeholder="全部" clearable style="width: 110px">
          <el-option label="代收" value="pay" />
          <el-option label="代付" value="withdraw" />
        </el-select>
      </el-form-item>
      <el-form-item label="订单类型">
        <el-select v-model="query.orderType" placeholder="全部" clearable style="width: 110px" @change="onOrderTypeFilterChange">
          <el-option label="借款" value="borrow" />
          <el-option label="还预付" value="repay" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="query.orderType === 'repay'" label="还款方式">
        <el-select v-model="query.repayMethod" placeholder="全部" clearable style="width: 110px">
          <el-option label="还 U" value="usdt" />
          <el-option :label="`还${moneyUnit()}`" value="cny" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 140px">
          <el-option v-for="s in PREPAY_ORDER_STATUSES" :key="s" :label="prepayStatusLabel(s)" :value="s" />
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
          start-placeholder="开始"
          end-placeholder="结束"
          style="width: 360px"
          :value-format="dateTimeValueFormat"
        />
      </el-form-item>
    </SearchBar>

    <div v-if="stats" class="summary-row">
      <div class="summary-item">
        <div class="summary-label">订单数</div>
        <div class="summary-value">{{ stats.total }}</div>
      </div>
      <div class="summary-item">
        <div class="summary-label">借款 USDT</div>
        <div class="summary-value amount">{{ displayPrepayUsdt(stats.borrowUsdtAmount) }}</div>
      </div>
      <div class="summary-item">
        <div class="summary-label">借款人民币</div>
        <div class="summary-value amount-green">{{ displayPrepayCny(stats.borrowCnyAmount) }}</div>
      </div>
      <div class="summary-item">
        <div class="summary-label">还款 USDT</div>
        <div class="summary-value amount">{{ displayPrepayUsdt(stats.repayUsdtAmount) }}</div>
      </div>
      <div class="summary-item">
        <div class="summary-label">还款人民币</div>
        <div class="summary-value amount-green">{{ displayPrepayCny(stats.repayCnyAmount) }}</div>
      </div>
    </div>
    <p v-if="stats && !query.status" class="stats-hint">未筛状态时统计不含已取消订单。筛选「已完成」可只看已生效金额；筛选「已取消」可查看取消单合计</p>
    <p v-else-if="stats && query.status !== 'completed'" class="stats-hint">筛选「已完成」可只看已生效金额</p>

    <PageTable
      :data="list"
      :total="total"
      :loading="loading"
      :page="query.pageNumber"
      :size="query.pageSize"
      @page-change="onPageChange"
    >
      <el-table-column label="平台单号" prop="platformOrderNo" min-width="180" show-overflow-tooltip />
      <el-table-column label="商户" min-width="120">
        <template #default="{ row }">
          <el-tag :type="row.merchantType === 'pay' ? 'primary' : 'success'" size="small">
            {{ row.merchantType === 'pay' ? '代收' : '代付' }}
          </el-tag>
          {{ row.merchantAccount }}
        </template>
      </el-table-column>
      <el-table-column label="类型" width="80" align="center">
        <template #default="{ row }">{{ prepayOrderTypeLabel(row.orderType) }}</template>
      </el-table-column>
      <el-table-column label="还款方式" width="90" align="center">
        <template #default="{ row }">{{ prepayRepayMethodLabel(row.repayMethod) }}</template>
      </el-table-column>
      <el-table-column label="USDT" min-width="100" align="right">
        <template #default="{ row }">{{ displayPrepayUsdt(row.usdtAmount) }}</template>
      </el-table-column>
      <el-table-column label="实际汇率" min-width="90" align="right">
        <template #default="{ row }">{{ displayPrepayRate(row.effectiveRate) }}</template>
      </el-table-column>
      <el-table-column :label="moneyUnit()" min-width="100" align="right">
        <template #default="{ row }">
          <span v-if="row.cnyAmount != null" :class="row.orderType === 'repay' ? 'amount-warn' : 'amount-green'">
            {{ displayPrepayCny(row.cnyAmount) }}
          </span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="欠款前" min-width="90" align="right">
        <template #default="{ row }">{{ row.prepayUsdtBefore != null ? displayPrepayUsdt(row.prepayUsdtBefore) : '-' }}</template>
      </el-table-column>
      <el-table-column label="欠款后" min-width="90" align="right">
        <template #default="{ row }">{{ row.prepayUsdtAfter != null ? displayPrepayUsdt(row.prepayUsdtAfter) : '-' }}</template>
      </el-table-column>
      <el-table-column label="状态" min-width="120" align="center">
        <template #default="{ row }">
          <el-tag :type="statusTagType(row.status)" size="small">{{ prepayStatusLabel(row.status, row) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="创建方" width="80" align="center">
        <template #default="{ row }">{{ row.createdBy === 'tenant' ? '后台' : '商户' }}</template>
      </el-table-column>
      <el-table-column label="创建时间" prop="createdAt" min-width="160" />
      <el-table-column v-if="canManage" label="操作" min-width="240" fixed="right">
        <template #default="{ row }">
          <el-button v-if="canSetPrepayRate(row)" text type="primary" size="small" @click="openSetRate(row)">设汇率</el-button>
          <el-button v-if="canSubmitPrepayTransfer(row)" text type="primary" size="small" @click="openTransfer(row)">完成转账</el-button>
          <el-button v-if="canConfirmPrepay(row)" text type="success" size="small" @click="handleConfirm(row)">{{ prepayConfirmLabel(row) }}</el-button>
          <el-button v-if="canCancelPrepayOrder(row.status)" text type="danger" size="small" @click="handleCancel(row)">取消</el-button>
          <el-button v-if="canCancelCompletedPrepay(row.status)" text type="danger" size="small" @click="handleCancelCompleted(row)">取消冲正</el-button>
        </template>
      </el-table-column>
    </PageTable>

    <!-- 设汇率 -->
    <el-dialog v-model="rateVisible" title="设置汇率" width="420px" destroy-on-close>
      <p class="dialog-hint">单号：{{ currentOrder?.platformOrderNo }}</p>
      <el-form ref="rateFormRef" :model="rateForm" :rules="rateRules" label-width="100px">
        <el-form-item label="基础汇率" prop="usdtBaseRate">
          <div class="rate-row">
            <el-input v-model="rateForm.usdtBaseRate" placeholder="如 7.10" />
            <el-button text type="primary" :loading="okxLoading" @click="loadOkxRates">参考欧易</el-button>
          </div>
        </el-form-item>
        <el-form-item v-if="rateFormEffectiveRate" label="实际汇率">
          <span class="preview-amount">{{ rateFormEffectiveRate }}</span>
          <span v-if="rateFormUsdtMarkup > 0" class="markup-hint">（含商户上浮 {{ formatBackendCny(rateFormUsdtMarkup) }}）</span>
        </el-form-item>
        <template v-if="rateFormPreviewCny || rateFormShowUsdtRow">
          <el-form-item label="U 金额">
            <span :class="rateFormUsdtPending ? 'usdt-pending' : 'preview-amount'">{{ rateFormUsdtDisplay }}</span>
            <span v-if="rateFormCnyLocked && rateFormHasBaseRate" class="markup-hint">（按汇率反算）</span>
            <span v-else-if="rateFormCnyLocked" class="markup-hint">（填写基础汇率后反算）</span>
          </el-form-item>
          <el-form-item :label="rateFormCnyLabel">
            <span :class="currentOrder?.orderType === 'repay' ? 'amount-warn' : 'amount-green'">{{ withMoney(rateFormPreviewCny) }}</span>
            <span v-if="rateFormCnyLocked" class="markup-hint">（商户已填，不变）</span>
          </el-form-item>
        </template>
      </el-form>
      <div v-if="okxRates.length" class="okx-rates">
        <div v-for="(r, i) in okxRates" :key="i" class="okx-item" @click="pickRatePrice(r.price)">
          <span>{{ r.nickname }}</span>
          <span class="okx-price">{{ r.price }}</span>
        </div>
      </div>
      <template #footer>
        <el-button @click="rateVisible = false">取消</el-button>
        <el-button type="primary" :loading="rateSaving" @click="submitSetRate">确定</el-button>
      </template>
    </el-dialog>

    <!-- 完成转账 -->
    <el-dialog v-model="transferVisible" title="完成转账" width="460px" destroy-on-close>
      <p class="dialog-hint">单号：{{ currentOrder?.platformOrderNo }}</p>
      <p v-if="currentOrder?.usdtAmount != null" class="dialog-hint">
        应转 USDT：{{ displayPrepayUsdt(currentOrder.usdtAmount) }}
      </p>
      <el-form ref="transferFormRef" :model="transferForm" :rules="transferRules" label-width="100px">
        <el-form-item label="回单链接" prop="receiptUrl">
          <el-input v-model="transferForm.receiptUrl" placeholder="可选，转账截图 URL" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="transferVisible = false">取消</el-button>
        <el-button type="primary" :loading="transferSaving" @click="submitTransfer">确认已转账</el-button>
      </template>
    </el-dialog>

    <!-- 代建借款 -->
    <el-dialog v-model="createBorrowVisible" title="代商户创建借款" width="480px" destroy-on-close>
      <el-form ref="createBorrowFormRef" :model="createBorrowForm" :rules="createBorrowRules" label-width="100px">
        <el-form-item label="商户类型" prop="merchantType">
          <el-select v-model="createBorrowForm.merchantType" style="width: 100%" @change="onCreateBorrowMerchantTypeChange">
            <el-option label="代收商户" value="pay" />
            <el-option label="代付商户" value="withdraw" />
          </el-select>
        </el-form-item>
        <el-form-item label="商户" prop="merchantAccount">
          <MerchantAccountSelect
            v-model="createBorrowForm.merchantAccount"
            :merchant-type="createBorrowForm.merchantType"
            @change="onCreateBorrowMerchantChange"
          />
        </el-form-item>
        <el-form-item label="金额方式">
          <el-radio-group v-model="createBorrowMode">
            <el-radio value="usdt">按 USDT</el-radio>
            <el-radio value="cny">按期望{{ moneyUnit() }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="createBorrowMode === 'usdt'" label="USDT 数量" prop="usdtAmount">
          <el-input v-model="createBorrowForm.usdtAmount" placeholder="如 100" />
        </el-form-item>
        <el-form-item v-else :label="`期望${moneyUnit()}`" prop="cnyAmount">
          <el-input v-model="createBorrowForm.cnyAmount" placeholder="如 710">
            <template #prefix>{{ moneyAdornment() }}</template>
          </el-input>
        </el-form-item>
        <el-form-item label="基础汇率" prop="usdtBaseRate">
          <div class="rate-row">
            <el-input v-model="createBorrowForm.usdtBaseRate" placeholder="如 7.10" />
            <el-button text type="primary" :loading="okxLoading" @click="loadOkxRates">参考欧易</el-button>
          </div>
        </el-form-item>
        <el-form-item v-if="createBorrowPreviewCny" :label="`到账${moneyUnit()}`">
          <span class="amount-green">{{ withMoney(createBorrowPreviewCny) }}</span>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="createBorrowForm.note" type="textarea" :rows="2" placeholder="商户可见，请勿填写内部信息" />
        </el-form-item>
      </el-form>
      <div v-if="okxRates.length" class="okx-rates">
        <div v-for="(r, i) in okxRates" :key="i" class="okx-item" @click="pickCreateBorrowRate(r.price)">
          <span>{{ r.nickname }}</span>
          <span class="okx-price">{{ r.price }}</span>
        </div>
      </div>
      <template #footer>
        <el-button @click="createBorrowVisible = false">取消</el-button>
        <el-button type="primary" :loading="createBorrowSaving" @click="submitCreateBorrow">创建</el-button>
      </template>
    </el-dialog>

    <!-- 代建还预付 -->
    <el-dialog v-model="createRepayVisible" title="代商户还预付" width="480px" destroy-on-close>
      <el-form ref="createRepayFormRef" :model="createRepayForm" :rules="createRepayRules" label-width="100px">
        <el-form-item label="还款方式">
          <el-radio-group v-model="createRepayForm.repayMethod">
            <el-radio value="usdt">还 U（转账）</el-radio>
            <el-radio value="cny">还{{ moneyUnit() }}（扣余额）</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="商户类型" prop="merchantType">
          <el-select v-model="createRepayForm.merchantType" style="width: 100%" @change="onCreateRepayMerchantTypeChange">
            <el-option label="代收商户" value="pay" />
            <el-option label="代付商户" value="withdraw" />
          </el-select>
        </el-form-item>
        <el-form-item label="商户" prop="merchantAccount">
          <MerchantAccountSelect
            v-model="createRepayForm.merchantAccount"
            :merchant-type="createRepayForm.merchantType"
            show-finance-info
            @change="onCreateRepayMerchantChange"
          />
        </el-form-item>
        <el-alert
          v-if="createRepayMerchant"
          type="info"
          :closable="false"
          show-icon
          class="debt-alert"
        >
          当前欠款 {{ formatBackendUsdt(createRepayMerchant.prepayUsdt ?? 0) }} U，可用余额 {{ withMoney(formatBackendCny(createRepayMerchant.balance ?? 0)) }}
        </el-alert>
        <el-form-item v-if="createRepayForm.repayMethod === 'usdt'" label="USDT 数量" prop="usdtAmount">
          <el-input v-model="createRepayForm.usdtAmount" placeholder="如 50" />
        </el-form-item>
        <template v-else>
          <el-form-item :label="`扣款${moneyUnit()}`" prop="cnyAmount">
            <el-input v-model="createRepayForm.cnyAmount" placeholder="如 355">
              <template #prefix>{{ moneyAdornment() }}</template>
            </el-input>
          </el-form-item>
          <el-form-item label="基础汇率" prop="usdtBaseRate">
            <div class="rate-row">
              <el-input v-model="createRepayForm.usdtBaseRate" placeholder="如 7.10" />
              <el-button text type="primary" :loading="okxLoading" @click="loadOkxRates">参考欧易</el-button>
            </div>
          </el-form-item>
        </template>
        <el-form-item label="备注">
          <el-input v-model="createRepayForm.note" type="textarea" :rows="2" placeholder="商户可见，请勿填写内部信息" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createRepayVisible = false">取消</el-button>
        <el-button type="primary" :loading="createRepaySaving" @click="submitCreateRepay">创建</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import MerchantAccountSelect from '@/components/finance/MerchantAccountSelect.vue'
import { prepayApi } from '@/api/prepay'
import { usdtRechargeApi } from '@/api/usdtRecharge'
import { useAuthStore } from '@/stores/auth'
import { dateTimeValueFormat, dateTimeDisplayFormat, dateRangeShortcuts, defaultDateRangeTime, normalizeRangeStart, normalizeRangeEnd } from '@/utils/date'
import {
  parsePositiveDecimal,
  validateOptionalHttpUrl,
  PREPAY_ORDER_STATUSES,
  prepayOrderTypeLabel,
  prepayRepayMethodLabel,
  prepayStatusLabel,
  canCancelPrepayOrder,
  canCancelCompletedPrepay,
  canSetPrepayRate,
  canSubmitPrepayTransfer,
  canConfirmPrepay,
  prepayConfirmLabel,
  prepayOrderCnyLockedAtSetRate,
  displayPrepayUsdt,
  displayPrepayCny,
  displayPrepayRate,
} from '@/utils/financeValidation'
import { formatBackendCny, formatBackendUsdt } from '@/utils/amountFormat'
import { moneyAdornment, moneyUnit, withMoney } from '@/utils/settlement'
import { calcEffectiveRate, calcCnyFromUsdtWithMarkup, calcUsdtFromCny, displayCalcAmount } from '@/utils/usdtAmountCalc'
import type { PrepayOrder, PrepayOrderQuery, PrepayOrderStats, OkxRateItem, MerchantSelectInfo } from '@/types'

const authStore = useAuthStore()
const canManage = computed(() => !authStore.isSuperAdmin && authStore.hasPermission('finance.prepay.manage'))
const canExport = computed(() => authStore.hasPermission('finance.prepay.export'))
const exporting = ref(false)

function statusTagType(s: string) {
  if (s === 'completed') return 'success'
  if (s === 'cancelled') return 'info'
  if (s === 'pending_confirm') return 'warning'
  if (s === 'pending_transfer') return 'warning'
  return ''
}

function positiveDecimalRule(label: string) {
  return (_rule: unknown, value: string, callback: (err?: Error) => void) => {
    const r = parsePositiveDecimal(value ?? '', label)
    if (!r.ok) callback(new Error(r.message))
    else callback()
  }
}

const loading = ref(false)
const list = ref<PrepayOrder[]>([])
const total = ref(0)
const stats = ref<PrepayOrderStats | null>(null)
const dateRange = ref<[string, string] | null>(null)
const query = reactive<PrepayOrderQuery>({ pageNumber: 1, pageSize: 20 })

function buildParams(): PrepayOrderQuery {
  const p: PrepayOrderQuery = { ...query }
  if (!p.platformOrderNo) delete p.platformOrderNo
  if (!p.merchantAccount) delete p.merchantAccount
  if (!p.merchantType) delete p.merchantType
  if (!p.orderType) delete p.orderType
  if (!p.repayMethod) delete p.repayMethod
  if (!p.status) delete p.status
  if (dateRange.value?.[0] && dateRange.value?.[1]) {
    p.startAt = normalizeRangeStart(dateRange.value[0])
    p.endAt = normalizeRangeEnd(dateRange.value[1])
  }
  return p
}

function onOrderTypeFilterChange() {
  if (query.orderType !== 'repay') query.repayMethod = ''
}

function statsParams(params: PrepayOrderQuery): Omit<PrepayOrderQuery, 'pageNumber' | 'pageSize'> {
  const next = { ...params }
  delete next.pageNumber
  delete next.pageSize
  return next
}

async function loadStats(params: PrepayOrderQuery) {
  try {
    stats.value = await prepayApi.getStats(statsParams(params))
  } catch {
    stats.value = null
  }
}

async function loadData() {
  loading.value = true
  try {
    const params = buildParams()
    const [res] = await Promise.all([prepayApi.getList(params), loadStats(params)])
    list.value = res.records ?? []
    total.value = res.totalRow ?? 0
  } finally {
    loading.value = false
  }
}

async function onExport() {
  exporting.value = true
  try {
    await prepayApi.exportOrders(buildParams())
  } finally {
    exporting.value = false
  }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() {
  Object.assign(query, {
    pageNumber: 1,
    pageSize: 20,
    platformOrderNo: '',
    merchantAccount: '',
    merchantType: '',
    orderType: '',
    repayMethod: '',
    status: '',
  })
  dateRange.value = null
  loadData()
}
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

const currentOrder = ref<PrepayOrder | null>(null)

// 设汇率
const rateVisible = ref(false)
const rateSaving = ref(false)
const rateFormRef = ref<FormInstance>()
const rateForm = reactive({ usdtBaseRate: '' })
const rateRules: FormRules = {
  usdtBaseRate: [{ required: true, validator: positiveDecimalRule('基础汇率'), trigger: 'blur' }],
}

const rateFormUsdtMarkup = computed(() => currentOrder.value?.usdtMarkup ?? 0)
const rateFormEffectiveRate = computed(() => calcEffectiveRate(rateForm.usdtBaseRate, rateFormUsdtMarkup.value))
const rateFormCnyLocked = computed(() => currentOrder.value ? prepayOrderCnyLockedAtSetRate(currentOrder.value) : false)
const rateFormHasBaseRate = computed(() => parsePositiveDecimal(rateForm.usdtBaseRate, '基础汇率').ok)
const rateFormUsdtPending = computed(() => rateFormCnyLocked.value && !rateFormHasBaseRate.value)
const rateFormShowUsdtRow = computed(() => {
  if (!currentOrder.value) return false
  if (rateFormCnyLocked.value) return true
  return currentOrder.value.usdtAmount != null
})
const rateFormCnyLabel = computed(() => {
  if (currentOrder.value?.orderType === 'repay') return `扣款${moneyUnit()}`
  return `到账${moneyUnit()}`
})
const rateFormPreviewCny = computed(() => {
  if (!currentOrder.value) return ''
  if (rateFormCnyLocked.value && currentOrder.value.cnyAmount != null) {
    return displayPrepayCny(currentOrder.value.cnyAmount)
  }
  if (!currentOrder.value.usdtAmount) return ''
  return displayCalcAmount(calcCnyFromUsdtWithMarkup(String(currentOrder.value.usdtAmount), rateForm.usdtBaseRate, rateFormUsdtMarkup.value))
})
const rateFormUsdtDisplay = computed(() => {
  if (!currentOrder.value) return ''
  if (rateFormCnyLocked.value && currentOrder.value.cnyAmount != null) {
    if (!rateFormHasBaseRate.value) return '?'
    return displayCalcAmount(calcUsdtFromCny(String(currentOrder.value.cnyAmount), rateFormEffectiveRate.value))
  }
  const n = currentOrder.value.usdtAmount
  if (n == null) return rateFormCnyLocked.value ? '?' : '-'
  return displayPrepayUsdt(n)
})

function openSetRate(row: PrepayOrder) {
  if (!canSetPrepayRate(row)) return
  currentOrder.value = row
  rateForm.usdtBaseRate = ''
  okxRates.value = []
  rateVisible.value = true
}

async function submitSetRate() {
  if (!currentOrder.value) return
  const valid = await rateFormRef.value?.validate().catch(() => false)
  if (!valid) return
  const rate = parsePositiveDecimal(rateForm.usdtBaseRate, '基础汇率')
  if (!rate.ok) return
  rateSaving.value = true
  try {
    await prepayApi.setRate(currentOrder.value.platformOrderNo, { usdtBaseRate: rate.value })
    ElMessage.success('汇率已设置')
    rateVisible.value = false
    loadData()
  } finally {
    rateSaving.value = false
  }
}

// 完成转账
const transferVisible = ref(false)
const transferSaving = ref(false)
const transferFormRef = ref<FormInstance>()
const transferForm = reactive({ receiptUrl: '' })
const transferRules: FormRules = {
  receiptUrl: [{
    validator: (_r, v: string, cb) => {
      const err = validateOptionalHttpUrl(v ?? '')
      cb(err ? new Error(err) : undefined)
    },
    trigger: 'blur',
  }],
}

function openTransfer(row: PrepayOrder) {
  if (!canSubmitPrepayTransfer(row)) return
  currentOrder.value = row
  transferForm.receiptUrl = ''
  transferVisible.value = true
}

async function submitTransfer() {
  if (!currentOrder.value || !canSubmitPrepayTransfer(currentOrder.value)) return
  const valid = await transferFormRef.value?.validate().catch(() => false)
  if (!valid) return
  transferSaving.value = true
  try {
    const payload = transferForm.receiptUrl.trim() ? { receiptUrl: transferForm.receiptUrl.trim() } : undefined
    await prepayApi.submitTransfer(currentOrder.value.platformOrderNo, payload)
    ElMessage.success('已确认转账')
    transferVisible.value = false
    loadData()
  } finally {
    transferSaving.value = false
  }
}

async function handleConfirm(row: PrepayOrder) {
  if (!canConfirmPrepay(row)) return
  const isRepay = row.orderType === 'repay'
  const title = prepayConfirmLabel(row)
  const msg = isRepay
    ? (row.repayMethod === 'cny'
      ? `确认商户 ${row.merchantAccount} 还预付，扣款 ${displayPrepayCny(row.cnyAmount)}？`
      : `确认商户 ${row.merchantAccount} 还预付 USDT ${displayPrepayUsdt(row.usdtAmount)}？`)
    : `确认向商户 ${row.merchantAccount} 放款 ${displayPrepayCny(row.cnyAmount)}？`
  await ElMessageBox.confirm(msg, title, { type: 'warning' })
  await prepayApi.confirm(row.platformOrderNo)
  ElMessage.success(isRepay ? '已确认还款' : '已确认放款')
  loadData()
}

async function handleCancel(row: PrepayOrder) {
  if (!canCancelPrepayOrder(row.status)) return
  const { value } = await ElMessageBox.prompt('取消原因（可选）', '取消申请', {
    inputPlaceholder: '商户可见，请勿填写内部信息',
    confirmButtonText: '取消申请',
    cancelButtonText: '返回',
  }).catch(() => ({ value: null }))
  if (value === null) return
  await prepayApi.cancel(row.platformOrderNo, value ? { note: String(value) } : undefined)
  ElMessage.success('已取消')
  loadData()
}

function cancelCompletedHint(row: PrepayOrder) {
  if (row.orderType !== 'repay') {
    return '将扣回已放款余额，并减少对应欠款。余额不足或欠款已部分还清时无法冲正。'
  }
  if (row.repayMethod === 'cny') return '将退回已扣余额，并恢复对应欠款。'
  return '将恢复对应欠款，商户余额不变。'
}

async function handleCancelCompleted(row: PrepayOrder) {
  if (!canCancelCompletedPrepay(row.status)) return
  const { value } = await ElMessageBox.prompt(cancelCompletedHint(row), '取消已完成订单', {
    inputPlaceholder: '商户可见，请勿填写内部信息',
    confirmButtonText: '确认冲正',
    cancelButtonText: '返回',
  }).catch(() => ({ value: null }))
  if (value === null) return
  await prepayApi.cancelCompleted(row.platformOrderNo, value ? { note: String(value) } : undefined)
  ElMessage.success('已冲正')
  loadData()
}

const okxLoading = ref(false)
const okxRates = ref<OkxRateItem[]>([])

async function loadOkxRates() {
  okxLoading.value = true
  try {
    okxRates.value = await usdtRechargeApi.getOkxRates(5)
    if (!okxRates.value.length) ElMessage.info('暂无欧易报价数据')
  } finally {
    okxLoading.value = false
  }
}

function pickRatePrice(price: string) { rateForm.usdtBaseRate = price }

// 代建借款
const createBorrowVisible = ref(false)
const createBorrowSaving = ref(false)
const createBorrowMode = ref<'usdt' | 'cny'>('usdt')
const createBorrowFormRef = ref<FormInstance>()
const createBorrowMerchantMarkup = ref(0)
const createBorrowForm = reactive({
  merchantAccount: '',
  merchantType: 'pay' as 'pay' | 'withdraw',
  usdtAmount: '',
  cnyAmount: '',
  usdtBaseRate: '',
  note: '',
})

watch(createBorrowMode, (mode) => {
  if (mode === 'usdt') createBorrowForm.cnyAmount = ''
  else createBorrowForm.usdtAmount = ''
  createBorrowFormRef.value?.clearValidate(['usdtAmount', 'cnyAmount'])
})

const createBorrowPreviewCny = computed(() => {
  if (createBorrowMode.value !== 'usdt' || !createBorrowForm.usdtAmount.trim()) return ''
  return displayCalcAmount(calcCnyFromUsdtWithMarkup(createBorrowForm.usdtAmount, createBorrowForm.usdtBaseRate, createBorrowMerchantMarkup.value))
})

const createBorrowRules = computed<FormRules>(() => ({
  merchantAccount: [{ required: true, message: '请选择商户', trigger: 'change' }],
  merchantType: [{ required: true, message: '请选择商户类型', trigger: 'change' }],
  usdtBaseRate: [{ required: true, validator: positiveDecimalRule('基础汇率'), trigger: 'blur' }],
  usdtAmount: createBorrowMode.value === 'usdt' ? [{
    validator: (_r, v: string, cb) => {
      if (createBorrowForm.cnyAmount.trim()) { cb(new Error(`USDT 与${moneyUnit()}金额只能填写一项`)); return }
      const r = parsePositiveDecimal(v ?? '', 'USDT 数量')
      cb(r.ok ? undefined : new Error(r.message))
    },
    trigger: 'blur',
  }] : [],
  cnyAmount: createBorrowMode.value === 'cny' ? [{
    validator: (_r, v: string, cb) => {
      if (createBorrowForm.usdtAmount.trim()) { cb(new Error(`USDT 与${moneyUnit()}金额只能填写一项`)); return }
      const r = parsePositiveDecimal(v ?? '', `期望${moneyUnit()}金额`)
      cb(r.ok ? undefined : new Error(r.message))
    },
    trigger: 'blur',
  }] : [],
}))

function onCreateBorrowMerchantChange(m: MerchantSelectInfo | null) {
  createBorrowMerchantMarkup.value = Number(m?.usdtMarkup ?? 0)
}
function onCreateBorrowMerchantTypeChange() {
  createBorrowForm.merchantAccount = ''
  createBorrowMerchantMarkup.value = 0
}

function openCreateBorrow() {
  createBorrowMode.value = 'usdt'
  createBorrowMerchantMarkup.value = 0
  Object.assign(createBorrowForm, {
    merchantAccount: '',
    merchantType: 'pay',
    usdtAmount: '',
    cnyAmount: '',
    usdtBaseRate: '',
    note: '',
  })
  okxRates.value = []
  createBorrowVisible.value = true
}

function pickCreateBorrowRate(price: string) { createBorrowForm.usdtBaseRate = price }

async function submitCreateBorrow() {
  const valid = await createBorrowFormRef.value?.validate().catch(() => false)
  if (!valid) return
  const rate = parsePositiveDecimal(createBorrowForm.usdtBaseRate, '基础汇率')
  if (!rate.ok) return
  const amountField = createBorrowMode.value === 'usdt' ? 'usdtAmount' : 'cnyAmount'
  const amountLabel = createBorrowMode.value === 'usdt' ? 'USDT 数量' : `期望${moneyUnit()}金额`
  const parsed = parsePositiveDecimal(createBorrowForm[amountField], amountLabel)
  if (!parsed.ok) {
    ElMessage.warning(parsed.message)
    return
  }
  createBorrowSaving.value = true
  try {
    await prepayApi.create({
      merchantAccount: createBorrowForm.merchantAccount.trim(),
      merchantType: createBorrowForm.merchantType,
      usdtBaseRate: rate.value,
      note: createBorrowForm.note.trim() || undefined,
      ...(createBorrowMode.value === 'usdt'
        ? { usdtAmount: parsed.value }
        : { cnyAmount: parsed.value }),
    })
    ElMessage.success('借款已创建，等待确认放款')
    createBorrowVisible.value = false
    loadData()
  } finally {
    createBorrowSaving.value = false
  }
}

// 代建还预付
const createRepayVisible = ref(false)
const createRepaySaving = ref(false)
const createRepayFormRef = ref<FormInstance>()
const createRepayMerchant = ref<MerchantSelectInfo | null>(null)
const createRepayForm = reactive({
  merchantAccount: '',
  merchantType: 'pay' as 'pay' | 'withdraw',
  repayMethod: 'usdt' as 'usdt' | 'cny',
  usdtAmount: '',
  cnyAmount: '',
  usdtBaseRate: '',
  note: '',
})

watch(() => createRepayForm.repayMethod, () => {
  createRepayForm.usdtAmount = ''
  createRepayForm.cnyAmount = ''
  createRepayForm.usdtBaseRate = ''
  createRepayFormRef.value?.clearValidate(['usdtAmount', 'cnyAmount', 'usdtBaseRate'])
})

const createRepayRules = computed<FormRules>(() => ({
  merchantAccount: [{ required: true, message: '请选择商户', trigger: 'change' }],
  merchantType: [{ required: true, message: '请选择商户类型', trigger: 'change' }],
  usdtAmount: createRepayForm.repayMethod === 'usdt' ? [{
    required: true,
    validator: positiveDecimalRule('USDT 数量'),
    trigger: 'blur',
  }] : [],
  cnyAmount: createRepayForm.repayMethod === 'cny' ? [{
    required: true,
    validator: positiveDecimalRule(`扣款${moneyUnit()}`),
    trigger: 'blur',
  }] : [],
  usdtBaseRate: createRepayForm.repayMethod === 'cny' ? [{
    required: true,
    validator: positiveDecimalRule('基础汇率'),
    trigger: 'blur',
  }] : [],
}))

function onCreateRepayMerchantChange(m: MerchantSelectInfo | null) {
  createRepayMerchant.value = m
}
function onCreateRepayMerchantTypeChange() {
  createRepayForm.merchantAccount = ''
  createRepayMerchant.value = null
}

function validateCreateRepay(): boolean {
  const m = createRepayMerchant.value
  if (!m) {
    ElMessage.warning('请选择商户')
    return false
  }
  const debt = Number(m.prepayUsdt ?? 0)
  if (debt <= 0) {
    ElMessage.warning('该商户无 USDT 欠款')
    return false
  }
  if (createRepayForm.repayMethod === 'usdt') {
    const usdt = parsePositiveDecimal(createRepayForm.usdtAmount, 'USDT 数量')
    if (!usdt.ok) return false
    if (Number(usdt.value) > debt + 1e-6) {
      ElMessage.warning(`还款 USDT 不能超过欠款 ${formatBackendUsdt(debt)}`)
      return false
    }
  } else {
    const cny = parsePositiveDecimal(createRepayForm.cnyAmount, `扣款${moneyUnit()}`)
    if (!cny.ok) return false
    const balance = Number(m.balance ?? 0)
    if (Number(cny.value) > balance + 1e-6) {
      ElMessage.warning(`扣款${moneyUnit()}不能超过可用余额 ${withMoney(formatBackendCny(balance))}`)
      return false
    }
  }
  return true
}

function openCreateRepay() {
  createRepayMerchant.value = null
  Object.assign(createRepayForm, {
    merchantAccount: '',
    merchantType: 'pay',
    repayMethod: 'usdt',
    usdtAmount: '',
    cnyAmount: '',
    usdtBaseRate: '',
    note: '',
  })
  createRepayVisible.value = true
}

async function submitCreateRepay() {
  const valid = await createRepayFormRef.value?.validate().catch(() => false)
  if (!valid) return
  if (!validateCreateRepay()) return

  let amountPayload: { usdtAmount: string } | { cnyAmount: string; usdtBaseRate: string }
  if (createRepayForm.repayMethod === 'usdt') {
    const usdt = parsePositiveDecimal(createRepayForm.usdtAmount, 'USDT 数量')
    if (!usdt.ok) return
    amountPayload = { usdtAmount: usdt.value }
  } else {
    const cny = parsePositiveDecimal(createRepayForm.cnyAmount, `扣款${moneyUnit()}`)
    const rate = parsePositiveDecimal(createRepayForm.usdtBaseRate, '基础汇率')
    if (!cny.ok || !rate.ok) return
    amountPayload = { cnyAmount: cny.value, usdtBaseRate: rate.value }
  }

  createRepaySaving.value = true
  try {
    const payload = {
      merchantAccount: createRepayForm.merchantAccount.trim(),
      merchantType: createRepayForm.merchantType,
      repayMethod: createRepayForm.repayMethod,
      note: createRepayForm.note.trim() || undefined,
      ...amountPayload,
    }
    const order = await prepayApi.createRepay(payload)
    const msg = createRepayForm.repayMethod === 'usdt'
      ? '还预付订单已创建，等待转账'
      : '还预付订单已创建，等待确认还款'
    if (order.status === 'pending_confirm' && createRepayForm.repayMethod === 'cny') {
      ElMessage.success(msg)
    } else if (order.status === 'pending_transfer' && createRepayForm.repayMethod === 'usdt') {
      ElMessage.success(msg)
    } else {
      ElMessage.success(msg)
    }
    createRepayVisible.value = false
    loadData()
  } finally {
    createRepaySaving.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.panel-toolbar { display: flex; justify-content: flex-end; gap: 8px; margin-bottom: 12px; }
.summary-row { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 8px; }
.summary-item { min-width: 140px; padding: 10px 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; }
.summary-label { font-size: 12px; color: #334155; margin-bottom: 4px; }
.summary-value { font-size: 16px; font-weight: 600; color: #1e293b; }
.amount { color: #1e293b; font-weight: 600; }
.stats-hint { margin: 0 0 12px; font-size: 12px; color: #334155; }
.amount-green { color: #059669; font-weight: 600; }
.amount-warn { color: #d97706; font-weight: 600; }
.preview-amount { font-weight: 600; color: #1e293b; }
.usdt-pending { font-weight: 600; color: #334155; font-size: 18px; }
.markup-hint { margin-left: 6px; font-size: 12px; color: #334155; }
.rate-row { display: flex; gap: 8px; width: 100%; }
.rate-row .el-input { flex: 1; }
.okx-rates { margin-top: 8px; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; }
.okx-item { display: flex; gap: 12px; padding: 8px 12px; cursor: pointer; font-size: 13px; border-top: 1px solid #f1f5f9; }
.okx-item:hover { background: #f0f9ff; }
.okx-price { color: #059669; font-weight: 600; }
.dialog-hint { font-size: 13px; color: #334155; margin: 0 0 16px; }
.debt-alert { margin-bottom: 12px; }
</style>
