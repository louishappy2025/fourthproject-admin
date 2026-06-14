<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>U 充值</h2>
      <el-button v-if="canSubmit" type="primary" :icon="Plus" @click="openApply">提交申请</el-button>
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
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 140px">
          <el-option v-for="(label, code) in STATUS_MAP" :key="code" :label="label" :value="code" />
        </el-select>
      </el-form-item>
      <el-form-item label="业务类型">
        <el-select v-model="query.purpose" placeholder="全部" clearable style="width: 120px">
          <el-option label="充值" value="recharge" />
          <el-option label="还预付款" value="repay_prepay" />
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
        <el-table-column label="类型" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.merchantType === 'pay' ? 'primary' : 'success'" size="small">
              {{ row.merchantType === 'pay' ? '代收' : '代付' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="USDT" min-width="100" align="right">
          <template #default="{ row }">{{ displayUsdtRechargeUsdt(row.usdtAmount) }}</template>
        </el-table-column>
        <el-table-column min-width="100" align="right">
          <template #header>
            <span>实际汇率</span>
            <el-tooltip content="已含所有上浮，为商户实际成交汇率" placement="top">
              <el-icon style="margin-left: 4px; vertical-align: middle; color: #94a3b8"><QuestionFilled /></el-icon>
            </el-tooltip>
          </template>
          <template #default="{ row }">{{ displayUsdtRechargeRate(row.effectiveRate) }}</template>
        </el-table-column>
        <el-table-column label="上分CNY" min-width="100" align="right">
          <template #default="{ row }">
            <span v-if="row.cnyAmount != null" class="amount-green">¥{{ displayUsdtRechargeCny(row.cnyAmount) }}</span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="业务类型" width="90" align="center">
          <template #default="{ row }">{{ usdtPurposeLabel(row.purpose) }}</template>
        </el-table-column>
        <el-table-column label="还款方式" width="90" align="center">
          <template #default="{ row }">{{ repayMethodLabel(row.repayMethod) }}</template>
        </el-table-column>
        <el-table-column label="收款地址" min-width="300">
          <template #default="{ row }">
            <div v-if="row.usdtWalletAddress" class="wallet-cell">
              <span class="wallet-text">{{ row.usdtWalletAddress }}</span>
              <el-button text type="primary" size="small" @click="copyAddress(row.usdtWalletAddress)">复制</el-button>
            </div>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="120" align="center">
          <template #default="{ row }">
            <el-tag :type="statusTagType(row.status)" size="small">{{ statusLabel(row.status, row) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column v-if="canSubmit" label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="canSubmitTransferUsdt(row)"
              text
              type="primary"
              size="small"
              @click="openTransfer(row)"
            >完成转账</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <!-- 提交申请 -->
    <el-dialog v-model="applyVisible" :title="applyDialogTitle" width="460px" destroy-on-close>
      <el-form ref="applyFormRef" :model="applyForm" :rules="applyRules" label-width="110px">
        <el-form-item label="业务类型">
          <el-radio-group v-model="applyForm.purpose">
            <el-radio value="recharge">充值上分</el-radio>
            <el-radio value="repay_prepay">还预付款</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="applyForm.purpose === 'repay_prepay'" label="还款方式">
          <el-radio-group v-model="applyForm.repayMethod">
            <el-radio value="usdt">还 U（转账）</el-radio>
            <el-radio value="cny">还 CNY（扣余额）</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-alert
          v-if="applyForm.purpose === 'repay_prepay' && currentPrepayDebt > 0"
          type="info"
          :closable="false"
          show-icon
          class="debt-alert"
        >
          当前 USDT 欠款：{{ formatBackendUsdt(currentPrepayDebt) }}
          <template v-if="applyForm.repayMethod === 'cny'">
            ，可用余额 ¥{{ formatBackendCny(currentBalance) }}
          </template>
        </el-alert>
        <el-form-item label="账户" prop="merchantType">
          <el-select v-model="applyForm.merchantType" style="width: 100%">
            <el-option v-if="self?.payMerchantId" label="代收" value="pay" />
            <el-option v-if="self?.withdrawMerchantId" label="代付" value="withdraw" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="applyForm.purpose === 'recharge'" label="填写方式">
          <el-radio-group v-model="applyMode">
            <el-radio value="usdt">USDT 数量</el-radio>
            <el-radio value="cny">期望上分 CNY</el-radio>
          </el-radio-group>
        </el-form-item>
        <template v-if="applyForm.purpose === 'repay_prepay'">
          <el-form-item v-if="applyForm.repayMethod === 'usdt'" label="USDT 数量" prop="usdtAmount">
            <el-input v-model="applyForm.usdtAmount" placeholder="如 50" />
          </el-form-item>
          <el-form-item v-else label="还款金额 CNY" prop="cnyAmount">
            <el-input v-model="applyForm.cnyAmount" placeholder="如 13800">
              <template #prefix>¥</template>
            </el-input>
          </el-form-item>
        </template>
        <template v-else>
          <el-form-item v-if="applyMode === 'usdt'" label="USDT 数量" prop="usdtAmount">
            <el-input v-model="applyForm.usdtAmount" placeholder="如 100" />
          </el-form-item>
          <el-form-item v-else label="期望上分 CNY" prop="cnyAmount">
            <el-input v-model="applyForm.cnyAmount" placeholder="如 710">
              <template #prefix>¥</template>
            </el-input>
          </el-form-item>
        </template>
        <el-form-item label="备注">
          <el-input v-model="applyForm.note" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="applyVisible = false">取消</el-button>
        <el-button type="primary" :loading="applySaving" @click="submitApply">提交</el-button>
      </template>
    </el-dialog>

    <!-- 提交转账凭证 -->
    <el-dialog v-model="transferVisible" title="完成转账" width="460px" destroy-on-close>
      <p class="dialog-hint">单号：{{ currentOrder?.platformOrderNo }}</p>
      <p v-if="currentOrder?.usdtWalletAddress" class="wallet-hint">
        收款地址：<code>{{ currentOrder.usdtWalletAddress }}</code>
      </p>
      <p v-if="currentOrder?.cnyAmount != null && currentOrder?.effectiveRate" class="dialog-hint">
        应转 USDT：{{ displayUsdtRechargeUsdt(currentOrder.usdtAmount) }}，
        实际汇率 {{ displayUsdtRechargeRate(currentOrder.effectiveRate) }}（已含上浮），
        预计到账 ¥{{ displayUsdtRechargeCny(currentOrder.cnyAmount) }}
      </p>
      <p v-else-if="currentOrder?.usdtAmount != null" class="dialog-hint">
        应转 USDT：{{ displayUsdtRechargeUsdt(currentOrder.usdtAmount) }}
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
import { dateRangeShortcuts, toEndOfDay } from '@/utils/date'
import {
  parsePositiveDecimal,
  validateOptionalHttpUrl,
  warnUnexpectedUsdtStatus,
  isUsdtRechargeStatus,
  isMerchantType,
  canSubmitTransferUsdt,
  usdtPurposeLabel,
  repayMethodLabel,
  expectedStatusAfterMerchantCreate,
  merchantUsdtApplySuccessMessage,
  displayUsdtRechargeUsdt,
  displayUsdtRechargeRate,
  displayUsdtRechargeCny,
} from '@/utils/financeValidation'
import { formatBackendCny, formatBackendUsdt } from '@/utils/amountFormat'
import type { MerchantUsdtRechargeOrder, MerchantUsdtRechargeQuery, MerchantSelf } from '@/types'

const authStore = useAuthStore()
const canView = computed(() => authStore.hasPermission('merchant.usdt_recharge.view'))
const canSubmit = computed(() => authStore.hasPermission('merchant.usdt_recharge.submit'))

const STATUS_MAP: Record<string, string> = {
  pending_rate: '待设置汇率',
  pending_transfer: '待转账',
  pending_confirm: '待确认上分',
  completed: '已完成',
  cancelled: '已取消',
}

function statusLabel(s: string, row?: MerchantUsdtRechargeOrder) {
  if (s === 'pending_confirm' && row?.purpose === 'repay_prepay') return '待确认还款'
  return STATUS_MAP[s] ?? s
}

const applyDialogTitle = computed(() =>
  applyForm.purpose === 'repay_prepay' ? '提交还预付款申请' : '提交 U 充值申请',
)

function getPrepayDebt(type: 'pay' | 'withdraw') {
  if (type === 'pay') return self.value?.payPrepayUsdt ?? 0
  return self.value?.withdrawPrepayUsdt ?? 0
}

function getBalance(type: 'pay' | 'withdraw') {
  if (type === 'pay') return self.value?.payBalance ?? 0
  return self.value?.withdrawBalance ?? 0
}

const currentPrepayDebt = computed(() => getPrepayDebt(applyForm.merchantType))
const currentBalance = computed(() => getBalance(applyForm.merchantType))
function statusTagType(s: string) {
  if (s === 'completed') return 'success'
  if (s === 'cancelled') return 'info'
  if (s === 'pending_transfer') return 'warning'
  return ''
}

const self = ref<MerchantSelf | null>(null)
const loading = ref(false)
const list = ref<MerchantUsdtRechargeOrder[]>([])
const total = ref(0)
const dateRange = ref<[string, string] | null>(null)
const query = reactive<MerchantUsdtRechargeQuery>({ pageNumber: 1, pageSize: 20 })

function buildParams(): MerchantUsdtRechargeQuery {
  const p: MerchantUsdtRechargeQuery = { ...query }
  if (!p.platformOrderNo) delete p.platformOrderNo
  if (!p.merchantType) delete p.merchantType
  if (!p.status) delete p.status
  else if (!isUsdtRechargeStatus(p.status)) delete p.status
  if (!p.purpose) delete p.purpose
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
  if (!canView.value) return
  loading.value = true
  try {
    const res = await merchantPortalApi.getUsdtRechargeList(buildParams())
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
  Object.assign(query, { pageNumber: 1, pageSize: 20, platformOrderNo: '', merchantType: '', status: '', purpose: '' })
  dateRange.value = null
  loadData()
}
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

// 申请
const applyVisible = ref(false)
const applySaving = ref(false)
const applyMode = ref<'usdt' | 'cny'>('usdt')
const applyFormRef = ref<FormInstance>()
const applyForm = reactive({
  merchantType: 'pay' as 'pay' | 'withdraw',
  purpose: 'recharge' as 'recharge' | 'repay_prepay',
  repayMethod: 'usdt' as 'usdt' | 'cny',
  usdtAmount: '',
  cnyAmount: '',
  note: '',
})

const applyAmountMode = computed<'usdt' | 'cny'>(() => {
  if (applyForm.purpose === 'repay_prepay') {
    return applyForm.repayMethod === 'cny' ? 'cny' : 'usdt'
  }
  return applyMode.value
})

watch(() => applyForm.purpose, (purpose) => {
  if (purpose === 'recharge') {
    applyForm.repayMethod = 'usdt'
  } else {
    applyForm.usdtAmount = ''
    applyForm.cnyAmount = ''
  }
  applyFormRef.value?.clearValidate(['usdtAmount', 'cnyAmount'])
})

watch(() => applyForm.repayMethod, () => {
  if (applyForm.purpose !== 'repay_prepay') return
  applyForm.usdtAmount = ''
  applyForm.cnyAmount = ''
  applyFormRef.value?.clearValidate(['usdtAmount', 'cnyAmount'])
})

watch(applyMode, (mode) => {
  if (applyForm.purpose !== 'recharge') return
  if (mode === 'usdt') applyForm.cnyAmount = ''
  else applyForm.usdtAmount = ''
  applyFormRef.value?.clearValidate(['usdtAmount', 'cnyAmount'])
})

const applyRules = computed<FormRules>(() => ({
  merchantType: [{
    required: true,
    validator: (_r, v: string, cb) => {
      if (!isMerchantType(v)) { cb(new Error('请选择上分账户')); return }
      if (v === 'pay' && !self.value?.payMerchantId) { cb(new Error('当前商户未绑定代收账户')); return }
      if (v === 'withdraw' && !self.value?.withdrawMerchantId) { cb(new Error('当前商户未绑定代付账户')); return }
      cb()
    },
    trigger: 'change',
  }],
  usdtAmount: applyAmountMode.value === 'usdt' ? [{
    validator: (_r, v: string, cb) => {
      if (applyForm.purpose === 'recharge' && applyForm.cnyAmount.trim()) {
        cb(new Error('USDT 与 CNY 金额只能填写一项'))
        return
      }
      const r = parsePositiveDecimal(v ?? '', 'USDT 数量')
      cb(r.ok ? undefined : new Error(r.message))
    },
    trigger: 'blur',
  }] : [],
  cnyAmount: applyAmountMode.value === 'cny' ? [{
    validator: (_r, v: string, cb) => {
      if (applyForm.purpose === 'recharge' && applyForm.usdtAmount.trim()) {
        cb(new Error('USDT 与 CNY 金额只能填写一项'))
        return
      }
      const label = applyForm.purpose === 'repay_prepay' ? '还款金额 CNY' : '期望上分 CNY'
      const r = parsePositiveDecimal(v ?? '', label)
      cb(r.ok ? undefined : new Error(r.message))
    },
    trigger: 'blur',
  }] : [],
}))

function openApply() {
  if (!self.value?.payMerchantId && !self.value?.withdrawMerchantId) {
    ElMessage.warning('当前账号未绑定代收或代付商户')
    return
  }
  applyMode.value = 'usdt'
  const defaultType = self.value?.payMerchantId ? 'pay' : 'withdraw'
  Object.assign(applyForm, {
    merchantType: defaultType,
    purpose: 'recharge',
    repayMethod: 'usdt',
    usdtAmount: '',
    cnyAmount: '',
    note: '',
  })
  applyVisible.value = true
}

function validateRepayAmount(parsedValue: number, mode: 'usdt' | 'cny'): boolean {
  const debt = getPrepayDebt(applyForm.merchantType)
  if (debt <= 0) {
    ElMessage.warning('当前账户无 USDT 欠款，无需还预付款')
    return false
  }
  if (mode === 'usdt') {
    if (parsedValue > debt + 1e-6) {
      ElMessage.warning(`还款 USDT 不能超过当前欠款 ${formatBackendUsdt(debt)}`)
      return false
    }
  } else {
    const balance = getBalance(applyForm.merchantType)
    if (parsedValue > balance + 1e-6) {
      ElMessage.warning(`扣款 CNY 不能超过可用余额 ¥${formatBackendCny(balance)}`)
      return false
    }
  }
  return true
}

async function submitApply() {
  const valid = await applyFormRef.value?.validate().catch(() => false)
  if (!valid) return
  const mode = applyAmountMode.value
  const amountField = mode === 'usdt' ? 'usdtAmount' : 'cnyAmount'
  const amountLabel = mode === 'usdt'
    ? 'USDT 数量'
    : (applyForm.purpose === 'repay_prepay' ? '还款金额 CNY' : '期望上分 CNY')
  const parsed = parsePositiveDecimal(applyForm[amountField], amountLabel)
  if (!parsed.ok) {
    ElMessage.warning(parsed.message)
    return
  }
  if (applyForm.purpose === 'recharge') {
    if (mode === 'usdt' && applyForm.cnyAmount.trim()) {
      ElMessage.warning('USDT 与 CNY 金额只能填写一项')
      return
    }
    if (mode === 'cny' && applyForm.usdtAmount.trim()) {
      ElMessage.warning('USDT 与 CNY 金额只能填写一项')
      return
    }
  }
  if (applyForm.purpose === 'repay_prepay' && !validateRepayAmount(Number(parsed.value), mode)) return
  applySaving.value = true
  try {
    const payload = {
      merchantType: applyForm.merchantType,
      note: applyForm.note.trim() || undefined,
      ...(applyForm.purpose === 'repay_prepay'
        ? { purpose: 'repay_prepay' as const, repayMethod: applyForm.repayMethod }
        : {}),
      ...(mode === 'usdt'
        ? { usdtAmount: parsed.value }
        : { cnyAmount: parsed.value }),
    }
    const order = await merchantPortalApi.createUsdtRecharge(payload)
    warnUnexpectedUsdtStatus(order.status, expectedStatusAfterMerchantCreate(applyForm), '提交申请')
    ElMessage.success(merchantUsdtApplySuccessMessage(applyForm))
    applyVisible.value = false
    loadData()
  } finally {
    applySaving.value = false
  }
}

// 提交凭证
const transferVisible = ref(false)
const transferSaving = ref(false)
const currentOrder = ref<MerchantUsdtRechargeOrder | null>(null)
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

function openTransfer(row: MerchantUsdtRechargeOrder) {
  if (!canSubmitTransferUsdt(row)) {
    ElMessage.warning('当前状态不可确认转账')
    return
  }
  currentOrder.value = row
  transferForm.receiptUrl = ''
  transferVisible.value = true
}

async function submitTransfer() {
  if (!currentOrder.value || !canSubmitTransferUsdt(currentOrder.value)) return
  const valid = await transferFormRef.value?.validate().catch(() => false)
  if (!valid) return
  transferSaving.value = true
  try {
    const payload = transferForm.receiptUrl.trim()
      ? { receiptUrl: transferForm.receiptUrl.trim() }
      : undefined
    const order = await merchantPortalApi.submitUsdtTransfer(currentOrder.value.platformOrderNo, payload)
    warnUnexpectedUsdtStatus(order.status, 'pending_confirm', '完成转账')
    const isRepay = currentOrder.value.purpose === 'repay_prepay'
    ElMessage.success(isRepay ? '已提交，等待租户确认还款' : '已提交，等待租户确认上分')
    transferVisible.value = false
    loadData()
  } finally {
    transferSaving.value = false
  }
}

async function copyAddress(address: string) {
  try {
    await navigator.clipboard.writeText(address)
    ElMessage.success('地址已复制')
  } catch {
    ElMessage.error('复制失败')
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
.amount-green { color: #059669; font-weight: 600; }
.dialog-hint { font-size: 13px; color: #64748b; margin: 0 0 12px; }
.wallet-hint { font-size: 13px; margin: 0 0 12px; word-break: break-all; }
.wallet-hint code { background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 12px; }
.wallet-cell {
  display: flex;
  align-items: flex-start;
  gap: 4px;
}
.wallet-text {
  flex: 1;
  min-width: 0;
  font-family: 'Courier New', monospace;
  font-size: 12px;
  line-height: 1.5;
  word-break: break-all;
  white-space: normal;
}
.debt-alert { margin-bottom: 12px; }
</style>
