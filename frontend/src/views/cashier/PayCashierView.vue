<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>收银台(支付)</h2>
    </div>

    <div class="table-card cashier-card">
      <el-alert v-if="isTestContext" type="warning" show-icon :closable="false" class="hint-alert">
        当前为<strong>测试单</strong>，提交后不会真实收款。正式业务请勿勾选测试单或使用测试产品。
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
              :label="isCashierPayMode(p.payMode) || isAlipayUidPayMode(p.payMode) ? `${p.productName}（${payModeLabel(p.payMode)}）` : p.productName"
              :value="p.id"
            />
          </el-select>
          <p v-if="needsMemberId" class="form-hint">该产品需要付款会员 ID，请通过商户接口下单</p>
          <p v-else-if="isAlipayUid" class="form-hint">提交后生成付款链接。付款人打开并确认姓名后才会生成订单，不支持测试单</p>
        </el-form-item>
        <el-form-item :label="`金额(${moneyUnit()})`" prop="amount">
          <el-input-number v-model="form.amount" :min="0.01" :precision="2" :step="10" style="width: 100%" />
        </el-form-item>
        <el-form-item label="商户订单号" prop="merchantOrderNo">
          <div class="row-inline">
            <el-input v-model="form.merchantOrderNo" placeholder="必填，商户侧唯一" clearable />
            <el-button @click="genOrderNo">生成</el-button>
          </div>
        </el-form-item>
        <el-form-item label="测试单">
          <el-switch v-model="form.testOrder" :disabled="isPagePayMode" />
          <p v-if="isPagePayMode" class="form-hint">收银台类产品不支持测试单</p>
        </el-form-item>

        <el-form-item label="通知地址" prop="notifyUrl">
          <el-input v-model="form.notifyUrl" placeholder="不填则不通知商户，商户自行查单" clearable />
        </el-form-item>

        <el-divider content-position="left">其他（可选）</el-divider>
        <el-form-item label="客户端 IP">
          <el-input v-model="form.clientIp" placeholder="付款用户 IP，如 1.2.3.4" clearable />
        </el-form-item>

        <el-divider content-position="left">扩展参数（可选）</el-divider>
        <el-form-item label="扩展参数">
          <el-input
            v-model="form.extraParams"
            type="textarea"
            :rows="3"
            placeholder="选填，JSON 格式附加信息，平台原样回传给商户"
          />
        </el-form-item>

        <el-form-item>
          <el-button type="primary" :loading="submitting" :disabled="needsMemberId" @click="submit">提交下单</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <div v-if="result" class="result-box">
        <div class="result-title">下单结果</div>
        <div class="result-row"><span class="k">平台订单号</span><span class="v mono">{{ result.platformOrderNo }}</span></div>
        <div class="result-row"><span class="k">状态</span><span class="v">{{ cashierCreateStatusLabel(result.status) }}</span></div>
        <div class="result-row"><span class="k">金额</span><span class="v">{{ formatCnyYuan(result.amount) }}</span></div>
        <div v-if="result.payUrl" class="result-row pay-url-row">
          <span class="k">支付链接</span>
          <div class="v url-actions">
            <el-input :model-value="result.payUrl" readonly type="textarea" :rows="2" />
            <el-button type="primary" plain @click="copyPayUrl">复制</el-button>
            <el-link type="success" :href="result.payUrl" target="_blank" rel="noopener">打开</el-link>
          </div>
        </div>
        <p v-if="result.payUrl && result.status === 'created'" class="result-muted">尚未生成代收订单。请把链接发给付款人，打开并确认姓名后才会建单。</p>
        <div v-else-if="!result.payUrl" class="result-muted">当前未返回支付链接，请稍后在订单列表查看状态</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { payApi } from '@/api/pay'
