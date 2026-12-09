<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>预付记录</h2>
      <div v-if="canSubmit" class="title-actions">
        <el-button type="primary" :icon="Plus" @click="openApplyBorrow">发起预付</el-button>
        <el-button type="warning" :icon="Plus" @click="openApplyRepay">还预付</el-button>
      </div>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="平台单号">
        <el-input v-model="query.platformOrderNo" placeholder="模糊搜索" clearable style="width: 180px" />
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
        <el-table-column label="类型" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.merchantType === 'pay' ? 'primary' : 'success'" size="small">
              {{ row.merchantType === 'pay' ? '代收' : '代付' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="订单类型" width="90" align="center">
          <template #default="{ row }">{{ prepayOrderTypeLabel(row.orderType) }}</template>
        </el-table-column>
        <el-table-column label="还款方式" width="90" align="center">
          <template #default="{ row }">{{ prepayRepayMethodLabel(row.repayMethod) }}</template>
        </el-table-column>
        <el-table-column label="USDT" min-width="100" align="right">
          <template #default="{ row }">{{ displayPrepayUsdt(row.usdtAmount) }}</template>
        </el-table-column>
        <el-table-column min-width="100" align="right">
          <template #header>
            <span>实际汇率</span>
            <el-tooltip content="已含所有上浮，为商户实际成交汇率" placement="top">
              <el-icon style="margin-left: 4px; vertical-align: middle; color: #94a3b8"><QuestionFilled /></el-icon>
            </el-tooltip>
          </template>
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
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column v-if="canSubmit" label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="canSubmitPrepayTransfer(row)"
              text
              type="primary"
              size="small"
              @click="openTransfer(row)"
            >完成转账</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="borrowVisible" title="发起预付" width="460px" destroy-on-close>
      <el-form ref="borrowFormRef" :model="borrowForm" :rules="borrowRules" label-width="110px">
        <el-form-item label="借款账户" prop="merchantType">
          <el-select v-model="borrowForm.merchantType" style="width: 100%">
            <el-option v-if="self?.payMerchantId" label="代收" value="pay" />
            <el-option v-if="self?.withdrawMerchantId" label="代付" value="withdraw" />
          </el-select>
        </el-form-item>
        <el-form-item label="填写方式">
          <el-radio-group v-model="borrowMode">
            <el-radio value="usdt">USDT 数量</el-radio>
            <el-radio value="cny">期望到账{{ moneyUnit() }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="borrowMode === 'usdt'" label="USDT 数量" prop="usdtAmount">
          <el-input v-model="borrowForm.usdtAmount" placeholder="如 100" />
        </el-form-item>
        <el-form-item v-else :label="`期望${moneyUnit()}`" prop="cnyAmount">
          <el-input v-model="borrowForm.cnyAmount" placeholder="如 710" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="borrowForm.note" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="borrowVisible = false">取消</el-button>
        <el-button type="primary" :loading="borrowSaving" @click="submitBorrow">提交</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="repayVisible" title="还预付" width="460px" destroy-on-close>
      <el-form ref="repayFormRef" :model="repayForm" :rules="repayRules" label-width="110px">
        <el-form-item label="还款方式">
          <el-radio-group v-model="repayForm.repayMethod">
            <el-radio value="usdt">还 U（转账）</el-radio>
            <el-radio value="cny">还{{ moneyUnit() }}（扣余额）</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="账户" prop="merchantType">
          <el-select v-model="repayForm.merchantType" style="width: 100%">
            <el-option v-if="self?.payMerchantId" label="代收" value="pay" />
            <el-option v-if="self?.withdrawMerchantId" label="代付" value="withdraw" />
          </el-select>
        </el-form-item>
        <el-alert
          v-if="currentPrepayDebt > 0"
          type="info"
          :closable="false"
          show-icon
          class="debt-alert"
        >
          当前 USDT 欠款：{{ formatBackendUsdt(currentPrepayDebt) }}
          <template v-if="repayForm.repayMethod === 'cny'">
            ，可用余额 {{ withMoney(formatBackendCny(currentBalance)) }}
          </template>
        </el-alert>
        <el-form-item v-if="repayForm.repayMethod === 'usdt'" label="USDT 数量" prop="usdtAmount">
          <el-input v-model="repayForm.usdtAmount" placeholder="如 50" />
        </el-form-item>
        <el-form-item v-else :label="`还款金额${moneyUnit()}`" prop="cnyAmount">
          <el-input v-model="repayForm.cnyAmount" placeholder="如 355">
            <template #prefix>{{ moneyAdornment() }}</template>
          </el-input>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="repayForm.note" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="repayVisible = false">取消</el-button>
        <el-button type="primary" :loading="repaySaving" @click="submitRepay">提交</el-button>
      </template>
    </el-dialog>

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
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed, watch } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { Plus, QuestionFilled } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { merchantPortalApi } from '@/api/merchantPortal'
import { useAuthStore } from '@/stores/auth'
import { dateTimeValueFormat, dateTimeDisplayFormat, dateRangeShortcuts, defaultDateRangeTime, normalizeRangeStart, normalizeRangeEnd } from '@/utils/date'
import {
  parsePositiveDecimal,
  validateOptionalHttpUrl,
  isMerchantType,
  PREPAY_ORDER_STATUSES,
  prepayOrderTypeLabel,
  prepayRepayMethodLabel,
  prepayStatusLabel,
  canSubmitPrepayTransfer,
  displayPrepayUsdt,
  displayPrepayCny,
  displayPrepayRate,
} from '@/utils/financeValidation'
import { formatBackendCny, formatBackendUsdt } from '@/utils/amountFormat'
import { moneyAdornment, moneyUnit, withMoney } from '@/utils/settlement'
import type { MerchantPrepayQuery, MerchantSelf, PrepayOrder } from '@/types'

const authStore = useAuthStore()
const canView = computed(() => authStore.hasPermission('merchant.prepay.view'))
const canSubmit = computed(() => authStore.hasPermission('merchant.prepay.submit'))

function statusTagType(s: string) {
  if (s === 'completed') return 'success'
  if (s === 'cancelled') return 'info'
  if (s === 'pending_confirm' || s === 'pending_transfer') return 'warning'
  return ''
}

const self = ref<MerchantSelf | null>(null)
const loading = ref(false)
const list = ref<PrepayOrder[]>([])
const total = ref(0)
const dateRange = ref<[string, string] | null>(null)
const query = reactive<MerchantPrepayQuery>({ pageNumber: 1, pageSize: 20 })

function buildParams(): MerchantPrepayQuery {
  const p: MerchantPrepayQuery = { ...query }
  if (!p.platformOrderNo) delete p.platformOrderNo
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

function getPrepayDebt(type: 'pay' | 'withdraw') {
  if (type === 'pay') return self.value?.payPrepayUsdt ?? 0
  return self.value?.withdrawPrepayUsdt ?? 0
}

function getBalance(type: 'pay' | 'withdraw') {
  if (type === 'pay') return self.value?.payBalance ?? 0
  return self.value?.withdrawBalance ?? 0
}

const currentPrepayDebt = computed(() => getPrepayDebt(repayForm.merchantType))
const currentBalance = computed(() => getBalance(repayForm.merchantType))

async function loadData() {
  if (!canView.value) return
  loading.value = true
  try {
    const res = await merchantPortalApi.getPrepayList(buildParams())
    list.value = res.records ?? []
    total.value = res.totalRow ?? 0
  } finally {
    loading.value = false
  }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() {
  Object.assign(query, {
    pageNumber: 1,
    pageSize: 20,
    platformOrderNo: '',
    merchantType: '',
    orderType: '',
    repayMethod: '',
    status: '',
  })
  dateRange.value = null
  loadData()
}
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

const borrowVisible = ref(false)
const borrowSaving = ref(false)
const borrowMode = ref<'usdt' | 'cny'>('usdt')
const borrowFormRef = ref<FormInstance>()
const borrowForm = reactive({ merchantType: 'pay' as 'pay' | 'withdraw', usdtAmount: '', cnyAmount: '', note: '' })

watch(borrowMode, (mode) => {
  if (mode === 'usdt') borrowForm.cnyAmount = ''
  else borrowForm.usdtAmount = ''
  borrowFormRef.value?.clearValidate(['usdtAmount', 'cnyAmount'])
})

const borrowRules = computed<FormRules>(() => ({
  merchantType: [{
    required: true,
    validator: (_r, v: string, cb) => {
      if (!isMerchantType(v)) { cb(new Error('请选择借款账户')); return }
      if (v === 'pay' && !self.value?.payMerchantId) { cb(new Error('当前商户未绑定代收账户')); return }
      if (v === 'withdraw' && !self.value?.withdrawMerchantId) { cb(new Error('当前商户未绑定代付账户')); return }
      cb()
    },
    trigger: 'change',
  }],
  usdtAmount: borrowMode.value === 'usdt' ? [{
    validator: (_r, v: string, cb) => {
      if (borrowForm.cnyAmount.trim()) { cb(new Error(`USDT 与${moneyUnit()}金额只能填写一项`)); return }
      const r = parsePositiveDecimal(v ?? '', 'USDT 数量')
      cb(r.ok ? undefined : new Error(r.message))
    },
    trigger: 'blur',
  }] : [],
  cnyAmount: borrowMode.value === 'cny' ? [{
    validator: (_r, v: string, cb) => {
      if (borrowForm.usdtAmount.trim()) { cb(new Error(`USDT 与${moneyUnit()}金额只能填写一项`)); return }
      const r = parsePositiveDecimal(v ?? '', `期望${moneyUnit()}金额`)
      cb(r.ok ? undefined : new Error(r.message))
    },
    trigger: 'blur',
  }] : [],
}))

function openApplyBorrow() {
  if (!self.value?.payMerchantId && !self.value?.withdrawMerchantId) {
    ElMessage.warning('当前账号未绑定代收或代付商户')
    return
  }
  borrowMode.value = 'usdt'
  const defaultType = self.value?.payMerchantId ? 'pay' : 'withdraw'
  Object.assign(borrowForm, { merchantType: defaultType, usdtAmount: '', cnyAmount: '', note: '' })
  borrowVisible.value = true
}

async function submitBorrow() {
  const valid = await borrowFormRef.value?.validate().catch(() => false)
  if (!valid) return
  const amountField = borrowMode.value === 'usdt' ? 'usdtAmount' : 'cnyAmount'
  const amountLabel = borrowMode.value === 'usdt' ? 'USDT 数量' : `期望${moneyUnit()}金额`
  const parsed = parsePositiveDecimal(borrowForm[amountField], amountLabel)
  if (!parsed.ok) {
    ElMessage.warning(parsed.message)
    return
  }
  borrowSaving.value = true
  try {
    await merchantPortalApi.createPrepay({
      merchantType: borrowForm.merchantType,
      note: borrowForm.note.trim() || undefined,
      ...(borrowMode.value === 'usdt'
        ? { usdtAmount: parsed.value }
        : { cnyAmount: parsed.value }),
    })
    ElMessage.success('借款申请已提交，等待后台设置汇率')
    borrowVisible.value = false
    loadData()
  } finally {
    borrowSaving.value = false
  }
}

const repayVisible = ref(false)
const repaySaving = ref(false)
const repayFormRef = ref<FormInstance>()
const repayForm = reactive({
  merchantType: 'pay' as 'pay' | 'withdraw',
  repayMethod: 'usdt' as 'usdt' | 'cny',
  usdtAmount: '',
  cnyAmount: '',
  note: '',
})

watch(() => repayForm.repayMethod, () => {
  repayForm.usdtAmount = ''
  repayForm.cnyAmount = ''
  repayFormRef.value?.clearValidate(['usdtAmount', 'cnyAmount'])
})

const repayRules = computed<FormRules>(() => ({
  merchantType: [{
    required: true,
    validator: (_r, v: string, cb) => {
      if (!isMerchantType(v)) { cb(new Error('请选择账户')); return }
      cb()
    },
    trigger: 'change',
  }],
  usdtAmount: repayForm.repayMethod === 'usdt' ? [{
    validator: (_r, v: string, cb) => {
      const r = parsePositiveDecimal(v ?? '', 'USDT 数量')
      cb(r.ok ? undefined : new Error(r.message))
    },
    trigger: 'blur',
  }] : [],
  cnyAmount: repayForm.repayMethod === 'cny' ? [{
    validator: (_r, v: string, cb) => {
      const r = parsePositiveDecimal(v ?? '', `还款金额${moneyUnit()}`)
      cb(r.ok ? undefined : new Error(r.message))
    },
    trigger: 'blur',
  }] : [],
}))

function openApplyRepay() {
  if (!self.value?.payMerchantId && !self.value?.withdrawMerchantId) {
    ElMessage.warning('当前账号未绑定代收或代付商户')
    return
  }
  const defaultType = self.value?.payMerchantId ? 'pay' : 'withdraw'
  Object.assign(repayForm, {
    merchantType: defaultType,
    repayMethod: 'usdt',
    usdtAmount: '',
    cnyAmount: '',
    note: '',
  })
  repayVisible.value = true
}

function validateRepayAmount(parsedValue: number, mode: 'usdt' | 'cny'): boolean {
  const debt = getPrepayDebt(repayForm.merchantType)
  if (debt <= 0) {
    ElMessage.warning('当前账户无 USDT 欠款，无需还预付')
    return false
  }
  if (mode === 'usdt') {
    if (parsedValue > debt + 1e-6) {
      ElMessage.warning(`还款 USDT 不能超过当前欠款 ${formatBackendUsdt(debt)}`)
      return false
    }
  } else {
    const balance = getBalance(repayForm.merchantType)
    if (parsedValue > balance + 1e-6) {
      ElMessage.warning(`扣款${moneyUnit()}不能超过可用余额 ${withMoney(formatBackendCny(balance))}`)
      return false
    }
  }
  return true
}

async function submitRepay() {
  const valid = await repayFormRef.value?.validate().catch(() => false)
  if (!valid) return
  const mode = repayForm.repayMethod === 'cny' ? 'cny' : 'usdt'
  const amountField = mode === 'usdt' ? 'usdtAmount' : 'cnyAmount'
  const amountLabel = mode === 'usdt' ? 'USDT 数量' : `还款金额${moneyUnit()}`
  const parsed = parsePositiveDecimal(repayForm[amountField], amountLabel)
  if (!parsed.ok) {
    ElMessage.warning(parsed.message)
    return
  }
  if (!validateRepayAmount(Number(parsed.value), mode)) return
  repaySaving.value = true
  try {
    await merchantPortalApi.createPrepayRepay({
      merchantType: repayForm.merchantType,
      repayMethod: repayForm.repayMethod,
      note: repayForm.note.trim() || undefined,
      ...(mode === 'usdt'
        ? { usdtAmount: parsed.value }
        : { cnyAmount: parsed.value }),
    })
    const msg = mode === 'usdt'
      ? '还预付申请已提交，请向平台地址转账'
      : '还预付申请已提交，等待后台设置汇率'
    ElMessage.success(msg)
    repayVisible.value = false
    loadData()
  } finally {
    repaySaving.value = false
  }
}

const transferVisible = ref(false)
const transferSaving = ref(false)
const currentOrder = ref<PrepayOrder | null>(null)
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
    await merchantPortalApi.submitPrepayTransfer(currentOrder.value.platformOrderNo, payload)
    ElMessage.success('已提交，等待后台确认还款')
    transferVisible.value = false
    loadData()
  } finally {
    transferSaving.value = false
  }
}

onMounted(async () => {
  try {
    self.value = await merchantPortalApi.getSelf()
  } catch { /* ignore */ }
  loadData()
})
</script>

<style scoped>
.title-actions { display: flex; gap: 8px; }
.amount-green { color: #059669; font-weight: 600; }
.amount-warn { color: #d97706; font-weight: 600; }
.debt-alert { margin-bottom: 12px; }
.dialog-hint { font-size: 13px; color: #334155; margin: 0 0 12px; }
</style>
