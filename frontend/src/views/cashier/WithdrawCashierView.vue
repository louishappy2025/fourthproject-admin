<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>收银台(代付)</h2>
    </div>

    <div class="table-card cashier-card">
      <el-alert type="info" show-icon :closable="false" class="hint-alert">
        金额单位为<strong>元</strong>；银行卡信息通过 <code>extraParams</code> JSON 提交，与对接文档一致。
      </el-alert>
      <el-alert v-if="isTestContext" type="warning" show-icon :closable="false" class="hint-alert">
        当前为<strong>测试单</strong>场景（测试商户或测试产品，或已手动勾选）：提交时 <code>testOrder: true</code>。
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
        <el-form-item label="代付产品" prop="productId">
          <el-select v-model="form.productId" filterable placeholder="请选择" style="width: 100%" :loading="loadingProducts">
            <el-option
              v-for="p in products"
              :key="p.id"
              :label="`${p.productName}（ID:${p.id}）`"
              :value="p.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="金额(元)" prop="amount">
          <el-input-number v-model="form.amount" :min="0.01" :precision="2" :step="10" style="width: 100%" />
        </el-form-item>
        <el-form-item label="商户订单号" prop="merchantOrderNo">
          <div class="row-inline">
            <el-input v-model="form.merchantOrderNo" placeholder="必填，商户侧唯一" clearable />
            <el-button @click="genOrderNo">生成</el-button>
          </div>
        </el-form-item>
        <el-form-item label="测试单">
          <el-switch v-model="form.testOrder" />
        </el-form-item>

        <el-divider content-position="left">收款信息（写入 extraParams）</el-divider>
        <el-form-item label="银行名称" prop="bankName">
          <el-input v-model="form.bankName" placeholder="如：中国工商银行" clearable />
        </el-form-item>
        <el-form-item label="支行">
          <el-input v-model="form.subbranch" placeholder="subbranch" clearable />
        </el-form-item>
        <el-form-item label="户名" prop="accountName">
          <el-input v-model="form.accountName" placeholder="收款人姓名" clearable />
        </el-form-item>
        <el-form-item label="卡号" prop="cardNumber">
          <el-input v-model="form.cardNumber" placeholder="银行卡号" clearable />
        </el-form-item>
        <el-form-item label="卡类型">
          <el-input v-model="form.cardType" placeholder="默认 0（人民币银行卡）" clearable />
        </el-form-item>
        <el-form-item label="notifyUrl">
          <el-input v-model="form.notifyUrl" placeholder="可选，写入 extraParams" clearable />
        </el-form-item>
        <el-form-item label="自定义 JSON">
          <el-input
            v-model="rawExtraParams"
            type="textarea"
            :rows="4"
            placeholder="若填写则与上方字段合并（同名字段以自定义为准）；须为合法 JSON 对象"
          />
        </el-form-item>

        <el-form-item>
          <el-button type="primary" :loading="submitting" @click="submit">提交下单</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <div v-if="result" class="result-box">
        <div class="result-title">下单结果</div>
        <div class="result-row"><span class="k">平台订单号</span><span class="v mono">{{ result.platformOrderNo }}</span></div>
        <div class="result-row"><span class="k">状态</span><span class="v">{{ result.status }}</span></div>
        <div class="result-row"><span class="k">金额</span><span class="v">¥{{ result.amount?.toFixed?.(2) ?? result.amount }}</span></div>
        <div class="result-muted">代付场景通常无 payUrl，以订单状态与回调为准。</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { withdrawApi } from '@/api/withdraw'
import { withdrawMerchantApi } from '@/api/merchant'
import { withdrawProductApi } from '@/api/product'
import type { Merchant, Product, CashierCreateResponse } from '@/types'

const formRef = ref<FormInstance>()
const loadingMerchants = ref(false)
const loadingProducts = ref(false)
const submitting = ref(false)
const merchants = ref<Merchant[]>([])
const products = ref<Product[]>([])

const form = reactive({
  merchantId: undefined as number | undefined,
  productId: undefined as number | undefined,
  amount: 100 as number,
  merchantOrderNo: '',
  testOrder: false,
  bankName: '',
  subbranch: '',
  accountName: '',
  cardNumber: '',
  cardType: '0',
  notifyUrl: '',
})

const rawExtraParams = ref('')

const result = ref<CashierCreateResponse | null>(null)

