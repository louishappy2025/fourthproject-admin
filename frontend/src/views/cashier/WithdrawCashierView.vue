<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>收银台(代付)</h2>
    </div>

    <div class="table-card cashier-card">
      <el-alert type="info" show-icon :closable="false" class="hint-alert">
        租户端选择<strong>收款方式</strong>（<code>paymentMethod</code>），提交至 <code>/api/withdraw/cashier/batch</code>；只下一笔时保留一行即可。
      </el-alert>
      <el-alert v-if="testOrder" type="warning" show-icon :closable="false" class="hint-alert">
        当前为<strong>测试单</strong>场景（已手动勾选）：提交时 <code>testOrder: true</code>。
      </el-alert>

      <el-form label-width="120px" class="cashier-form">
        <el-form-item label="代付商户">
          <el-select v-model="merchantId" filterable placeholder="请选择" style="width: 100%" :loading="loadingMerchants">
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

      <div class="batch-toolbar">
        <el-button type="primary" plain :icon="Plus" @click="addRow">添加一行</el-button>
        <el-input
          v-model="googleCode"
          placeholder="谷歌验证码（选填）"
          maxlength="6"
          clearable
          style="width: 160px"
        />
      </div>

      <el-table
        :data="rows"
        border
        size="small"
        class="batch-table"
        :row-class-name="rowClassName"
      >
        <el-table-column label="#" width="44" align="center">
          <template #default="{ $index }">{{ $index + 1 }}</template>
        </el-table-column>
        <el-table-column label="收款方式" width="108">
          <template #default="{ row }">
            <el-select v-model="row.paymentMethod" size="small" @change="onRowMethodChange(row)">
              <el-option v-for="opt in PAYMENT_METHOD_OPTIONS" :key="opt.value" :label="opt.label" :value="opt.value" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="金额(元)" width="110">
          <template #default="{ row }">
            <el-input-number v-model="row.amount" :min="0.01" :precision="2" :step="10" size="small" controls-position="right" style="width: 100%" />
          </template>
        </el-table-column>
        <el-table-column label="商户订单号" min-width="150">
          <template #default="{ row, $index }">
            <div class="row-inline">
              <el-input v-model="row.merchantOrderNo" size="small" placeholder="必填" />
              <el-button size="small" @click="genOrderNo(row, $index)">生成</el-button>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="银行名称" min-width="110">
          <template #default="{ row }">
            <el-input
              v-if="row.paymentMethod === 'bank_card'"
              v-model="row.bankName"
              size="small"
              placeholder="必填"
            />
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="户名" min-width="90">
          <template #default="{ row }">
            <el-input v-model="row.accountName" size="small" placeholder="必填" />
          </template>
        </el-table-column>
        <el-table-column label="卡号/账号" min-width="130">
          <template #default="{ row }">
            <el-input v-model="row.accountNo" size="small" placeholder="必填" />
          </template>
        </el-table-column>
        <el-table-column label="支行" min-width="100">
          <template #default="{ row }">
            <el-input v-model="row.subbranch" size="small" placeholder="可选" />
          </template>
        </el-table-column>
        <el-table-column label="卡类型" width="90">
          <template #default="{ row }">
            <el-input v-model="row.cardType" size="small" placeholder="0" />
          </template>
        </el-table-column>
        <el-table-column v-if="hasErrors" label="失败原因" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="batch-error">{{ row.errorMessage || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="56" fixed="right" align="center">
          <template #default="{ $index }">
            <el-button
              link
              type="danger"
              size="small"
              :disabled="rows.length <= 1"
              @click="removeRow($index)"
            >删</el-button>
          </template>
        </el-table-column>
      </el-table>

      <p class="batch-hint">每行可指定不同收款方式；某笔失败不中断其余笔，失败行会高亮显示。</p>

      <div class="batch-actions">
        <el-button type="primary" :loading="submitting" @click="submit">提交下单</el-button>
        <el-button @click="reset">重置</el-button>
      </div>

      <div v-if="results.length" class="result-box">
        <div class="result-title">下单结果</div>
        <div
          v-for="r in results"
          :key="r.index"
          class="result-row"
          :class="{ 'result-row--failed': !r.success }"
        >
          <span class="k">#{{ r.index + 1 }}</span>
          <span class="v">
            <template v-if="r.success">
              成功 · {{ r.platformOrderNo }} · {{ r.status }} · ¥{{ r.amount?.toFixed?.(2) ?? r.amount }}
            </template>
            <template v-else>{{ r.errorMessage || '失败' }}</template>
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { withdrawApi } from '@/api/withdraw'
import { withdrawMerchantApi } from '@/api/merchant'
import { PAYMENT_METHOD_OPTIONS } from '@/utils/product'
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
const googleCode = ref('')
const rows = ref<OrderRow[]>([])
const results = ref<CashierBatchItemResult[]>([])

const hasErrors = computed(() => rows.value.some((r) => !!r.errorMessage))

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
  if (row.paymentMethod !== 'bank_card') {
    row.bankName = ''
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
  if (!row.accountName.trim()) {
    return `第 ${index + 1} 行：户名不能为空`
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

  const items: WithdrawCashierCreateRequest[] = []
  for (let i = 0; i < rows.value.length; i++) {
    const row = rows.value[i]
    const err = validateRow(row, i)
    if (err) {
      ElMessage.warning(err)
      return
    }
    const item: WithdrawCashierCreateRequest = {
      merchantId: merchantId.value,
      paymentMethod: row.paymentMethod,
      amount: row.amount,
      merchantOrderNo: row.merchantOrderNo.trim(),
      testOrder: testOrder.value,
      accountName: row.accountName.trim(),
      accountNo: row.accountNo.trim(),
    }
    if (row.bankName.trim()) item.bankName = row.bankName.trim()
    if (row.subbranch.trim()) item.subbranch = row.subbranch.trim()
    if (row.cardType.trim()) item.cardType = row.cardType.trim()
    items.push(item)
  }

  const payload: Parameters<typeof withdrawApi.cashierBatch>[0] = { items }
  const code = googleCode.value.trim()
  if (code) payload.googleCode = code

  submitting.value = true
  try {
    const res = await withdrawApi.cashierBatch(payload)
    applyResults(res.results ?? [])
    const okCount = (res.results ?? []).filter((r) => r.success).length
    const failCount = (res.results ?? []).length - okCount
    if (failCount === 0) {
      ElMessage.success(`全部下单成功，共 ${okCount} 笔`)
    } else if (okCount > 0) {
      ElMessage.warning(`成功 ${okCount} 笔，失败 ${failCount} 笔`)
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
.cashier-card { padding: 20px; max-width: 960px; }
.hint-alert { margin-bottom: 12px; }
.cashier-form { margin-top: 8px; max-width: 720px; }
.batch-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 12px 0;
}
.batch-table { margin-bottom: 8px; }
.batch-hint { margin: 0 0 12px; font-size: 12px; color: #94a3b8; }
.batch-actions { margin-bottom: 12px; }
.batch-error { color: #f87171; font-size: 12px; }
.text-muted { color: #94a3b8; font-size: 12px; }
.row-inline { display: flex; gap: 8px; width: 100%; }
.row-inline .el-input { flex: 1; }
.result-box {
  margin-top: 24px;
  padding: 16px;
  border-radius: 8px;
  border: 1px solid rgba(251, 191, 36, 0.2);
  background: rgba(30, 41, 59, 0.5);
}
.result-title { font-weight: 600; color: #94a3b8; margin-bottom: 12px; }
.result-row { display: flex; gap: 12px; margin-bottom: 8px; font-size: 13px; }
.result-row--failed .v { color: #f87171; }
.result-row .k { color: #6b7280; width: 100px; flex-shrink: 0; }
.result-row .v { color: #e2e8f0; word-break: break-all; }
:deep(.batch-row--failed) {
  --el-table-tr-bg-color: rgba(248, 113, 113, 0.08);
}
:deep(.batch-row--failed td) {
  background-color: rgba(248, 113, 113, 0.08) !important;
}
</style>
