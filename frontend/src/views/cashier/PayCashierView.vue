<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>收银台(支付)</h2>
    </div>

    <div class="table-card cashier-card">
      <el-alert type="info" show-icon :closable="false" class="hint-alert">
        金额单位为<strong>元</strong>；<code>productId</code> 为库中支付产品主键。<code>clientIp</code>/<code>returnUrl</code>/<code>notifyUrl</code> 为顶层独立字段；<code>extraParams</code> 仅作商户透传，不用于三方解析。
      </el-alert>
      <el-alert v-if="isTestContext" type="warning" show-icon :closable="false" class="hint-alert">
        当前为<strong>测试单</strong>场景（测试商户或测试产品，或已手动勾选）：提交时 <code>testOrder: true</code>。正式单请勿使用测试产品。
      </el-alert>

      <el-form ref="formRef" :model="form" :rules="rules" label-width="120px" class="cashier-form">
        <el-form-item label="支付商户" prop="merchantId">
          <el-select v-model="form.merchantId" filterable placeholder="请选择" style="width: 100%" :loading="loadingMerchants">
            <el-option
              v-for="m in merchants"
              :key="m.id"
              :label="`${m.merchantName}（${m.account}）`"
              :value="m.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="支付产品" prop="productId">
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

        <el-divider content-position="left">可选字段（顶层）</el-divider>
        <el-form-item label="clientIp">
          <el-input v-model="form.clientIp" placeholder="用户客户端 IP，如 1.2.3.4" clearable />
        </el-form-item>
        <el-form-item label="returnUrl">
          <el-input v-model="form.returnUrl" placeholder="支付完成同步跳转地址" clearable />
        </el-form-item>
        <el-form-item label="notifyUrl">
          <el-input v-model="form.notifyUrl" placeholder="覆盖本次订单回调地址，空则用供应商配置" clearable />
        </el-form-item>

        <el-divider content-position="left">extraParams（商户透传，可选）</el-divider>
        <el-form-item label="自定义 JSON">
          <el-input
            v-model="form.extraParams"
            type="textarea"
            :rows="3"
            placeholder='商户自有数据，平台原样回传，须为合法 JSON 字符串，如 {"bizId":"xxx"}'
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
        <div v-if="result.payUrl" class="result-row pay-url-row">
          <span class="k">支付链接</span>
          <div class="v url-actions">
            <el-input :model-value="result.payUrl" readonly type="textarea" :rows="2" />
            <el-button type="primary" plain @click="copyPayUrl">复制链接</el-button>
            <el-link type="success" :href="result.payUrl" target="_blank" rel="noopener">打开</el-link>
          </div>
        </div>
        <div v-else class="result-muted">当前无 payUrl（如 default 通道或代付场景）</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { payApi } from '@/api/pay'
import { payMerchantApi } from '@/api/merchant'
import { payProductApi } from '@/api/product'
import type { MerchantOption, ProductOption, CashierCreateResponse } from '@/types'

const formRef = ref<FormInstance>()
const loadingMerchants = ref(false)
const loadingProducts = ref(false)
const submitting = ref(false)
const merchants = ref<MerchantOption[]>([])
const products = ref<ProductOption[]>([])

const form = reactive({
  merchantId: undefined as number | undefined,
  productId: undefined as number | undefined,
  amount: 100 as number,
  merchantOrderNo: '',
  testOrder: false,
  clientIp: '',
  returnUrl: '',
  notifyUrl: '',
  extraParams: '',
})

const result = ref<CashierCreateResponse | null>(null)

const isTestContext = computed(() => form.testOrder)

const rules: FormRules = {
  merchantId: [{ required: true, message: '请选择支付商户', trigger: 'change' }],
  productId: [{ required: true, message: '请选择支付产品', trigger: 'change' }],
  amount: [{ required: true, message: '请输入金额', trigger: 'blur' }],
  merchantOrderNo: [{ required: true, message: '请输入商户订单号', trigger: 'blur' }],
}

function genOrderNo() {
  const d = new Date()
  const y = d.getFullYear()
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  const da = String(d.getDate()).padStart(2, '0')
  form.merchantOrderNo = `M${y}${mo}${da}${Date.now().toString().slice(-8)}`
}

function validateExtraParams(): string | undefined {
  const raw = form.extraParams.trim()
  if (!raw) return undefined
  try {
    const o = JSON.parse(raw)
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
  loadingProducts.value = true
  try {
    const [mr, pr] = await Promise.all([
      payMerchantApi.getOptions(),
      payProductApi.getOptions(),
    ])
    merchants.value = mr || []
    products.value = pr || []
  } finally {
    loadingMerchants.value = false
    loadingProducts.value = false
  }
}

async function submit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  const extraParams = form.extraParams.trim() ? validateExtraParams() : undefined
  if (form.extraParams.trim() && extraParams === undefined) return

  submitting.value = true
  result.value = null
  try {
    const payload: Parameters<typeof payApi.cashier>[0] = {
      merchantId: form.merchantId!,
      productId: form.productId!,
      amount: form.amount,
      merchantOrderNo: form.merchantOrderNo.trim(),
      testOrder: form.testOrder,
    }
    if (form.clientIp.trim()) payload.clientIp = form.clientIp.trim()
    if (form.returnUrl.trim()) payload.returnUrl = form.returnUrl.trim()
    if (form.notifyUrl.trim()) payload.notifyUrl = form.notifyUrl.trim()
    if (extraParams) payload.extraParams = extraParams

    const res = await payApi.cashier(payload)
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
  form.clientIp = ''
  form.returnUrl = ''
  form.notifyUrl = ''
  form.extraParams = ''
  result.value = null
  genOrderNo()
}

async function copyPayUrl() {
  if (!result.value?.payUrl) return
  try {
    await navigator.clipboard.writeText(result.value.payUrl)
    ElMessage.success('已复制')
  } catch {
    ElMessage.error('复制失败')
  }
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
  border: 1px solid rgba(96, 165, 250, 0.25);
  background: rgba(30, 41, 59, 0.5);
}
.result-title { font-weight: 600; color: #94a3b8; margin-bottom: 12px; }
.result-row { display: flex; gap: 12px; margin-bottom: 8px; font-size: 13px; }
.result-row .k { color: #6b7280; width: 100px; flex-shrink: 0; }
.result-row .v { color: #e2e8f0; word-break: break-all; }
.result-row .v.mono { font-family: ui-monospace, monospace; }
.pay-url-row { flex-direction: column; align-items: stretch; }
.url-actions { display: flex; flex-direction: column; gap: 8px; }
.result-muted { font-size: 13px; color: #6b7280; margin-top: 8px; }
</style>
