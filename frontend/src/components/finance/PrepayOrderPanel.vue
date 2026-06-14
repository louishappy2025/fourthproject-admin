<template>
  <div>
    <div v-if="canManage" class="panel-toolbar">
      <el-button type="primary" :icon="Plus" @click="openCreate">代商户创建借款</el-button>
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
      <el-form-item label="创建时间">
        <el-date-picker
          v-model="dateRange"
          type="datetimerange"
          :shortcuts="dateRangeShortcuts"
          range-separator="至"
          start-placeholder="开始"
          end-placeholder="结束"
          style="width: 360px"
          value-format="YYYY-MM-DDTHH:mm:ss"
        />
      </el-form-item>
    </SearchBar>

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
        <template #default="{ row }">{{ formatBackendUsdt(row.usdtAmount) }}</template>
      </el-table-column>
      <el-table-column label="实际汇率" min-width="90" align="right">
        <template #default="{ row }">{{ row.effectiveRate?.toFixed(4) ?? '-' }}</template>
      </el-table-column>
      <el-table-column label="到账CNY" min-width="100" align="right">
        <template #default="{ row }">
          <span v-if="row.cnyAmount != null" class="amount-green">¥{{ row.cnyAmount.toFixed(2) }}</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" min-width="120" align="center">
        <template #default="{ row }">
          <el-tag :type="statusTagType(row.status)" size="small">{{ statusLabel(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="创建方" width="80" align="center">
        <template #default="{ row }">{{ row.createdBy === 'tenant' ? '租户' : '商户' }}</template>
      </el-table-column>
      <el-table-column label="创建时间" prop="createdAt" min-width="160" />
      <el-table-column v-if="canManage" label="操作" min-width="180" fixed="right">
        <template #default="{ row }">
          <el-button v-if="row.status === 'pending_rate'" text type="primary" size="small" @click="openSetRate(row)">设汇率</el-button>
          <el-button v-if="row.status === 'pending_confirm'" text type="success" size="small" @click="handleConfirm(row)">确认放款</el-button>
          <el-button v-if="canCancel(row.status)" text type="danger" size="small" @click="handleCancel(row)">取消</el-button>
        </template>
      </el-table-column>
    </PageTable>

    <el-dialog v-model="rateVisible" title="设置汇率" width="420px" destroy-on-close>
      <p class="dialog-hint">单号：{{ currentOrder?.platformOrderNo }}</p>
      <el-form ref="rateFormRef" :model="rateForm" :rules="rateRules" label-width="100px">
        <el-form-item v-if="currentOrder?.usdtAmount" label="U 金额">
          <span class="preview-amount">{{ rateFormUsdtDisplay }}</span>
        </el-form-item>
        <el-form-item label="基础汇率" prop="usdtBaseRate">
          <div class="rate-row">
            <el-input v-model="rateForm.usdtBaseRate" placeholder="如 7.10" />
            <el-button text type="primary" :loading="okxLoading" @click="loadOkxRates">参考欧易</el-button>
          </div>
        </el-form-item>
        <el-form-item v-if="rateFormEffectiveRate" label="实际汇率">
          <span class="preview-amount">{{ rateFormEffectiveRate }}</span>
          <span v-if="rateFormUsdtMarkup > 0" class="markup-hint">（含商户上浮 {{ rateFormUsdtMarkup.toFixed(2) }}）</span>
        </el-form-item>
        <el-form-item v-if="rateFormPreviewCny" label="到账 CNY">
          <span class="amount-green">¥{{ rateFormPreviewCny }}</span>
        </el-form-item>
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

    <el-dialog v-model="createVisible" title="代商户创建借款" width="480px" destroy-on-close>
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
        <el-form-item label="金额方式">
          <el-radio-group v-model="createMode">
            <el-radio value="usdt">按 USDT</el-radio>
            <el-radio value="cny">按期望 CNY</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="createMode === 'usdt'" label="USDT 数量" prop="usdtAmount">
          <el-input v-model="createForm.usdtAmount" placeholder="如 100" />
        </el-form-item>
        <el-form-item v-else label="期望 CNY" prop="cnyAmount">
          <el-input v-model="createForm.cnyAmount" placeholder="如 710">
            <template #prefix>¥</template>
          </el-input>
        </el-form-item>
        <el-form-item label="基础汇率" prop="usdtBaseRate">
          <div class="rate-row">
            <el-input v-model="createForm.usdtBaseRate" placeholder="如 7.10" />
            <el-button text type="primary" :loading="okxLoading" @click="loadOkxRates">参考欧易</el-button>
          </div>
        </el-form-item>
        <el-form-item v-if="createFormEffectiveRate" label="实际汇率">
          <span class="preview-amount">{{ createFormEffectiveRate }}</span>
          <span v-if="createFormMerchantMarkup > 0" class="markup-hint">（含商户上浮 {{ createFormMerchantMarkup.toFixed(2) }}）</span>
        </el-form-item>
        <el-form-item v-if="createPreviewCny && createMode === 'usdt'" label="到账 CNY">
          <span class="amount-green">¥{{ createPreviewCny }}</span>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="createForm.note" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <div v-if="okxRates.length" class="okx-rates">
        <div v-for="(r, i) in okxRates" :key="i" class="okx-item" @click="pickCreateRatePrice(r.price)">
          <span>{{ r.nickname }}</span>
          <span class="okx-price">{{ r.price }}</span>
        </div>
      </div>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="createSaving" @click="submitCreate">创建</el-button>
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
import { dateRangeShortcuts, toEndOfDay } from '@/utils/date'
import { parsePositiveDecimal } from '@/utils/financeValidation'
import { formatBackendUsdt } from '@/utils/amountFormat'
import { calcEffectiveRate, calcCnyFromUsdtWithMarkup } from '@/utils/usdtAmountCalc'
import type { PrepayOrder, PrepayOrderQuery, OkxRateItem, MerchantSelectInfo } from '@/types'

const authStore = useAuthStore()
const canManage = computed(() => authStore.hasPermission('finance.prepay.manage'))

const STATUS_MAP: Record<string, string> = {
  pending_rate: '待设置汇率',
  pending_confirm: '待确认放款',
  completed: '已完成',
  cancelled: '已取消',
}

function statusLabel(s: string) { return STATUS_MAP[s] ?? s }
function statusTagType(s: string) {
  if (s === 'completed') return 'success'
  if (s === 'cancelled') return 'info'
  if (s === 'pending_confirm') return 'warning'
  return ''
}
function canCancel(status: string) {
  return status === 'pending_rate' || status === 'pending_confirm'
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
const dateRange = ref<[string, string] | null>(null)
const query = reactive<PrepayOrderQuery>({ pageNumber: 1, pageSize: 20 })

function buildParams(): PrepayOrderQuery {
  const p: PrepayOrderQuery = { ...query }
  if (!p.platformOrderNo) delete p.platformOrderNo
  if (!p.merchantAccount) delete p.merchantAccount
  if (!p.merchantType) delete p.merchantType
  if (!p.status) delete p.status
  if (dateRange.value?.[0] && dateRange.value?.[1]) {
    p.startAt = dateRange.value[0]
    p.endAt = toEndOfDay(dateRange.value[1])
  }
  return p
}

async function loadData() {
  loading.value = true
  try {
    const res = await prepayApi.getList(buildParams())
    list.value = res.records ?? []
    total.value = res.totalRow ?? 0
  } finally {
    loading.value = false
  }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() {
  Object.assign(query, { pageNumber: 1, pageSize: 20, platformOrderNo: '', merchantAccount: '', merchantType: '', status: '' })
  dateRange.value = null
  loadData()
}
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

const rateVisible = ref(false)
const rateSaving = ref(false)
const rateFormRef = ref<FormInstance>()
const currentOrder = ref<PrepayOrder | null>(null)
const rateForm = reactive({ usdtBaseRate: '' })
const rateRules: FormRules = {
  usdtBaseRate: [{ required: true, validator: positiveDecimalRule('基础汇率'), trigger: 'blur' }],
}

const rateFormUsdtMarkup = computed(() => currentOrder.value?.usdtMarkup ?? 0)

const rateFormEffectiveRate = computed(() =>
  calcEffectiveRate(rateForm.usdtBaseRate, rateFormUsdtMarkup.value),
)

const rateFormPreviewCny = computed(() => {
  if (!currentOrder.value?.usdtAmount) return ''
  return calcCnyFromUsdtWithMarkup(
    String(currentOrder.value.usdtAmount),
    rateForm.usdtBaseRate,
    rateFormUsdtMarkup.value,
  )
})
const rateFormUsdtDisplay = computed(() => {
  const n = currentOrder.value?.usdtAmount
  if (n == null) return ''
  return formatBackendUsdt(n)
})

function openSetRate(row: PrepayOrder) {
  if (row.status !== 'pending_rate') return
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

async function handleConfirm(row: PrepayOrder) {
  if (row.status !== 'pending_confirm') return
  await ElMessageBox.confirm(
    `确认向商户 ${row.merchantAccount} 放款 ¥${row.cnyAmount?.toFixed(2)}？`,
    '确认放款',
    { type: 'warning' },
  )
  await prepayApi.confirm(row.platformOrderNo)
  ElMessage.success('已确认放款')
  loadData()
}

async function handleCancel(row: PrepayOrder) {
  if (!canCancel(row.status)) return
  const { value } = await ElMessageBox.prompt('取消原因（可选）', '取消申请', {
    inputPlaceholder: '备注',
    confirmButtonText: '取消申请',
    cancelButtonText: '返回',
  }).catch(() => ({ value: null }))
  if (value === null) return
  await prepayApi.cancel(row.platformOrderNo, value ? { note: String(value) } : undefined)
  ElMessage.success('已取消')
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

function pickRatePrice(price: string) {
  rateForm.usdtBaseRate = price
}

const createVisible = ref(false)
const createSaving = ref(false)
const createMode = ref<'usdt' | 'cny'>('usdt')
const createFormRef = ref<FormInstance>()
const createFormMerchantMarkup = ref(0)
const createForm = reactive({
  merchantAccount: '',
  merchantType: 'pay' as 'pay' | 'withdraw',
  usdtAmount: '',
  cnyAmount: '',
  usdtBaseRate: '',
  note: '',
})

watch(createMode, (mode) => {
  if (mode === 'usdt') createForm.cnyAmount = ''
  else createForm.usdtAmount = ''
  createFormRef.value?.clearValidate(['usdtAmount', 'cnyAmount'])
})

const createFormEffectiveRate = computed(() =>
  calcEffectiveRate(createForm.usdtBaseRate, createFormMerchantMarkup.value),
)

const createPreviewCny = computed(() => {
  if (createMode.value !== 'usdt' || !createForm.usdtAmount.trim()) return ''
  return calcCnyFromUsdtWithMarkup(
    createForm.usdtAmount,
    createForm.usdtBaseRate,
    createFormMerchantMarkup.value,
  )
})

const createRules = computed<FormRules>(() => ({
  merchantAccount: [{ required: true, message: '请选择商户', trigger: 'change' }],
  merchantType: [{ required: true, message: '请选择商户类型', trigger: 'change' }],
  usdtBaseRate: [{ required: true, validator: positiveDecimalRule('基础汇率'), trigger: 'blur' }],
  usdtAmount: createMode.value === 'usdt' ? [{
    validator: (_r, v: string, cb) => {
      if (createForm.cnyAmount.trim()) { cb(new Error('USDT 与 CNY 金额只能填写一项')); return }
      const r = parsePositiveDecimal(v ?? '', 'USDT 数量')
      cb(r.ok ? undefined : new Error(r.message))
    },
    trigger: 'blur',
  }] : [],
  cnyAmount: createMode.value === 'cny' ? [{
    validator: (_r, v: string, cb) => {
      if (createForm.usdtAmount.trim()) { cb(new Error('USDT 与 CNY 金额只能填写一项')); return }
      const r = parsePositiveDecimal(v ?? '', '期望 CNY 金额')
      cb(r.ok ? undefined : new Error(r.message))
    },
    trigger: 'blur',
  }] : [],
}))

function onCreateMerchantChange(m: MerchantSelectInfo | null) {
  createFormMerchantMarkup.value = Number(m?.usdtMarkup ?? 0)
}

function onCreateMerchantTypeChange() {
  createForm.merchantAccount = ''
  createFormMerchantMarkup.value = 0
}

function openCreate() {
  createMode.value = 'usdt'
  createFormMerchantMarkup.value = 0
  Object.assign(createForm, {
    merchantAccount: '',
    merchantType: 'pay',
    usdtAmount: '',
    cnyAmount: '',
    usdtBaseRate: '',
    note: '',
  })
  okxRates.value = []
  createVisible.value = true
}

function pickCreateRatePrice(price: string) {
  createForm.usdtBaseRate = price
}

async function submitCreate() {
  const valid = await createFormRef.value?.validate().catch(() => false)
  if (!valid) return
  const rate = parsePositiveDecimal(createForm.usdtBaseRate, '基础汇率')
  if (!rate.ok) return
  const amountField = createMode.value === 'usdt' ? 'usdtAmount' : 'cnyAmount'
  const amountLabel = createMode.value === 'usdt' ? 'USDT 数量' : '期望 CNY 金额'
  const parsed = parsePositiveDecimal(createForm[amountField], amountLabel)
  if (!parsed.ok) {
    ElMessage.warning(parsed.message)
    return
  }
  createSaving.value = true
  try {
    const order = await prepayApi.create({
      merchantAccount: createForm.merchantAccount.trim(),
      merchantType: createForm.merchantType,
      usdtBaseRate: rate.value,
      note: createForm.note.trim() || undefined,
      ...(createMode.value === 'usdt'
        ? { usdtAmount: parsed.value }
        : { cnyAmount: parsed.value }),
    })
    if (order.status !== 'pending_confirm') {
      ElMessage.warning(`订单状态为 ${statusLabel(order.status)}，预期为待确认放款`)
    }
    ElMessage.success('借款已创建，等待确认放款')
    createVisible.value = false
    loadData()
  } finally {
    createSaving.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.panel-toolbar { display: flex; justify-content: flex-end; margin-bottom: 12px; }
.amount-green { color: #059669; font-weight: 600; }
.preview-amount { font-weight: 600; color: #1e293b; }
.markup-hint { margin-left: 6px; font-size: 12px; color: #64748b; }
.rate-row { display: flex; gap: 8px; width: 100%; }
.rate-row .el-input { flex: 1; }
.okx-rates { margin-top: 8px; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; }
.okx-item { display: flex; gap: 12px; padding: 8px 12px; cursor: pointer; font-size: 13px; border-top: 1px solid #f1f5f9; }
.okx-item:hover { background: #f0f9ff; }
.okx-price { color: #059669; font-weight: 600; }
.dialog-hint { font-size: 13px; color: #64748b; margin: 0 0 16px; }
</style>