import { payMerchantApi } from '@/api/merchant'
import { payProductApi } from '@/api/product'
import type { MerchantOption, ProductOption, CashierCreateResponse } from '@/types'
import { formatCnyYuan } from '@/utils/amountFormat'
import { moneyUnit } from '@/utils/settlement'
import { isAlipayUidPayMode, isCashierPayMode, payModeLabel } from '@/utils/product'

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
  notifyUrl: '',
  extraParams: '',
})

const result = ref<CashierCreateResponse | null>(null)

const isTestContext = computed(() => form.testOrder)
const selectedProduct = computed(() => products.value.find(item => item.id === form.productId))
const needsMemberId = computed(() => isCashierPayMode(selectedProduct.value?.payMode))
const isAlipayUid = computed(() => isAlipayUidPayMode(selectedProduct.value?.payMode))
const isPagePayMode = computed(() => needsMemberId.value || isAlipayUid.value)

watch(isPagePayMode, (pageMode) => {
  if (pageMode) form.testOrder = false
})

function cashierCreateStatusLabel(status?: string | null) {
  if (status === 'created') return '已创建'
  if (status === 'waiting_callback') return '等待回调'
  return status || '-'
}

const rules: FormRules = {
  merchantId: [{ required: true, message: '请选择支付商户', trigger: 'change' }],
  productId: [{ required: true, message: '请选择支付产品', trigger: 'change' }],
  amount: [{ required: true, message: '请输入金额', trigger: 'blur' }],
  merchantOrderNo: [{ required: true, message: '请输入商户订单号', trigger: 'blur' }],
  notifyUrl: [{
    validator: (_rule, value: string, callback) => {
      const text = (value || '').trim()
      if (!text || /^https?:\/\//i.test(text)) callback()
      else callback(new Error('通知地址须以 http:// 或 https:// 开头'))
    },
    trigger: 'blur',
  }],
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
      ElMessage.error('扩展参数须为 JSON 对象格式')
      return undefined
    }
    return JSON.stringify(o)
  } catch {
    ElMessage.error('扩展参数格式不正确')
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
  if (needsMemberId.value) {
    ElMessage.warning('该产品需要付款会员 ID，请通过商户接口下单')
    return
  }
  if (isPagePayMode.value && form.testOrder) {
    ElMessage.warning('收银台类产品不支持测试单')
    return
  }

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
    const notifyUrl = form.notifyUrl.trim()
    if (notifyUrl) payload.notifyUrl = notifyUrl
    if (form.clientIp.trim()) payload.clientIp = form.clientIp.trim()
    if (extraParams) payload.extraParams = extraParams

    const res = await payApi.cashier(payload)
    result.value = res
    ElMessage.success(res.payUrl && res.status === 'created' ? '已生成付款链接' : '下单成功')
  } finally {
    submitting.value = false
  }
}

function reset() {
  formRef.value?.resetFields()
  form.amount = 100
  form.testOrder = false
  form.clientIp = ''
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
.form-hint { margin: 4px 0 0; font-size: 12px; color: #334155; line-height: 1.4; }
.row-inline { display: flex; gap: 8px; width: 100%; }
.row-inline .el-input { flex: 1; }
.result-box {
  margin-top: 24px;
  padding: 16px;
  border-radius: 8px;
  border: 1px solid rgba(96, 165, 250, 0.25);
  background: rgba(30, 41, 59, 0.5);
}
.result-title { font-weight: 600; color: #334155; margin-bottom: 12px; }
.result-row { display: flex; gap: 12px; margin-bottom: 8px; font-size: 13px; }
.result-row .k { color: #334155; width: 100px; flex-shrink: 0; }
.result-row .v { color: #e2e8f0; word-break: break-all; }
.result-row .v.mono { font-family: ui-monospace, monospace; }
.pay-url-row { flex-direction: column; align-items: stretch; }
.url-actions { display: flex; flex-direction: column; gap: 8px; }
.result-muted { font-size: 13px; color: #334155; margin-top: 8px; }
</style>
