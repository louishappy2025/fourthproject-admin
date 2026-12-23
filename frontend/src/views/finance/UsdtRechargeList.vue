<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>U 充值</h2>
      <el-button v-if="canManage" type="primary" :icon="Plus" @click="openCreate">创建订单</el-button>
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
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 140px">
          <el-option v-for="(label, code) in STATUS_MAP" :key="code" :label="label" :value="code" />
        </el-select>
      </el-form-item>
      <el-form-item label="创建方">
        <el-select v-model="query.createdBy" placeholder="全部" clearable style="width: 110px">
          <el-option label="商户" value="merchant" />
          <el-option label="后台" value="tenant" />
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
      <template #actions>
        <el-button v-if="canExport" :loading="exporting" @click="onExport">导出 Excel</el-button>
      </template>
    </SearchBar>

    <div v-if="stats" class="summary-row">
      <div class="summary-item">
        <div class="summary-label">订单数</div>
        <div class="summary-value">{{ stats.total }}</div>
      </div>
      <div class="summary-item">
        <div class="summary-label">USDT 总额</div>
        <div class="summary-value amount">{{ displayUsdtRechargeUsdt(stats.totalUsdtAmount) }}</div>
      </div>
      <div class="summary-item">
        <div class="summary-label">上分人民币</div>
        <div class="summary-value amount-green">{{ displayUsdtRechargeCny(stats.totalCnyAmount) }}</div>
      </div>
    </div>
    <p v-if="stats && !query.status" class="stats-hint">未筛状态时统计不含已取消订单。筛选「已完成」可只统计实际已上分金额；筛选「已取消」可查看取消单合计</p>
    <p v-else-if="stats && query.status !== 'completed'" class="stats-hint">筛选「已完成」可只统计实际已上分金额</p>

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
        <el-table-column label="商户" min-width="120">
          <template #default="{ row }">
            <el-tag :type="row.merchantType === 'pay' ? 'primary' : 'success'" size="small">
              {{ row.merchantType === 'pay' ? '代收' : '代付' }}
            </el-tag>
            {{ row.merchantAccount }}
          </template>
        </el-table-column>
        <el-table-column label="USDT" min-width="100" align="right">
          <template #default="{ row }">{{ displayUsdtRechargeUsdt(row.usdtAmount) }}</template>
        </el-table-column>
        <el-table-column label="实际汇率" min-width="90" align="right">
          <template #default="{ row }">{{ displayUsdtRechargeRate(row.effectiveRate) }}</template>
        </el-table-column>
        <el-table-column :label="`上分${moneyUnit()}`" min-width="100" align="right">
          <template #default="{ row }">
            <span v-if="row.cnyAmount != null" class="amount-green">{{ displayUsdtRechargeCny(row.cnyAmount) }}</span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="代理利润" min-width="90" align="right">
          <template #default="{ row }">
            <span v-if="row.agentProfit != null">{{ withMoney(formatBackendCny(row.agentProfit)) }}</span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="120" align="center">
          <template #default="{ row }">
            <el-tag :type="statusTagType(row.status)" size="small">{{ statusLabel(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建方" prop="createdBy" width="80" align="center">
          <template #default="{ row }">{{ row.createdBy === 'tenant' ? '后台' : '商户' }}</template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="确认时间" prop="confirmedAt" min-width="160">
          <template #default="{ row }">{{ row.confirmedAt || '-' }}</template>
        </el-table-column>
        <el-table-column v-if="canManage" label="操作" min-width="260" fixed="right">
          <template #default="{ row }">
            <el-button v-if="canSetUsdtRate(row)" text type="primary" size="small" @click="openSetRate(row)">设汇率</el-button>
            <el-button v-if="canSubmitTransferUsdt(row)" text type="primary" size="small" @click="openTransfer(row)">完成转账</el-button>
            <el-button v-if="row.status === 'pending_confirm'" text type="success" size="small" @click="handleConfirm(row)">确认上分</el-button>
            <el-button v-if="canCancelUsdtOrder(row.status, row.purpose)" text type="danger" size="small" @click="handleCancel(row)">取消</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <!-- 创建订单 -->
    <el-dialog v-model="createVisible" title="创建 U 充值订单" width="480px" destroy-on-close>
      <el-form ref="createFormRef" :model="createForm" :rules="createRules" label-width="100px">
        <el-form-item label="商户类型" prop="merchantType">
          <el-select v-model="createForm.merchantType" style="width: 100%" @change="onCreateMerchantTypeChange">
            <el-option label="代收商户" value="pay" />
            <el-option label="代付商户" value="withdraw" />
          </el-select>
        </el-form-item>
        <el-form-item label="商户" prop="merchantAccount">
          <MerchantAccountSelect
            v-model="createForm.merchantAccount"
            :merchant-type="createForm.merchantType"
            @change="onCreateMerchantChange"
          />
        </el-form-item>
        <el-form-item label="USDT 数量" prop="usdtAmount">
          <el-input v-model="createForm.usdtAmount" placeholder="如 100" @input="onCreateUsdtInput" />
        </el-form-item>
        <el-form-item label="基础汇率" prop="usdtBaseRate">
          <div class="rate-row">
            <el-input v-model="createForm.usdtBaseRate" placeholder="如 7.10" @input="onCreateRateInput" />
            <el-button text type="primary" :loading="okxLoading" @click="loadOkxRates">参考欧易</el-button>
          </div>
        </el-form-item>
        <el-form-item v-if="createFormEffectiveRate" label="实际汇率">
          <span class="preview-amount">{{ createFormEffectiveRate }}</span>
          <span v-if="createFormMerchantMarkup > 0" class="markup-hint">（含商户上浮 {{ formatBackendCny(createFormMerchantMarkup) }}）</span>
        </el-form-item>
        <el-form-item :label="`上分${moneyUnit()}`" prop="cnyAmount">
          <el-input v-model="createForm.cnyAmount" placeholder="如 710" @input="onCreateCnyInput">
            <template #prefix>{{ moneyAdornment() }}</template>
          </el-input>
        </el-form-item>
        <p class="calc-hint">填写 USDT、基础汇率、{{ moneyUnit() }} 任意两项，第三项按实际汇率（基础汇率 + 商户上浮）自动换算</p>
        <el-form-item label="备注">
          <el-input v-model="createForm.note" type="textarea" :rows="2" placeholder="商户可见，请勿填写内部信息" />
        </el-form-item>
      </el-form>
      <div v-if="okxRates.length" class="okx-rates">
        <div class="okx-title">欧易 P2P 买入报价（点击选用）</div>
        <div v-for="(r, i) in okxRates" :key="i" class="okx-item" @click="pickOkxRate(r.price)">
          <span>{{ r.nickname }}</span>
          <span class="okx-price">{{ r.price }}</span>
          <span class="okx-limit">{{ r.minLimit }} - {{ r.maxLimit }}</span>
        </div>
      </div>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="createSaving" @click="submitCreate">创建</el-button>
      </template>
    </el-dialog>

    <!-- 设置汇率 -->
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
          <el-form-item label="上分金额">
            <span class="amount-green">{{ withMoney(rateFormPreviewCny) }}</span>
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

    <!-- 完成转账（租户代商户确认） -->
    <el-dialog v-model="transferVisible" title="完成转账" width="460px" destroy-on-close>
      <p class="dialog-hint">单号：{{ currentOrder?.platformOrderNo }}</p>
      <p v-if="currentOrder?.usdtWalletAddress" class="wallet-hint">
        收款地址：<span class="mono-text">{{ currentOrder.usdtWalletAddress }}</span>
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
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'UsdtRecharge' })
import { ref, reactive, onMounted, computed } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import MerchantAccountSelect from '@/components/finance/MerchantAccountSelect.vue'
import { usdtRechargeApi } from '@/api/usdtRecharge'
import { useAuthStore } from '@/stores/auth'
import { dateTimeValueFormat, dateTimeDisplayFormat, dateRangeShortcuts, defaultDateRangeTime, normalizeRangeStart, normalizeRangeEnd } from '@/utils/date'
import {
  parsePositiveDecimal,
  validateOptionalHttpUrl,
  warnUnexpectedUsdtStatus,
  isUsdtRechargeStatus,
  canCancelUsdtOrder,
  canSubmitTransferUsdt,
  canSetUsdtRate,
  usdtOrderCnyLockedAtSetRate,
  expectedStatusAfterSetRate,
  expectedStatusAfterCreate,
  displayUsdtRechargeUsdt,
  displayUsdtRechargeRate,
  displayUsdtRechargeCny,
} from '@/utils/financeValidation'
import {
  calcCnyFromUsdt,
  calcUsdtFromCny,
  recalcOnRateChange,
  calcEffectiveRate,
  calcCnyFromUsdtWithMarkup,
  displayCalcAmount,
  type AmountCalcDriver,
} from '@/utils/usdtAmountCalc'
import { formatBackendCny, formatBackendUsdt } from '@/utils/amountFormat'
import { moneyAdornment, moneyUnit, withMoney } from '@/utils/settlement'
import type { UsdtRechargeOrder, UsdtRechargeQuery, UsdtRechargeStats, OkxRateItem, MerchantSelectInfo } from '@/types'

const authStore = useAuthStore()
const canManage = computed(() => !authStore.isSuperAdmin && authStore.hasPermission('finance.usdt_recharge.manage'))
const canExport = computed(() => authStore.hasPermission('finance.usdt_recharge.export'))
const exporting = ref(false)

const STATUS_MAP: Record<string, string> = {
  pending_rate: '待设置汇率',
  pending_transfer: '待商户转账',
  pending_confirm: '待确认上分',
  completed: '已完成',
  cancelled: '已取消',
}

function statusLabel(s: string) {
  return STATUS_MAP[s] ?? s
}
function statusTagType(s: string) {
  if (s === 'completed') return 'success'
  if (s === 'cancelled') return 'info'
  if (s === 'pending_confirm') return 'warning'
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
const list = ref<UsdtRechargeOrder[]>([])
const total = ref(0)
const stats = ref<UsdtRechargeStats | null>(null)
const dateRange = ref<[string, string] | null>(null)
const query = reactive<UsdtRechargeQuery>({ pageNumber: 1, pageSize: 20 })

function buildParams(): UsdtRechargeQuery {
  const p: UsdtRechargeQuery = { ...query }
  if (!p.platformOrderNo) delete p.platformOrderNo
  if (!p.merchantAccount) delete p.merchantAccount
  if (!p.merchantType) delete p.merchantType
  if (!p.status) delete p.status
  else if (!isUsdtRechargeStatus(p.status)) delete p.status
  if (!p.createdBy) delete p.createdBy
  if (dateRange.value?.[0] && dateRange.value?.[1]) {
    p.startAt = normalizeRangeStart(dateRange.value[0])
    p.endAt = normalizeRangeEnd(dateRange.value[1])
  }
  return p
}

function statsParams(): Omit<UsdtRechargeQuery, 'pageNumber' | 'pageSize'> {
  const p = buildParams()
  delete p.pageNumber
  delete p.pageSize
  return p
}

async function loadStats() {
  try {
    stats.value = await usdtRechargeApi.getStats(statsParams())
  } catch {
    stats.value = null
  }
}

function validateListDateRange(): boolean {
  if (!dateRange.value) return true
  if (!dateRange.value[0] || !dateRange.value[1]) {
    ElMessage.warning('请同时选择开始与结束时间')
    return false
  }
  const startAt = normalizeRangeStart(dateRange.value[0])!
  const endAt = normalizeRangeEnd(dateRange.value[1])!
  if (startAt > endAt) {
    ElMessage.warning('开始时间不能晚于结束时间')
    return false
  }
  return true
}

async function loadData() {
  loading.value = true
  try {
    const [res] = await Promise.all([usdtRechargeApi.getList(buildParams()), loadStats()])
    list.value = res.records ?? []
    total.value = res.totalRow ?? 0
  } finally {
    loading.value = false
  }
}

async function onExport() {
  if (!validateListDateRange()) return
  exporting.value = true
  try {
    await usdtRechargeApi.exportOrders(buildParams())
  } finally {
    exporting.value = false
  }
}

function onSearch() {
  if (!validateListDateRange()) return
  query.pageNumber = 1
  loadData()
}
function onReset() {
  Object.assign(query, { pageNumber: 1, pageSize: 20, platformOrderNo: '', merchantAccount: '', merchantType: '', status: '', createdBy: '' })
  dateRange.value = null
  loadData()
}
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

// 创建
const createVisible = ref(false)
const createSaving = ref(false)
const createFormRef = ref<FormInstance>()
const createForm = reactive({
  merchantAccount: '',
  merchantType: 'pay' as 'pay' | 'withdraw',
  usdtAmount: '',
  usdtBaseRate: '',
  cnyAmount: '',
  note: '',
})
const createAmountDriver = ref<AmountCalcDriver>('usdt')
const createFormMerchantMarkup = ref(0)
const createFormMerchant = ref<MerchantSelectInfo | null>(null)

const createFormEffectiveRate = computed(() =>
  calcEffectiveRate(createForm.usdtBaseRate, createFormMerchantMarkup.value),
)

function createEffectiveRateStr() {
  return createFormEffectiveRate.value || createForm.usdtBaseRate
}

function onCreateMerchantChange(m: MerchantSelectInfo | null) {
  createFormMerchant.value = m
  createFormMerchantMarkup.value = Number(m?.usdtMarkup ?? 0)
  onCreateRateInput()
}

function onCreateMerchantTypeChange() {
  createForm.merchantAccount = ''
  createFormMerchant.value = null
  createFormMerchantMarkup.value = 0
}

function onCreateUsdtInput() {
  createAmountDriver.value = 'usdt'
  createForm.cnyAmount = calcCnyFromUsdtWithMarkup(
    createForm.usdtAmount,
    createForm.usdtBaseRate,
    createFormMerchantMarkup.value,
  )
}

function onCreateCnyInput() {
  createAmountDriver.value = 'cny'
  createForm.usdtAmount = calcUsdtFromCny(createForm.cnyAmount, createEffectiveRateStr())
}

function onCreateRateInput() {
  const synced = recalcOnRateChange(
    createForm.usdtAmount,
    createForm.cnyAmount,
    createEffectiveRateStr(),
    createAmountDriver.value,
  )
  createForm.usdtAmount = synced.usdt
  createForm.cnyAmount = synced.cny
}

const createRules = computed<FormRules>(() => ({
  merchantAccount: [{ required: true, message: '请选择商户', trigger: 'change' }],
  merchantType: [{ required: true, message: '请选择商户类型', trigger: 'change' }],
  usdtAmount: [{ required: true, validator: positiveDecimalRule('USDT 数量'), trigger: 'blur' }],
  usdtBaseRate: [{ required: true, validator: positiveDecimalRule('基础汇率'), trigger: 'blur' }],
  cnyAmount: [{
    validator: (_r, v: string, cb) => {
      if (!v?.trim()) { cb(); return }
      const r = parsePositiveDecimal(v, `上分${moneyUnit()}`)
      cb(r.ok ? undefined : new Error(r.message))
    },
    trigger: 'blur',
  }],
}))

function openCreate() {
  createAmountDriver.value = 'usdt'
  createFormMerchantMarkup.value = 0
  createFormMerchant.value = null
  Object.assign(createForm, {
    merchantAccount: '',
    merchantType: 'pay',
    usdtAmount: '',
    usdtBaseRate: '',
    cnyAmount: '',
    note: '',
  })
  okxRates.value = []
  createVisible.value = true
}

async function submitCreate() {
  const valid = await createFormRef.value?.validate().catch(() => false)
  if (!valid) return
  const usdt = parsePositiveDecimal(createForm.usdtAmount, 'USDT 数量')
  if (!usdt.ok) return
  const rate = parsePositiveDecimal(createForm.usdtBaseRate, '基础汇率')
  if (!rate.ok) return
  createSaving.value = true
  try {
    const payload = {
      merchantAccount: createForm.merchantAccount.trim(),
      merchantType: createForm.merchantType,
      usdtAmount: usdt.value,
      usdtBaseRate: rate.value,
      note: createForm.note.trim() || undefined,
    }
    const order = await usdtRechargeApi.create(payload)
    warnUnexpectedUsdtStatus(order.status, expectedStatusAfterCreate(), '创建订单')
    ElMessage.success('订单已创建')
    createVisible.value = false
    loadData()
  } finally {
    createSaving.value = false
  }
}

// 设汇率
const rateVisible = ref(false)
const rateSaving = ref(false)
const rateFormRef = ref<FormInstance>()
const currentOrder = ref<UsdtRechargeOrder | null>(null)
const rateForm = reactive({ usdtBaseRate: '' })
const rateRules: FormRules = {
  usdtBaseRate: [{ required: true, validator: positiveDecimalRule('基础汇率'), trigger: 'blur' }],
}

const rateFormUsdtMarkup = computed(() => currentOrder.value?.usdtMarkup ?? 0)

const rateFormEffectiveRate = computed(() =>
  calcEffectiveRate(rateForm.usdtBaseRate, rateFormUsdtMarkup.value),
)

const rateFormCnyLocked = computed(() =>
  currentOrder.value ? usdtOrderCnyLockedAtSetRate(currentOrder.value) : false,
)

const rateFormHasBaseRate = computed(() => {
  const r = parsePositiveDecimal(rateForm.usdtBaseRate, '基础汇率')
  return r.ok
})

const rateFormUsdtPending = computed(() =>
  rateFormCnyLocked.value && !rateFormHasBaseRate.value,
)

const rateFormShowUsdtRow = computed(() => {
  if (!currentOrder.value) return false
  if (rateFormCnyLocked.value) return true
  return currentOrder.value.usdtAmount != null
})

const rateFormPreviewCny = computed(() => {
  if (!currentOrder.value) return ''
  if (rateFormCnyLocked.value && currentOrder.value.cnyAmount != null) {
    return formatBackendCny(currentOrder.value.cnyAmount)
  }
  if (!currentOrder.value.usdtAmount) return ''
  return displayCalcAmount(calcCnyFromUsdtWithMarkup(
    String(currentOrder.value.usdtAmount),
    rateForm.usdtBaseRate,
    rateFormUsdtMarkup.value,
  ))
})

const rateFormUsdtDisplay = computed(() => {
  if (!currentOrder.value) return ''
  if (rateFormCnyLocked.value && currentOrder.value.cnyAmount != null) {
    if (!rateFormHasBaseRate.value) return '?'
    return displayCalcAmount(calcUsdtFromCny(String(currentOrder.value.cnyAmount), rateFormEffectiveRate.value))
  }
  const n = currentOrder.value.usdtAmount
  if (n == null) return rateFormCnyLocked.value ? '?' : '-'
  return formatBackendUsdt(n)
})

function openSetRate(row: UsdtRechargeOrder) {
  if (!canSetUsdtRate(row)) {
    ElMessage.warning('当前订单不可设汇率')
    return
  }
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
    const order = await usdtRechargeApi.setRate(currentOrder.value.platformOrderNo, { usdtBaseRate: rate.value })
    const expected = expectedStatusAfterSetRate()
    warnUnexpectedUsdtStatus(order.status, expected, '设置汇率')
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

function openTransfer(row: UsdtRechargeOrder) {
  if (!canSubmitTransferUsdt(row)) {
    ElMessage.warning('当前状态不可确认转账')
    return
  }
  currentOrder.value = row
  transferForm.receiptUrl = ''
  transferVisible.value = true
}

async function submitTransfer() {
  if (!currentOrder.value || currentOrder.value.status !== 'pending_transfer') return
  const valid = await transferFormRef.value?.validate().catch(() => false)
  if (!valid) return
  transferSaving.value = true
  try {
    const payload = transferForm.receiptUrl.trim()
      ? { receiptUrl: transferForm.receiptUrl.trim() }
      : undefined
    const order = await usdtRechargeApi.submitTransfer(currentOrder.value.platformOrderNo, payload)
    warnUnexpectedUsdtStatus(order.status, 'pending_confirm', '完成转账')
    ElMessage.success('已确认转账')
    transferVisible.value = false
    loadData()
  } finally {
    transferSaving.value = false
  }
}

async function handleConfirm(row: UsdtRechargeOrder) {
  if (row.status !== 'pending_confirm') {
    ElMessage.warning('仅待确认状态的订单可确认')
    return
  }
  await ElMessageBox.confirm(
    `确认向商户 ${row.merchantAccount} 上分 ${withMoney(formatBackendCny(row.cnyAmount))}？`,
    '确认上分',
    { type: 'warning' },
  )
  const order = await usdtRechargeApi.confirm(row.platformOrderNo)
  warnUnexpectedUsdtStatus(order.status, 'completed', '确认上分')
  ElMessage.success('已确认上分')
  loadData()
}

async function handleCancel(row: UsdtRechargeOrder) {
  if (!canCancelUsdtOrder(row.status, row.purpose)) return
  if (row.status === 'completed') {
    await ElMessageBox.confirm(
      `该订单已完成上分（${withMoney(formatBackendCny(row.cnyAmount) || '-')}），取消将冲回商户余额，确认继续？`,
      '冲回上分',
      { type: 'warning' },
    )
  }
  const { value } = await ElMessageBox.prompt('取消原因（可选）', '取消订单', { inputPlaceholder: '商户可见，请勿填写内部信息', confirmButtonText: '取消订单', cancelButtonText: '返回' }).catch(() => ({ value: null }))
  if (value === null) return
  const order = await usdtRechargeApi.cancel(row.platformOrderNo, value ? { note: String(value) } : undefined)
  warnUnexpectedUsdtStatus(order.status, 'cancelled', '取消订单')
  ElMessage.success('订单已取消')
  loadData()
}

// 欧易参考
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

function pickOkxRate(price: string) {
  createForm.usdtBaseRate = price
  onCreateRateInput()
}
function pickRatePrice(price: string) {
  rateForm.usdtBaseRate = price
}

onMounted(loadData)
</script>

<style scoped>
.amount-green { color: #059669; font-weight: 600; }
.amount { color: #1e293b; font-weight: 600; }
.summary-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 8px;
}
.summary-item {
  min-width: 140px;
  padding: 10px 14px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
}
.summary-label { font-size: 12px; color: #334155; margin-bottom: 4px; }
.summary-value { font-size: 16px; font-weight: 600; color: #1e293b; }
.stats-hint { margin: 0 0 12px; font-size: 12px; color: #334155; }
.amount-warn { color: #d97706; font-weight: 600; }
.debt-alert { margin-bottom: 8px; }
.preview-amount { font-weight: 600; color: #1e293b; }
.usdt-pending { font-weight: 600; color: #334155; font-size: 18px; }
.markup-hint { margin-left: 6px; font-size: 12px; color: #334155; }
.rate-row { display: flex; gap: 8px; width: 100%; }
.rate-row .el-input { flex: 1; }
.okx-rates { margin-top: 8px; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; }
.okx-title { padding: 8px 12px; font-size: 12px; color: #334155; background: #f8fafc; }
.okx-item { display: flex; gap: 12px; padding: 8px 12px; cursor: pointer; font-size: 13px; border-top: 1px solid #f1f5f9; }
.okx-item:hover { background: #f0f9ff; }
.okx-price { color: #059669; font-weight: 600; }
.okx-limit { color: #334155; font-size: 12px; margin-left: auto; }
.dialog-hint { font-size: 13px; color: #334155; margin: 0 0 16px; }
.wallet-hint { font-size: 13px; margin: 0 0 12px; word-break: break-all; }
.wallet-hint .mono-text { font-family: ui-monospace, 'Courier New', monospace; font-size: 12px; color: #334155; }
.calc-hint { margin: -4px 0 8px; font-size: 12px; color: #334155; line-height: 1.5; }
</style>
