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
        <el-table-column :label="`上分${moneyUnit()}`" min-width="100" align="right">
          <template #default="{ row }">
            <span v-if="row.cnyAmount != null" class="amount-green">{{ displayUsdtRechargeCny(row.cnyAmount) }}</span>
            <span v-else>-</span>
          </template>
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
            <el-tag :type="statusTagType(row.status)" size="small">{{ statusLabel(row.status) }}</el-tag>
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

    <el-dialog v-model="applyVisible" title="提交 U 充值申请" width="460px" destroy-on-close>
      <el-form ref="applyFormRef" :model="applyForm" :rules="applyRules" label-width="110px">
        <el-form-item label="账户" prop="merchantType">
          <el-select v-model="applyForm.merchantType" style="width: 100%">
            <el-option v-if="self?.payMerchantId" label="代收" value="pay" />
            <el-option v-if="self?.withdrawMerchantId" label="代付" value="withdraw" />
          </el-select>
        </el-form-item>
        <el-form-item label="填写方式">
          <el-radio-group v-model="applyMode">
            <el-radio value="usdt">USDT 数量</el-radio>
            <el-radio value="cny">期望上分{{ moneyUnit() }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="applyMode === 'usdt'" label="USDT 数量" prop="usdtAmount">
          <el-input v-model="applyForm.usdtAmount" placeholder="如 100" />
        </el-form-item>
        <el-form-item v-else :label="`期望上分${moneyUnit()}`" prop="cnyAmount">
          <el-input v-model="applyForm.cnyAmount" placeholder="如 710">
            <template #prefix>{{ moneyAdornment() }}</template>
          </el-input>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="applyForm.note" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="applyVisible = false">取消</el-button>
        <el-button type="primary" :loading="applySaving" @click="submitApply">提交</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="transferVisible" title="完成转账" width="460px" destroy-on-close>
      <p class="dialog-hint">单号：{{ currentOrder?.platformOrderNo }}</p>
      <p v-if="currentOrder?.usdtWalletAddress" class="wallet-hint">
        收款地址：<span class="mono-text">{{ currentOrder.usdtWalletAddress }}</span>
      </p>
      <p v-if="currentOrder?.cnyAmount != null && currentOrder?.effectiveRate" class="dialog-hint">
        应转 USDT：{{ displayUsdtRechargeUsdt(currentOrder.usdtAmount) }}，
        实际汇率 {{ displayUsdtRechargeRate(currentOrder.effectiveRate) }}（已含上浮），
        预计到账 {{ displayUsdtRechargeCny(currentOrder.cnyAmount) }}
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
import { dateTimeValueFormat, dateTimeDisplayFormat, dateRangeShortcuts, defaultDateRangeTime, normalizeRangeStart, normalizeRangeEnd } from '@/utils/date'
import {
  parsePositiveDecimal,
  validateOptionalHttpUrl,
  warnUnexpectedUsdtStatus,
  isUsdtRechargeStatus,
  isMerchantType,
  canSubmitTransferUsdt,
  expectedStatusAfterMerchantCreate,
  merchantUsdtApplySuccessMessage,
  displayUsdtRechargeUsdt,
  displayUsdtRechargeRate,
  displayUsdtRechargeCny,
} from '@/utils/financeValidation'
import { moneyAdornment, moneyUnit } from '@/utils/settlement'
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

function statusLabel(s: string) {
  return STATUS_MAP[s] ?? s
}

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
  if (dateRange.value?.[0] && dateRange.value?.[1]) {
    p.startAt = normalizeRangeStart(dateRange.value[0])
    p.endAt = normalizeRangeEnd(dateRange.value[1])
  }
  return p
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
  Object.assign(query, { pageNumber: 1, pageSize: 20, platformOrderNo: '', merchantType: '', status: '' })
  dateRange.value = null
  loadData()
}
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

const applyVisible = ref(false)
const applySaving = ref(false)
const applyMode = ref<'usdt' | 'cny'>('usdt')
const applyFormRef = ref<FormInstance>()
const applyForm = reactive({
  merchantType: 'pay' as 'pay' | 'withdraw',
  usdtAmount: '',
  cnyAmount: '',
  note: '',
})

watch(applyMode, (mode) => {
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
  usdtAmount: applyMode.value === 'usdt' ? [{
    validator: (_r, v: string, cb) => {
      if (applyForm.cnyAmount.trim()) {
        cb(new Error(`USDT 与${moneyUnit()}金额只能填写一项`))
        return
      }
      const r = parsePositiveDecimal(v ?? '', 'USDT 数量')
      cb(r.ok ? undefined : new Error(r.message))
    },
    trigger: 'blur',
  }] : [],
  cnyAmount: applyMode.value === 'cny' ? [{
    validator: (_r, v: string, cb) => {
      if (applyForm.usdtAmount.trim()) {
        cb(new Error(`USDT 与${moneyUnit()}金额只能填写一项`))
        return
      }
      const r = parsePositiveDecimal(v ?? '', `期望上分${moneyUnit()}`)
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
    usdtAmount: '',
    cnyAmount: '',
    note: '',
  })
  applyVisible.value = true
}

async function submitApply() {
  const valid = await applyFormRef.value?.validate().catch(() => false)
  if (!valid) return
  const mode = applyMode.value
  const amountField = mode === 'usdt' ? 'usdtAmount' : 'cnyAmount'
  const amountLabel = mode === 'usdt' ? 'USDT 数量' : `期望上分${moneyUnit()}`
  const parsed = parsePositiveDecimal(applyForm[amountField], amountLabel)
  if (!parsed.ok) {
    ElMessage.warning(parsed.message)
    return
  }
  if (mode === 'usdt' && applyForm.cnyAmount.trim()) {
    ElMessage.warning(`USDT 与${moneyUnit()}金额只能填写一项`)
    return
  }
  if (mode === 'cny' && applyForm.usdtAmount.trim()) {
    ElMessage.warning(`USDT 与${moneyUnit()}金额只能填写一项`)
    return
  }
  applySaving.value = true
  try {
    const payload = {
      merchantType: applyForm.merchantType,
      note: applyForm.note.trim() || undefined,
      ...(mode === 'usdt'
        ? { usdtAmount: parsed.value }
        : { cnyAmount: parsed.value }),
    }
    const order = await merchantPortalApi.createUsdtRecharge(payload)
    warnUnexpectedUsdtStatus(order.status, expectedStatusAfterMerchantCreate(), '提交申请')
    ElMessage.success(merchantUsdtApplySuccessMessage())
    applyVisible.value = false
    loadData()
  } finally {
    applySaving.value = false
  }
}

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
    ElMessage.success('已提交，等待后台确认上分')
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
.dialog-hint { font-size: 13px; color: #334155; margin: 0 0 12px; }
.wallet-hint { font-size: 13px; margin: 0 0 12px; word-break: break-all; }
.wallet-hint .mono-text { font-family: ui-monospace, 'Courier New', monospace; font-size: 12px; color: #334155; }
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
</style>