const selectedMerchant = computed(() => merchants.value.find((x) => x.id === form.merchantId))
const selectedProduct = computed(() => products.value.find((x) => x.id === form.productId))
const isTestContext = computed(
  () => form.testOrder || selectedMerchant.value?.isTest === 1 || selectedProduct.value?.isTest === 1,
)

watch(
  () => [form.merchantId, form.productId] as const,
  () => {
    const m = selectedMerchant.value
    const p = selectedProduct.value
    if (m?.isTest === 1 || p?.isTest === 1) form.testOrder = true
    else if (m && p) form.testOrder = false
  },
)

const rules: FormRules = {
  merchantId: [{ required: true, message: '请选择代付商户', trigger: 'change' }],
  productId: [{ required: true, message: '请选择代付产品', trigger: 'change' }],
  amount: [{ required: true, message: '请输入金额', trigger: 'blur' }],
  merchantOrderNo: [{ required: true, message: '请输入商户订单号', trigger: 'blur' }],
  bankName: [{ required: true, message: '请输入银行名称', trigger: 'blur' }],
  accountName: [{ required: true, message: '请输入户名', trigger: 'blur' }],
  cardNumber: [{ required: true, message: '请输入卡号', trigger: 'blur' }],
}

function genOrderNo() {
  const d = new Date()
  const y = d.getFullYear()
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  const da = String(d.getDate()).padStart(2, '0')
  form.merchantOrderNo = `W${y}${mo}${da}${Date.now().toString().slice(-8)}`
}

function buildExtraParams(): string | undefined {
  const base: Record<string, string> = {}
  if (form.bankName.trim()) base.bankName = form.bankName.trim()
  if (form.subbranch.trim()) base.subbranch = form.subbranch.trim()
  if (form.accountName.trim()) base.accountName = form.accountName.trim()
  if (form.cardNumber.trim()) base.cardNumber = form.cardNumber.trim()
  base.cardType = (form.cardType.trim() || '0')
  if (form.notifyUrl.trim()) base.notifyUrl = form.notifyUrl.trim()

  const raw = rawExtraParams.value.trim()
  if (raw) {
    try {
      const extra = JSON.parse(raw)
      if (extra === null || typeof extra !== 'object' || Array.isArray(extra)) {
        ElMessage.error('自定义 JSON 须为对象')
        return undefined
      }
      const merged = { ...base, ...extra }
      return JSON.stringify(merged)
    } catch {
      ElMessage.error('自定义 extraParams 不是合法 JSON')
      return undefined
    }
  }
  return Object.keys(base).length ? JSON.stringify(base) : undefined
}

async function loadOptions() {
  loadingMerchants.value = true
  loadingProducts.value = true
  try {
    const [mr, pr] = await Promise.all([
      withdrawMerchantApi.getList({ pageNumber: 1, pageSize: 500 }),
      withdrawProductApi.getList({ pageNumber: 1, pageSize: 500 }),
    ])
    merchants.value = mr.records
    products.value = pr.records
  } finally {
    loadingMerchants.value = false
    loadingProducts.value = false
  }
}

async function submit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  const extraParams = buildExtraParams()
  if (rawExtraParams.value.trim() && extraParams === undefined) return

  submitting.value = true
  result.value = null
  try {
    const payload = {
      merchantId: form.merchantId!,
      productId: form.productId!,
      amount: form.amount,
      merchantOrderNo: form.merchantOrderNo.trim(),
      testOrder: form.testOrder,
      ...(extraParams ? { extraParams } : {}),
    }
    const res = await withdrawApi.cashier(payload)
    result.value = res
    ElMessage.success('下单成功')
  } finally {
    submitting.value = false
  }
}

function reset() {
  formRef.value?.resetFields()
  form.amount = 100
  form.testOrder = false
  form.bankName = ''
  form.subbranch = ''
  form.accountName = ''
  form.cardNumber = ''
  form.cardType = '0'
  form.notifyUrl = ''
  rawExtraParams.value = ''
  result.value = null
  genOrderNo()
}

onMounted(() => {
  loadOptions()
  if (!form.merchantOrderNo) genOrderNo()
})
</script>

<style scoped>
.cashier-card { padding: 20px; max-width: 720px; }
.hint-alert { margin-bottom: 12px; }
.cashier-form { margin-top: 8px; }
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
.result-row .k { color: #6b7280; width: 100px; flex-shrink: 0; }
.result-row .v { color: #e2e8f0; word-break: break-all; }
.result-row .v.mono { font-family: ui-monospace, monospace; }
.result-muted { font-size: 13px; color: #6b7280; margin-top: 8px; }
</style>
