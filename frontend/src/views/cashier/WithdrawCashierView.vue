<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>收银台(代付)</h2>
    </div>

    <div class="table-card cashier-card">
      <el-alert type="info" show-icon :closable="false" class="hint-alert">
        租户端选择<strong>收款方式</strong>（<code>paymentMethod</code>），统一提交至 <code>/api/withdraw/cashier/batch</code>（单笔时 items 仅含一个元素）。
      </el-alert>

      <el-tabs v-model="activeTab" class="cashier-tabs">
        <el-tab-pane label="单笔下单" name="single">
          <el-alert v-if="isTestContext" type="warning" show-icon :closable="false" class="hint-alert">
            当前为<strong>测试单</strong>场景（已手动勾选）：提交时 <code>testOrder: true</code>。
          </el-alert>

          <el-form ref="formRef" :model="form" :rules="rules" label-width="120px" class="cashier-form">
            <el-form-item label="代付商户" prop="merchantId">
              <el-select v-model="form.merchantId" filterable placeholder="请选择" style="width: 100%" :loading="loadingMerchants">
                <el-option
                  v-for="m in merchants"
                  :key="m.id"
                  :label="`${m.merchantName}（${m.account}）`"
                  :value="m.id"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="收款方式" prop="paymentMethod">
              <el-select v-model="form.paymentMethod" placeholder="请选择" style="width: 100%">
                <el-option v-for="opt in PAYMENT_METHOD_OPTIONS" :key="opt.value" :label="opt.label" :value="opt.value" />
              </el-select>
            </el-form-item>
            <el-form-item label="金额(元)" prop="amount">
              <el-input-number v-model="form.amount" :min="0.01" :precision="2" :step="10" style="width: 100%" />
            </el-form-item>
            <el-form-item label="商户订单号" prop="merchantOrderNo">
              <div class="row-inline">
                <el-input v-model="form.merchantOrderNo" placeholder="必填，商户侧唯一" clearable />
                <el-button @click="genOrderNo(form)">生成</el-button>
              </div>
            </el-form-item>
            <el-form-item label="测试单">
              <el-switch v-model="form.testOrder" />
            </el-form-item>

            <el-divider content-position="left">收款信息（顶层字段）</el-divider>
            <el-form-item label="银行名称" prop="bankName">
              <el-input
                v-model="form.bankName"
                :placeholder="form.paymentMethod === 'bank_card' ? '如：中国工商银行' : '支付宝等可不填'"
                clearable
              />
            </el-form-item>
            <el-form-item label="户名" prop="accountName">
              <el-input v-model="form.accountName" placeholder="收款人姓名" clearable />
            </el-form-item>
            <el-form-item label="卡号/账号" prop="accountNo">
              <el-input v-model="form.accountNo" placeholder="银行卡号或支付宝账号" clearable />
            </el-form-item>
            <el-form-item label="支行">
              <el-input v-model="form.subbranch" placeholder="支行名称，可选" clearable />
            </el-form-item>
            <el-form-item label="卡类型">
              <el-input v-model="form.cardType" placeholder='默认 "0"（人民币借记卡）' clearable />
            </el-form-item>

            <el-divider content-position="left">extraParams（商户透传，可选）</el-divider>
            <el-form-item label="自定义 JSON">
              <el-input
                v-model="form.extraParams"
                type="textarea"
                :rows="3"
                placeholder='商户自有数据，平台原样回传，须为合法 JSON 字符串，如 {"orderId":"xxx"}'
              />
            </el-form-item>

            <el-form-item>
              <el-button type="primary" :loading="submitting" @click="submit">提交下单</el-button>
              <el-button @click="reset">重置</el-button>
            </el-form-item>
          </el-form>

          <div v-if="singleResult" class="result-box">
            <div class="result-title">下单结果</div>
            <template v-if="singleResult.success">
              <div class="result-row"><span class="k">平台订单号</span><span class="v mono">{{ singleResult.platformOrderNo }}</span></div>
              <div class="result-row"><span class="k">状态</span><span class="v">{{ singleResult.status }}</span></div>
              <div class="result-row"><span class="k">金额</span><span class="v">¥{{ singleResult.amount?.toFixed?.(2) ?? singleResult.amount }}</span></div>
              <div class="result-muted">代付场景通常无 payUrl，以订单状态与回调为准。</div>
            </template>
            <template v-else>
              <div class="result-row result-row--failed">
                <span class="k">失败原因</span>
                <span class="v">{{ singleResult.errorMessage || '下单失败' }}</span>
              </div>
            </template>
          </div>
        </el-tab-pane>

        <el-tab-pane label="批量下单" name="batch">
          <el-form label-width="120px" class="cashier-form batch-form">
            <el-form-item label="代付商户">
              <el-select v-model="batchMerchantId" filterable placeholder="请选择" style="width: 100%" :loading="loadingMerchants">
                <el-option
                  v-for="m in merchants"
                  :key="m.id"
                  :label="`${m.merchantName}（${m.account}）`"
                  :value="m.id"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="测试单">
              <el-switch v-model="batchTestOrder" />
            </el-form-item>
          </el-form>

          <div class="batch-toolbar">
            <el-button type="primary" plain :icon="Plus" @click="addBatchRow">添加一行</el-button>
            <el-input
              v-model="batchGoogleCode"
              placeholder="谷歌验证码（选填）"
              maxlength="6"
              clearable
              style="width: 160px"
            />
          </div>

          <el-table
            :data="batchRows"
            border
            size="small"
            class="batch-table"
            :row-class-name="batchRowClassName"
          >
            <el-table-column label="#" width="44" align="center">
              <template #default="{ $index }">{{ $index + 1 }}</template>
            </el-table-column>
            <el-table-column label="收款方式" width="108">
              <template #default="{ row }">
                <el-select v-model="row.paymentMethod" size="small" @change="onBatchRowMethodChange(row)">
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
            <el-table-column v-if="hasBatchErrors" label="失败原因" min-width="140" show-overflow-tooltip>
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
                  :disabled="batchRows.length <= 1"
                  @click="removeBatchRow($index)"
                >删</el-button>
              </template>
            </el-table-column>
          </el-table>

          <p class="batch-hint">每行可指定不同收款方式；某笔失败不中断其余笔，失败行会高亮显示。</p>

          <div class="batch-actions">
            <el-button type="primary" :loading="batchSubmitting" @click="submitBatch">批量提交</el-button>
            <el-button @click="resetBatch">重置</el-button>
          </div>

          <div v-if="batchResults.length" class="result-box">
            <div class="result-title">批量下单结果</div>
            <div
              v-for="r in batchResults"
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
        </el-tab-pane>
      </el-tabs>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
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

