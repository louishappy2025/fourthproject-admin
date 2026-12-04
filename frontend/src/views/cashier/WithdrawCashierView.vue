<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>收银台(代付)</h2>
    </div>

    <div class="table-card cashier-card">
      <el-alert v-if="testOrder" type="warning" show-icon :closable="false" class="hint-alert">
        当前为<strong>测试单</strong>，提交后不会真实出款。
      </el-alert>

      <div class="cashier-header">
        <el-form label-width="80px" class="header-form" inline>
          <el-form-item label="代付商户" class="merchant-item">
            <el-select
              v-model="merchantId"
              filterable
              placeholder="请选择商户"
              :loading="loadingMerchants"
            >
              <el-option
                v-for="m in merchants"
                :key="m.id"
                :label="`${m.merchantName}（${m.account}）`"
                :value="m.id"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="测试单">
            <el-switch v-model="testOrder" />
          </el-form-item>
        </el-form>
      </div>

      <div class="batch-toolbar">
        <el-button type="primary" plain :icon="Plus" @click="addRow">添加一行</el-button>
        <span class="toolbar-tip">只下一笔时保留一行即可</span>
      </div>

      <div class="table-scroll-wrap">
        <el-table
          :data="rows"
          border
          class="order-table"
          :row-class-name="rowClassName"
        >
          <el-table-column label="#" width="48" align="center" fixed="left">
            <template #default="{ $index }">{{ $index + 1 }}</template>
          </el-table-column>
          <el-table-column label="收款方式" width="148" fixed="left">
            <template #default="{ row }">
              <el-select v-model="row.paymentMethod" @change="onRowMethodChange(row)">
                <el-option v-for="opt in WITHDRAW_PAYMENT_METHOD_OPTIONS" :key="opt.value" :label="opt.label" :value="opt.value" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column :label="`金额(${moneyUnit()})`" width="140">
            <template #default="{ row }">
              <el-input-number
                v-model="row.amount"
                :min="0.01"
                :precision="2"
                :step="10"
                controls-position="right"
                style="width: 100%"
              />
            </template>
          </el-table-column>
          <el-table-column label="商户订单号" min-width="220">
            <template #default="{ row, $index }">
              <div class="order-no-cell">
                <el-input v-model="row.merchantOrderNo" placeholder="必填，商户侧唯一" />
                <el-button link type="primary" @click="genOrderNo(row, $index)">生成</el-button>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="银行名称" min-width="150">
            <template #default="{ row }">
              <el-input
                v-if="row.paymentMethod === 'bank_card'"
                v-model="row.bankName"
                placeholder="如：中国工商银行"
              />
              <span v-else class="text-muted">—</span>
            </template>
          </el-table-column>
          <el-table-column label="收款人" min-width="110">
            <template #default="{ row }">
              <el-input v-model="row.accountName" placeholder="收款人姓名" />
            </template>
          </el-table-column>
          <el-table-column label="卡号/账号" min-width="200">
            <template #default="{ row }">
              <el-input
                v-model="row.accountNo"
                :placeholder="row.paymentMethod === 'alipay' || row.paymentMethod === 'alipay_qr' ? '支付宝账号' : '银行卡号'"
              />
            </template>
          </el-table-column>
          <el-table-column label="支行/付款码" min-width="180">
            <template #default="{ row }">
              <el-input
                v-if="row.paymentMethod === 'bank_card'"
                v-model="row.subbranch"
                placeholder="选填"
              />
              <el-input
                v-else-if="row.paymentMethod === 'alipay_qr'"
                v-model="row.subbranch"
                placeholder="支付宝付款码链接"
              />
              <span v-else class="text-muted">—</span>
            </template>
          </el-table-column>
          <el-table-column v-if="hasErrors" label="失败原因" min-width="180" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="batch-error">{{ row.errorMessage || '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="72" fixed="right" align="center">
            <template #default="{ $index }">
              <el-button
                link
                type="danger"
                :disabled="rows.length <= 1"
                @click="removeRow($index)"
              >删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <div v-if="rows.length > 1" class="amount-summary">
        <span class="amount-summary-label">金额合计</span>
        <span class="amount-summary-value">{{ formatCalcCnyYuanOrDash(totalAmount) }}</span>
        <span class="amount-summary-meta">共 {{ rows.length }} 笔</span>
      </div>

      <div class="batch-actions">
        <el-button type="primary" size="large" :loading="submitting" @click="submit">提交下单</el-button>
        <el-button size="large" @click="reset">重置</el-button>
      </div>

      <div v-if="results.length" class="result-box">
        <div class="result-title">下单结果</div>
        <div
          v-for="r in results"
          :key="r.index"
          class="result-row"
          :class="{ 'result-row--failed': !r.success }"
        >
          <span class="k">第 {{ r.index + 1 }} 笔</span>
          <span class="v">
            <template v-if="r.success">
              成功 · {{ r.platformOrderNo }} · {{ formatCnyYuan(r.amount) }}
            </template>
            <template v-else>{{ r.errorMessage || '失败' }}</template>
          </span>
        </div>
      </div>
    </div>

    <el-dialog
      v-model="confirmVisible"
      title="确认提交"
      width="420px"
      :close-on-click-modal="false"
      destroy-on-close
      @closed="googleCode = ''"
    >
      <div class="confirm-summary">
        <span>共 <b>{{ rows.length }}</b> 笔</span>
        <span v-if="rows.length > 1">，合计 <b class="confirm-amount">{{ formatCalcCnyYuanOrDash(totalAmount) }}</b></span>
      </div>
      <el-form label-width="96px" @submit.prevent="confirmSubmit">
        <el-form-item label="谷歌验证码">
          <el-input
            v-model="googleCode"
            placeholder="请输入 6 位验证码（选填）"
            maxlength="6"
            clearable
            @keyup.enter="confirmSubmit"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="confirmVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="confirmSubmit">确认提交</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { withdrawApi } from '@/api/withdraw'
import { withdrawMerchantApi } from '@/api/merchant'
import { WITHDRAW_PAYMENT_METHOD_OPTIONS } from '@/utils/product'
import { formatCalcCnyYuanOrDash, formatCnyYuan } from '@/utils/amountFormat'
import { moneyUnit } from '@/utils/settlement'
import type {
  MerchantOption,
  PaymentMethod,
  CashierBatchItemResult,
  WithdrawCashierCreateRequest,
} from '@/types'

const loadingMerchants = ref(false)
const submitting = ref(false)
const merchants = ref<MerchantOption[]>([])

interface OrderRow {
  paymentMethod: PaymentMethod
  amount: number
  merchantOrderNo: string
  bankName: string
  accountName: string
  accountNo: string
  subbranch: string
  cardType: string
  errorMessage?: string
}

const merchantId = ref<number | undefined>(undefined)
const testOrder = ref(false)
const confirmVisible = ref(false)
const googleCode = ref('')
const rows = ref<OrderRow[]>([])
const results = ref<CashierBatchItemResult[]>([])

const hasErrors = computed(() => rows.value.some((r) => !!r.errorMessage))

const totalAmount = computed(() =>
  rows.value.reduce((sum, row) => sum + (Number(row.amount) || 0), 0),
)

function defaultCardType(method: PaymentMethod): string {
  if (method === 'bank_card') return '0'
  if (method === 'alipay_qr') return '12'
  return method
}

function genOrderNo(target: { merchantOrderNo: string }, index?: number) {
  const d = new Date()
  const y = d.getFullYear()
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  const da = String(d.getDate()).padStart(2, '0')
  const suffix = index != null ? String(index + 1).padStart(2, '0') : Date.now().toString().slice(-8)
  target.merchantOrderNo = `W${y}${mo}${da}${suffix}${Date.now().toString().slice(-4)}`
}

function createEmptyRow(): OrderRow {
  const row: OrderRow = {
    paymentMethod: 'bank_card',
    amount: 100,
    merchantOrderNo: '',
    bankName: '',
    accountName: '',
    accountNo: '',
    subbranch: '',
    cardType: '0',
  }
  genOrderNo(row)
  return row
}

function addRow() {
  rows.value.push(createEmptyRow())
}

function removeRow(index: number) {
  if (rows.value.length <= 1) return
  rows.value.splice(index, 1)
}

function onRowMethodChange(row: OrderRow) {
  row.cardType = defaultCardType(row.paymentMethod)
  if (row.paymentMethod === 'alipay_qr') {
    row.bankName = ''
    return
  }
  if (row.paymentMethod !== 'bank_card') {
    row.bankName = ''
    row.subbranch = ''
  }
}

function rowClassName({ row }: { row: OrderRow }) {
  return row.errorMessage ? 'batch-row--failed' : ''
}

async function loadOptions() {
  loadingMerchants.value = true
  try {
    merchants.value = await withdrawMerchantApi.getOptions() || []
  } finally {
    loadingMerchants.value = false
  }
}

function validateRow(row: OrderRow, index: number): string | null {
  if (!row.merchantOrderNo.trim()) {
    return `第 ${index + 1} 行：商户订单号不能为空`
  }
  if (row.paymentMethod === 'bank_card' && !row.bankName.trim()) {
    return `第 ${index + 1} 行：银行卡出款须填写银行名称`
  }
  if (row.paymentMethod === 'alipay_qr' && !row.subbranch.trim()) {
    return `第 ${index + 1} 行：请填写支付宝付款码链接`
  }
  if (!row.accountName.trim()) {
    return `第 ${index + 1} 行：收款人不能为空`
  }
  if (!row.accountNo.trim()) {
    return `第 ${index + 1} 行：卡号/账号不能为空`
  }
  if (row.amount == null || row.amount <= 0) {
    return `第 ${index + 1} 行：金额须大于 0`
  }
  return null
}

function applyResults(batchResults: CashierBatchItemResult[]) {
  rows.value.forEach((row) => {
    row.errorMessage = undefined
  })
  for (const r of batchResults) {
    const row = rows.value[r.index]
    if (row && !r.success) {
      row.errorMessage = r.errorMessage || '下单失败'
    }
  }
  results.value = batchResults
}

async function submit() {
  if (merchantId.value == null) {
    ElMessage.warning('请选择代付商户')
    return
  }
  if (rows.value.length === 0) {
    ElMessage.warning('请至少添加一行')
    return
  }

  rows.value.forEach((row) => {
    row.errorMessage = undefined
  })
  results.value = []

  for (let i = 0; i < rows.value.length; i++) {
    const err = validateRow(rows.value[i], i)
    if (err) {
      ElMessage.warning(err)
      return
    }
  }

  googleCode.value = ''
  confirmVisible.value = true
}

function buildSubmitPayload(): Parameters<typeof withdrawApi.cashierBatch>[0] {
  const items: WithdrawCashierCreateRequest[] = rows.value.map((row) => {
    const item: WithdrawCashierCreateRequest = {
      merchantId: merchantId.value!,
      paymentMethod: row.paymentMethod,
      amount: row.amount,
      merchantOrderNo: row.merchantOrderNo.trim(),
      testOrder: testOrder.value,
      accountName: row.accountName.trim(),
      accountNo: row.accountNo.trim(),
    }
    if (row.bankName.trim()) item.bankName = row.bankName.trim()
    if (row.subbranch.trim()) item.subbranch = row.subbranch.trim()
    const cardType = row.cardType.trim() || defaultCardType(row.paymentMethod)
    if (cardType) item.cardType = cardType
    return item
  })

  const payload: Parameters<typeof withdrawApi.cashierBatch>[0] = { items }
  const code = googleCode.value.trim()
  if (code) payload.googleCode = code
  return payload
}

async function confirmSubmit() {
  submitting.value = true
  try {
    const res = await withdrawApi.cashierBatch(buildSubmitPayload())
    applyResults(res.results ?? [])
    const okCount = (res.results ?? []).filter((r) => r.success).length
    const failCount = (res.results ?? []).length - okCount
    if (failCount === 0) {
      ElMessage.success(`全部下单成功，共 ${okCount} 笔`)
      confirmVisible.value = false
    } else if (okCount > 0) {
      ElMessage.warning(`成功 ${okCount} 笔，失败 ${failCount} 笔`)
      confirmVisible.value = false
    } else {
      ElMessage.error('全部下单失败')
    }
  } finally {
    submitting.value = false
  }
}

function reset() {
  merchantId.value = undefined
  testOrder.value = false
  confirmVisible.value = false
  googleCode.value = ''
  rows.value = [createEmptyRow()]
  results.value = []
}

onMounted(() => {
  loadOptions()
  if (rows.value.length === 0) rows.value = [createEmptyRow()]
})
</script>

<style scoped>
.cashier-card {
  padding: 20px 24px;
}
.hint-alert {
  margin-bottom: 16px;
}
.cashier-header {
  margin-bottom: 4px;
}
.header-form {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 24px;
}
.header-form :deep(.el-form-item) {
  margin-bottom: 12px;
  margin-right: 0;
}
.merchant-item :deep(.el-select) {
  width: 360px;
}
.batch-toolbar {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}
.toolbar-tip {
  font-size: 13px;
  color: #334155;
}
.amount-summary {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin: -8px 0 16px;
  padding: 10px 14px;
  border-radius: 8px;
  background: rgba(59, 130, 246, 0.08);
  border: 1px solid rgba(59, 130, 246, 0.18);
}
.amount-summary-label {
  font-size: 13px;
  color: #334155;
}
.amount-summary-value {
  font-size: 18px;
  font-weight: 700;
  color: #34d399;
}
.amount-summary-meta {
  font-size: 13px;
  color: #334155;
}
.confirm-summary {
  margin-bottom: 16px;
  font-size: 14px;
  color: #334155;
  line-height: 1.6;
}
.confirm-amount {
  color: #34d399;
}
.table-scroll-wrap {
  width: 100%;
  overflow-x: auto;
  margin-bottom: 20px;
}
.order-table {
  min-width: 1100px;
}
.order-table :deep(.el-input),
.order-table :deep(.el-input-number) {
  width: 100%;
}
.order-no-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}
.order-no-cell .el-input {
  flex: 1;
  min-width: 0;
}
.batch-actions {
  display: flex;
  gap: 12px;
}
.batch-error {
  color: #f87171;
  font-size: 13px;
}
.text-muted {
  color: #334155;
}
.result-box {
  margin-top: 24px;
  padding: 16px 20px;
  border-radius: 8px;
  border: 1px solid rgba(251, 191, 36, 0.2);
  background: rgba(30, 41, 59, 0.5);
}
.result-title {
  font-weight: 600;
  color: #334155;
  margin-bottom: 12px;
}
.result-row {
  display: flex;
  gap: 12px;
  margin-bottom: 8px;
  font-size: 14px;
  line-height: 1.5;
}
.result-row--failed .v {
  color: #f87171;
}
.result-row .k {
  color: #334155;
  width: 72px;
  flex-shrink: 0;
}
.result-row .v {
  color: #e2e8f0;
  word-break: break-all;
}
:deep(.batch-row--failed td) {
  background-color: rgba(248, 113, 113, 0.08) !important;
}
</style>
