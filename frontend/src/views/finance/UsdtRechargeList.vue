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
          <el-option label="租户" value="tenant" />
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
          <template #default="{ row }">{{ row.usdtAmount?.toFixed(6) }}</template>
        </el-table-column>
        <el-table-column label="汇率" min-width="80" align="right">
          <template #default="{ row }">{{ row.effectiveRate?.toFixed(4) ?? '-' }}</template>
        </el-table-column>
        <el-table-column label="上分CNY" min-width="100" align="right">
          <template #default="{ row }">
            <span v-if="row.cnyAmount != null" class="amount-green">¥{{ row.cnyAmount.toFixed(2) }}</span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="代理利润" min-width="90" align="right">
          <template #default="{ row }">
            <span v-if="row.agentProfit != null">¥{{ row.agentProfit.toFixed(2) }}</span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="120" align="center">
          <template #default="{ row }">
            <el-tag :type="statusTagType(row.status)" size="small">{{ statusLabel(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建方" prop="createdBy" width="80" align="center">
          <template #default="{ row }">{{ row.createdBy === 'tenant' ? '租户' : '商户' }}</template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="确认时间" prop="confirmedAt" min-width="160">
          <template #default="{ row }">{{ row.confirmedAt || '-' }}</template>
        </el-table-column>
        <el-table-column v-if="canManage" label="操作" min-width="260" fixed="right">
          <template #default="{ row }">
            <el-button v-if="row.status === 'pending_rate'" text type="primary" size="small" @click="openSetRate(row)">设汇率</el-button>
            <el-button v-if="row.status === 'pending_transfer'" text type="primary" size="small" @click="openTransfer(row)">完成转账</el-button>
            <el-button v-if="row.status === 'pending_confirm'" text type="success" size="small" @click="handleConfirm(row)">确认上分</el-button>
            <el-button v-if="canCancel(row.status)" text type="danger" size="small" @click="handleCancel(row)">取消</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <!-- 创建订单 -->
    <el-dialog v-model="createVisible" title="创建 U 充值订单" width="480px" destroy-on-close>
      <el-form ref="createFormRef" :model="createForm" :rules="createRules" label-width="100px">
        <el-form-item label="商户账号" prop="merchantAccount">
          <el-input v-model="createForm.merchantAccount" placeholder="请输入商户账号" />
        </el-form-item>
        <el-form-item label="商户类型" prop="merchantType">
          <el-select v-model="createForm.merchantType" style="width: 100%">
            <el-option label="代收商户" value="pay" />
            <el-option label="代付商户" value="withdraw" />
          </el-select>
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
        <el-form-item label="上分 CNY" prop="cnyAmount">
          <el-input v-model="createForm.cnyAmount" placeholder="如 710" @input="onCreateCnyInput">
            <template #prefix>¥</template>
          </el-input>
        </el-form-item>
        <p class="calc-hint">填写 USDT、汇率、CNY 任意两项，第三项将自动换算（CNY = USDT × 汇率）</p>
        <el-form-item label="备注">
          <el-input v-model="createForm.note" type="textarea" :rows="2" />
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
        <template v-if="rateFormPreviewCny">
          <el-form-item label="U 金额">
            <span class="preview-amount">{{ rateFormUsdtDisplay }}</span>
          </el-form-item>
          <el-form-item label="上分金额">
            <span class="amount-green">¥{{ rateFormPreviewCny }}</span>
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
        收款地址：<code>{{ currentOrder.usdtWalletAddress }}</code>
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
import { ref, reactive, onMounted, computed } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { usdtRechargeApi } from '@/api/usdtRecharge'
import { useAuthStore } from '@/stores/auth'
import { dateRangeShortcuts, toEndOfDay } from '@/utils/date'
import {
  parsePositiveDecimal,
  validateOptionalHttpUrl,
  warnUnexpectedUsdtStatus,
  isUsdtRechargeStatus,
} from '@/utils/financeValidation'
import {
  calcCnyFromUsdt,
  calcUsdtFromCny,
  recalcOnRateChange,
  type AmountCalcDriver,
} from '@/utils/usdtAmountCalc'
import type { UsdtRechargeOrder, UsdtRechargeQuery, OkxRateItem } from '@/types'

const authStore = useAuthStore()
const canManage = computed(() => authStore.hasPermission('finance.usdt_recharge.manage'))

const STATUS_MAP: Record<string, string> = {
  pending_rate: '待设置汇率',
  pending_transfer: '待商户转账',
  pending_confirm: '待确认上分',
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
  return status === 'pending_rate' || status === 'pending_transfer' || status === 'pending_confirm' || status === 'completed'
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
    p.startAt = dateRange.value[0]
    p.endAt = toEndOfDay(dateRange.value[1])
  }
  return p
}

function validateListDateRange(): boolean {
  if (!dateRange.value) return true
  if (!dateRange.value[0] || !dateRange.value[1]) {
    ElMessage.warning('请同时选择开始与结束时间')
    return false
  }
  const endAt = toEndOfDay(dateRange.value[1])!
  if (dateRange.value[0] > endAt) {
    ElMessage.warning('开始时间不能晚于结束时间')
    return false
  }
  return true
}

async function loadData() {
  loading.value = true
  try {
    const res = await usdtRechargeApi.getList(buildParams())
    list.value = res.records ?? []
    total.value = res.totalRow ?? 0
  } finally {
    loading.value = false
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

function onCreateUsdtInput() {
  createAmountDriver.value = 'usdt'
  createForm.cnyAmount = calcCnyFromUsdt(createForm.usdtAmount, createForm.usdtBaseRate)
}

function onCreateCnyInput() {
  createAmountDriver.value = 'cny'
  createForm.usdtAmount = calcUsdtFromCny(createForm.cnyAmount, createForm.usdtBaseRate)
}

function onCreateRateInput() {
  const synced = recalcOnRateChange(
    createForm.usdtAmount,
    createForm.cnyAmount,
    createForm.usdtBaseRate,
    createAmountDriver.value,
  )
  createForm.usdtAmount = synced.usdt
  createForm.cnyAmount = synced.cny
}

const createRules: FormRules = {
  merchantAccount: [{ required: true, message: '请输入商户账号', trigger: 'blur' }],
  merchantType: [{ required: true, message: '请选择商户类型', trigger: 'change' }],
  usdtAmount: [{ required: true, validator: positiveDecimalRule('USDT 数量'), trigger: 'blur' }],
  usdtBaseRate: [{ required: true, validator: positiveDecimalRule('基础汇率'), trigger: 'blur' }],
  cnyAmount: [{
    validator: (_r, v: string, cb) => {
      if (!v?.trim()) { cb(); return }
      const r = parsePositiveDecimal(v, '上分 CNY')
      cb(r.ok ? undefined : new Error(r.message))
    },
    trigger: 'blur',
  }],
}

function openCreate() {
  createAmountDriver.value = 'usdt'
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
  const rate = parsePositiveDecimal(createForm.usdtBaseRate, '基础汇率')
  if (!usdt.ok || !rate.ok) return
  createSaving.value = true
  try {
    const order = await usdtRechargeApi.create({
      merchantAccount: createForm.merchantAccount.trim(),
      merchantType: createForm.merchantType,
      usdtAmount: usdt.value,
      usdtBaseRate: rate.value,
      note: createForm.note.trim() || undefined,
    })
    warnUnexpectedUsdtStatus(order.status, 'pending_transfer', '创建订单')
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

const rateFormPreviewCny = computed(() => {
  if (!currentOrder.value?.usdtAmount) return ''
  return calcCnyFromUsdt(String(currentOrder.value.usdtAmount), rateForm.usdtBaseRate)
})

const rateFormUsdtDisplay = computed(() => {
  const n = currentOrder.value?.usdtAmount
  if (n == null) return ''
  return n.toFixed(6).replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '')
})

function openSetRate(row: UsdtRechargeOrder) {
  if (row.status !== 'pending_rate') {
    ElMessage.warning('仅待设置汇率状态的订单可设汇率')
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
    warnUnexpectedUsdtStatus(order.status, 'pending_transfer', '设置汇率')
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
  if (row.status !== 'pending_transfer') {
    ElMessage.warning('仅待商户转账状态的订单可确认转账')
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
    ElMessage.warning('仅待确认上分状态的订单可确认上分')
    return
  }
  await ElMessageBox.confirm(`确认向商户 ${row.merchantAccount} 上分 ¥${row.cnyAmount?.toFixed(2)}？`, '确认上分', { type: 'warning' })
  const order = await usdtRechargeApi.confirm(row.platformOrderNo)
  warnUnexpectedUsdtStatus(order.status, 'completed', '确认上分')
  ElMessage.success('已确认上分')
  loadData()
}

async function handleCancel(row: UsdtRechargeOrder) {
  if (!canCancel(row.status)) return
  if (row.status === 'completed') {
    await ElMessageBox.confirm(
      `该订单已完成上分（¥${row.cnyAmount?.toFixed(2) ?? '-'}），取消将冲回商户余额，确认继续？`,
      '冲回上分',
      { type: 'warning' },
    )
  }
  const { value } = await ElMessageBox.prompt('取消原因（可选）', '取消订单', { inputPlaceholder: '备注', confirmButtonText: '取消订单', cancelButtonText: '返回' }).catch(() => ({ value: null }))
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
.preview-amount { font-weight: 600; color: #1e293b; }
.rate-row { display: flex; gap: 8px; width: 100%; }
.rate-row .el-input { flex: 1; }
.okx-rates { margin-top: 8px; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; }
.okx-title { padding: 8px 12px; font-size: 12px; color: #64748b; background: #f8fafc; }
.okx-item { display: flex; gap: 12px; padding: 8px 12px; cursor: pointer; font-size: 13px; border-top: 1px solid #f1f5f9; }
.okx-item:hover { background: #f0f9ff; }
.okx-price { color: #059669; font-weight: 600; }
.okx-limit { color: #94a3b8; font-size: 12px; margin-left: auto; }
.dialog-hint { font-size: 13px; color: #64748b; margin: 0 0 16px; }
.wallet-hint { font-size: 13px; margin: 0 0 12px; word-break: break-all; }
.wallet-hint code { background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 12px; }
.calc-hint { margin: -4px 0 8px; font-size: 12px; color: #94a3b8; line-height: 1.5; }
</style>