const activeTab = ref<'single' | 'batch'>('single')

const formRef = ref<FormInstance>()
const loadingMerchants = ref(false)
const submitting = ref(false)
const batchSubmitting = ref(false)
const merchants = ref<MerchantOption[]>([])

const form = reactive({
  merchantId: undefined as number | undefined,
  paymentMethod: 'bank_card' as PaymentMethod,
  amount: 100 as number,
  merchantOrderNo: '',
  testOrder: false,
  bankName: '',
  accountName: '',
  accountNo: '',
  subbranch: '',
  cardType: '0',
  extraParams: '',
})

const singleResult = ref<CashierBatchItemResult | null>(null)

interface BatchRow {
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

const batchMerchantId = ref<number | undefined>(undefined)
const batchTestOrder = ref(false)
const batchGoogleCode = ref('')
const batchRows = ref<BatchRow[]>([])
const batchResults = ref<CashierBatchItemResult[]>([])

const isTestContext = computed(() => form.testOrder)
const hasBatchErrors = computed(() => batchRows.value.some((r) => !!r.errorMessage))

const rules: FormRules = {
  merchantId: [{ required: true, message: '请选择代付商户', trigger: 'change' }],
  paymentMethod: [{ required: true, message: '请选择收款方式', trigger: 'change' }],
  amount: [{ required: true, message: '请输入金额', trigger: 'blur' }],
  merchantOrderNo: [{ required: true, message: '请输入商户订单号', trigger: 'blur' }],
  bankName: [{
    validator: (_rule, value, callback) => {
      if (form.paymentMethod === 'bank_card' && !String(value ?? '').trim()) {
        callback(new Error('银行卡出款须填写银行名称'))
      } else {
        callback()
      }
    },
    trigger: 'blur',
  }],
  accountName: [{ required: true, message: '请输入户名', trigger: 'blur' }],
  accountNo: [{ required: true, message: '请输入卡号/账号', trigger: 'blur' }],
}

watch(() => form.paymentMethod, (method) => {
  if (method !== 'bank_card') {
    form.bankName = ''
  }
  formRef.value?.clearValidate('bankName')
})

function genOrderNo(target: { merchantOrderNo: string }, index?: number) {
  const d = new Date()
  const y = d.getFullYear()
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  const da = String(d.getDate()).padStart(2, '0')
  const suffix = index != null ? String(index + 1).padStart(2, '0') : Date.now().toString().slice(-8)
  target.merchantOrderNo = `W${y}${mo}${da}${suffix}${Date.now().toString().slice(-4)}`
}

function createEmptyBatchRow(): BatchRow {
  const row: BatchRow = {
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

function addBatchRow() {
  batchRows.value.push(createEmptyBatchRow())
}

function removeBatchRow(index: number) {
  if (batchRows.value.length <= 1) return
  batchRows.value.splice(index, 1)
}

function onBatchRowMethodChange(row: BatchRow) {
  if (row.paymentMethod !== 'bank_card') {
    row.bankName = ''
  }
}

function batchRowClassName({ row }: { row: BatchRow }) {
  return row.errorMessage ? 'batch-row--failed' : ''
}

function validateExtraParams(raw: string): string | undefined {
  const trimmed = raw.trim()
  if (!trimmed) return undefined
  try {
    const o = JSON.parse(trimmed)
    if (o === null || typeof o !== 'object' || Array.isArray(o)) {
      ElMessage.error('extraParams 须为 JSON 对象')
      return undefined
    }
    return JSON.stringify(o)
  } catch {
    ElMessage.error('extraParams 不是合法 JSON')
    return undefined
  }
}

async function loadOptions() {
  loadingMerchants.value = true
  try {
    merchants.value = await withdrawMerchantApi.getOptions() || []
  } finally {
    loadingMerchants.value = false
  }
}

async function submit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  const extraParams = form.extraParams.trim() ? validateExtraParams(form.extraParams) : undefined
  if (form.extraParams.trim() && extraParams === undefined) return

  submitting.value = true
  singleResult.value = null
  try {
    const item: WithdrawCashierCreateRequest = {
      merchantId: form.merchantId!,
      paymentMethod: form.paymentMethod,
      amount: form.amount,
      merchantOrderNo: form.merchantOrderNo.trim(),
      testOrder: form.testOrder,
      accountName: form.accountName.trim(),
      accountNo: form.accountNo.trim(),
    }
    if (form.bankName.trim()) item.bankName = form.bankName.trim()
    if (form.subbranch.trim()) item.subbranch = form.subbranch.trim()
    if (form.cardType.trim()) item.cardType = form.cardType.trim()
    if (extraParams) item.extraParams = extraParams

    const res = await withdrawApi.cashierBatch({ items: [item] })
    const r = res.results?.[0]
    if (!r) {
      ElMessage.error('未收到下单结果')
      return
    }
    singleResult.value = r
    if (r.success) {
      ElMessage.success('下单成功')
    } else {
      ElMessage.error(r.errorMessage || '下单失败')
    }
  } finally {
    submitting.value = false
  }
}

function validateBatchRow(row: BatchRow, index: number): string | null {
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

function applyBatchResults(results: CashierBatchItemResult[]) {
  batchRows.value.forEach((row) => {
    row.errorMessage = undefined
  })
  for (const r of results) {
    const row = batchRows.value[r.index]
    if (row && !r.success) {
      row.errorMessage = r.errorMessage || '下单失败'
    }
  }
  batchResults.value = results
}

async function submitBatch() {
  if (batchMerchantId.value == null) {
    ElMessage.warning('请选择代付商户')
    return
  }
  if (batchRows.value.length === 0) {
    ElMessage.warning('请至少添加一行')
    return
  }

  batchRows.value.forEach((row) => {
    row.errorMessage = undefined
  })
  batchResults.value = []

  const items: WithdrawCashierCreateRequest[] = []
  for (let i = 0; i < batchRows.value.length; i++) {
    const row = batchRows.value[i]
    const err = validateBatchRow(row, i)
    if (err) {
      ElMessage.warning(err)
      return
    }
    const item: WithdrawCashierCreateRequest = {
      merchantId: batchMerchantId.value,
      paymentMethod: row.paymentMethod,
      amount: row.amount,
      merchantOrderNo: row.merchantOrderNo.trim(),
      testOrder: batchTestOrder.value,
      accountName: row.accountName.trim(),
      accountNo: row.accountNo.trim(),
    }
    if (row.bankName.trim()) item.bankName = row.bankName.trim()
    if (row.subbranch.trim()) item.subbranch = row.subbranch.trim()
    if (row.cardType.trim()) item.cardType = row.cardType.trim()
    items.push(item)
  }

  const payload: Parameters<typeof withdrawApi.cashierBatch>[0] = { items }
  const googleCode = batchGoogleCode.value.trim()
  if (googleCode) payload.googleCode = googleCode

  batchSubmitting.value = true
  try {
    const res = await withdrawApi.cashierBatch(payload)
    applyBatchResults(res.results ?? [])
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
    batchSubmitting.value = false
  }
}

function reset() {
  formRef.value?.resetFields()
  form.paymentMethod = 'bank_card'
  form.amount = 100
  form.testOrder = false
  form.bankName = ''
  form.accountName = ''
  form.accountNo = ''
  form.subbranch = ''
  form.cardType = '0'
  form.extraParams = ''
  singleResult.value = null
  genOrderNo(form)
}

function resetBatch() {
  batchMerchantId.value = undefined
  batchTestOrder.value = false
  batchGoogleCode.value = ''
  batchRows.value = [createEmptyBatchRow()]
  batchResults.value = []
}

onMounted(() => {
  loadOptions()
  if (!form.merchantOrderNo) genOrderNo(form)
  if (batchRows.value.length === 0) batchRows.value = [createEmptyBatchRow()]
})
</script>

<style scoped>
.cashier-card { padding: 20px; max-width: 960px; }
.hint-alert { margin-bottom: 12px; }
.cashier-tabs { margin-top: 4px; }
.cashier-form { margin-top: 8px; max-width: 720px; }
.batch-form { margin-bottom: 4px; }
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
.result-row .v.mono { font-family: ui-monospace, monospace; }
.result-muted { font-size: 13px; color: #6b7280; margin-top: 8px; }
:deep(.batch-row--failed) {
  --el-table-tr-bg-color: rgba(248, 113, 113, 0.08);
}
:deep(.batch-row--failed td) {
  background-color: rgba(248, 113, 113, 0.08) !important;
}
</style>
