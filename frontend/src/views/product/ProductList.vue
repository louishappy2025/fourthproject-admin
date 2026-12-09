<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>支付产品</h2>
      <el-button v-if="canWrite" type="primary" :icon="Plus" @click="openForm(null)">新增产品</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="产品名称">
        <el-input v-model="query.productName" placeholder="请输入" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="产品编码">
        <el-input v-model="query.productIdentifier" placeholder="请输入" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="下单模式">
        <el-select v-model="query.payMode" placeholder="全部" clearable style="width: 160px">
          <el-option v-for="opt in PAY_MODE_OPTIONS" :key="opt.value" :label="opt.label" :value="opt.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 100px">
          <el-option label="启用" :value="1" />
          <el-option label="禁用" :value="0" />
        </el-select>
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="产品名称" prop="productName" min-width="140" show-overflow-tooltip />
        <el-table-column label="产品编码" prop="productIdentifier" min-width="160">
          <template #default="{ row }"><span class="mono-text">{{ row.productIdentifier }}</span></template>
        </el-table-column>
        <el-table-column label="支付方式" prop="paymentMethodName" min-width="100" align="center">
          <template #default="{ row }">{{ row.paymentMethodName || '—' }}</template>
        </el-table-column>
        <el-table-column label="下单模式" min-width="140" align="center">
          <template #default="{ row }">
            <el-tag :type="isCashierPayMode(row.payMode) || isAlipayUidPayMode(row.payMode) ? 'warning' : 'info'" size="small">
              {{ payModeLabel(row.payMode) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="`限额（${moneyUnit()}）`" min-width="160" align="center" show-overflow-tooltip>
          <template #default="{ row }">
            <span :class="{ 'text-muted': isOpenAmountLimit(row) }">{{ formatAmountLimit(row) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="今日成功" min-width="90" align="center">
          <template #default="{ row }">{{ row.todaySuccessCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="今日金额" min-width="110" align="right">
          <template #default="{ row }">
            <span v-if="row.todaySuccessAmount != null" class="amount-text">{{ formatCnyYuan(Number(row.todaySuccessAmount)) }}</span>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="近1h成功率" prop="successRate1h" min-width="100" align="center">
          <template #default="{ row }">{{ row.successRate1h || '—' }}</template>
        </el-table-column>
        <el-table-column label="状态" min-width="80" align="center">
          <template #default="{ row }">
            <el-switch v-if="canWrite" v-model="row.status" :active-value="1" :inactive-value="0" @change="toggleStatus(row)" />
            <el-tag v-else :type="row.status ? 'success' : 'danger'" size="small">{{ row.status ? '启用' : '禁用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="200" fixed="right">
          <template #default="{ row }">
            <el-button v-if="canUpdate" text type="primary" size="small" @click="openRateDialog(row)">调整费率</el-button>
            <el-button v-if="canUpdate" text type="warning" size="small" @click="openForm(row)">编辑</el-button>
            <el-button v-if="canUpdate" text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
            <span v-if="!canUpdate" class="text-muted">—</span>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑支付产品' : '新增支付产品'" width="760px" :close-on-click-modal="false">
      <el-form ref="formRef" v-loading="formLoading" :model="form" :rules="rules" label-width="108px">
        <el-form-item label="产品名称" prop="productName">
          <el-input v-model="form.productName" placeholder="如: 快捷支付" />
        </el-form-item>
        <el-form-item label="产品编码" prop="productIdentifier">
          <el-input v-model="form.productIdentifier" placeholder="如: quick_pay" />
        </el-form-item>
        <el-form-item label="支付方式">
          <el-select v-model="form.paymentMethod" placeholder="可选" clearable style="width: 100%">
            <el-option v-for="opt in paymentMethodOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
          </el-select>
          <p v-if="paymentMethodHint" class="form-hint">{{ paymentMethodHint }}</p>
        </el-form-item>
        <el-form-item label="下单模式">
          <el-select v-model="form.payMode" style="width: 100%">
            <el-option v-for="opt in PAY_MODE_OPTIONS" :key="opt.value" :label="opt.label" :value="opt.value" />
          </el-select>
          <p class="form-hint">{{ payModeHint }}</p>
        </el-form-item>
        <template v-if="form.payMode === 'cashier_outer'">
          <el-form-item label="新会员顺序" prop="outerNewMemberSteps">
            <el-select v-model="form.outerNewMemberSteps" filterable placeholder="请选择" style="width: 100%">
              <el-option v-for="opt in newStepOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
            </el-select>
            <p class="form-hint">按顺序尝试，命中即停。代付单未命中时会先等待，再继续后面的步骤</p>
          </el-form-item>
          <el-form-item label="老会员顺序" prop="outerOldMemberSteps">
            <el-select v-model="form.outerOldMemberSteps" filterable placeholder="请选择" style="width: 100%">
              <el-option v-for="opt in oldStepOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
            </el-select>
            <p class="form-hint">成功次数达到系统配置「老会员成功次数门槛」后，按此顺序匹配</p>
          </el-form-item>
        </template>
        <AmountLimitFields
          v-model:amount-type="form.amountType"
          v-model:min-amount="form.minAmount"
          v-model:max-amount="form.maxAmount"
          v-model:fixed-text="formFixedAmounts"
          v-model:tiers="formAmountTiers"
          kind="product"
          allow-tiered
        />
        <el-form-item label="默认费率">
          <div class="rate-input">
            <el-input-number
              v-model="defaultMerchantRatePct"
              :min="0"
              :max="100"
              :step="0.01"
              :precision="2"
              placeholder="如 1 表示 1%"
              style="width: 100%"
            />
            <span class="rate-suffix">%</span>
          </div>
          <p class="form-hint">按百分比填写，如 1 表示 1%。绑定新商户时的建议费率，不影响已有绑定</p>
        </el-form-item>
        <el-form-item label="默认单笔费">
          <el-input-number
            v-model="form.defaultSingleFee"
            :min="0"
            :precision="2"
            placeholder="批量绑定预填"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="图标代码">
          <el-input v-model="form.iconCodes" placeholder="可选" />
        </el-form-item>
        <el-form-item label="限额规则">
          <el-input v-model="formLimitRules" type="textarea" :rows="2" placeholder="JSON（可选）" />
        </el-form-item>
        <el-form-item label="开放时间">
          <el-input v-model="formOpenTimeRules" type="textarea" :rows="2" placeholder="JSON（可选）" />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="form.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="禁用" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>

    <PayProductMerchantRateDialog
      v-model="rateDialogVisible"
      :product-id="rateProduct?.id ?? 0"
      :product-name="rateProduct?.productName"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import AmountLimitFields from '@/components/common/AmountLimitFields.vue'
import PayProductMerchantRateDialog from '@/components/product/PayProductMerchantRateDialog.vue'
import { payProductApi } from '@/api/product'
import { moneyUnit } from '@/utils/settlement'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import { isAlipayUidPayMode, isCashierPayMode, PAY_MODE_OPTIONS, PAYMENT_METHOD_OPTIONS, payModeLabel } from '@/utils/product'
import type { CashierMatchStepOption, Product, ProductForm, ProductQuery } from '@/types'
import { formatCnyYuan } from '@/utils/amountFormat'
import { amountTiersToDrafts, applyPayProductAmountLimit, emptyAmountTierDraft, fixedAmountsToText, formatAmountLimit, isOpenAmountLimit, normalizePayAmountType, type AmountTierDraft } from '@/utils/amountLimit'
import { normalizePayMerchantRate, pctInputToRate, rateToPctInput } from '@/utils/payMerchantRate'

const { canWrite, hasPermission } = useTenantBusinessWrite()
const canUpdate = computed(() => canWrite.value && hasPermission('pay.product.update'))
const list = ref<Product[]>([])
const total = ref(0)
const loading = ref(false)
const dialogVisible = ref(false)
const rateDialogVisible = ref(false)
const rateProduct = ref<Product | null>(null)
const formLoading = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const formRef = ref<FormInstance>()
const query = reactive<ProductQuery>({ pageNumber: 1, pageSize: 20 })
const form = reactive<ProductForm>({
  productName: '', productIdentifier: '', paymentMethod: null, payMode: 'direct',
  amountType: 'range', minAmount: null, maxAmount: null, fixedAmounts: null,
  iconCodes: '', limitRules: null, openTimeRules: null, status: 1,
  defaultMerchantRate: null, defaultSingleFee: null,
  outerNewMemberSteps: '', outerOldMemberSteps: '',
})
const formLimitRules = ref('')
const formOpenTimeRules = ref('')
const formFixedAmounts = ref('')
const formAmountTiers = ref<AmountTierDraft[]>([emptyAmountTierDraft()])
const stepOptions = ref<CashierMatchStepOption[]>([])
const stepDefaults = {
  outerNewMemberSteps: 'forward',
  outerOldMemberSteps: 'withdraw,forward',
}

const cashierPayMode = computed(() => isCashierPayMode(form.payMode))
const alipayUidPayMode = computed(() => isAlipayUidPayMode(form.payMode))
const paymentMethodOptions = computed(() => {
  if (alipayUidPayMode.value) return PAYMENT_METHOD_OPTIONS.filter(item => item.value === 'alipay')
  if (cashierPayMode.value) return PAYMENT_METHOD_OPTIONS.filter(item => item.value === 'alipay' || item.value === 'bank_card')
  return PAYMENT_METHOD_OPTIONS
})
const paymentMethodHint = computed(() => {
  if (alipayUidPayMode.value) return '支付宝UID 只能选支付宝'
  if (cashierPayMode.value) return '收银台产品只能选支付宝或银行卡'
  return ''
})
const payModeHint = computed(() => PAY_MODE_OPTIONS.find(item => item.value === form.payMode)?.hint ?? '')
const newStepOptions = computed(() => withCurrentStep(form.outerNewMemberSteps))
const oldStepOptions = computed(() => withCurrentStep(form.outerOldMemberSteps))

const defaultMerchantRatePct = computed({
  get: () => rateToPctInput(form.defaultMerchantRate),
  set: (v: number | undefined | null) => {
    form.defaultMerchantRate = pctInputToRate(v)
  },
})

function jsonToText(val: unknown): string {
  if (val == null || val === '') return ''
  return typeof val === 'string' ? val : JSON.stringify(val, null, 2)
}

function textToJson(val: string): unknown | null {
  const t = val.trim()
  if (!t) return null
  try { return JSON.parse(t) } catch { return t }
}

function assignFormFromDetail(detail: Product) {
  Object.assign(form, {
    id: detail.id,
    productName: detail.productName,
    productIdentifier: detail.productIdentifier,
    paymentMethod: detail.paymentMethod ?? null,
    payMode: PAY_MODE_OPTIONS.some(item => item.value === detail.payMode) ? detail.payMode : 'direct',
    amountType: normalizePayAmountType(detail.amountType),
    minAmount: detail.minAmount ?? null,
    maxAmount: detail.maxAmount ?? null,
    fixedAmounts: detail.fixedAmounts ?? null,
    iconCodes: detail.iconCodes ?? '',
    limitRules: detail.limitRules ?? null,
    openTimeRules: detail.openTimeRules ?? null,
    status: detail.status,
    defaultMerchantRate: normalizePayMerchantRate(detail.defaultMerchantRate),
    defaultSingleFee: detail.defaultSingleFee ?? null,
    outerNewMemberSteps: detail.outerNewMemberSteps ?? '',
    outerOldMemberSteps: detail.outerOldMemberSteps ?? '',
  })
  formLimitRules.value = jsonToText(detail.limitRules)
  formOpenTimeRules.value = jsonToText(detail.openTimeRules)
  formFixedAmounts.value = fixedAmountsToText(detail.fixedAmounts)
  formAmountTiers.value = detail.amountType === 'tiered'
    ? amountTiersToDrafts(detail.amountTiers)
    : [emptyAmountTierDraft()]
}

function resetForm() {
  Object.assign(form, {
    id: null, productName: '', productIdentifier: '', paymentMethod: null, payMode: 'direct',
    amountType: 'range', minAmount: null, maxAmount: null, fixedAmounts: null,
    iconCodes: '', limitRules: null, openTimeRules: null, status: 1,
    defaultMerchantRate: null, defaultSingleFee: null,
    outerNewMemberSteps: '', outerOldMemberSteps: '',
  })
  formLimitRules.value = ''
  formOpenTimeRules.value = ''
  formFixedAmounts.value = ''
  formAmountTiers.value = [emptyAmountTierDraft()]
}
function withCurrentStep(current?: string | null) {
  const value = current?.trim()
  if (!value || stepOptions.value.some(item => item.value === value)) return stepOptions.value
  return [...stepOptions.value, { label: value, value }]
}

async function ensureStepOptions() {
  if (stepOptions.value.length) return
  try {
    const res = await payProductApi.getCashierMatchStepOptions()
    stepOptions.value = res.options ?? []
    if (res.defaults?.outerNewMemberSteps) stepDefaults.outerNewMemberSteps = res.defaults.outerNewMemberSteps
    if (res.defaults?.outerOldMemberSteps) stepDefaults.outerOldMemberSteps = res.defaults.outerOldMemberSteps
  } catch {
    ElMessage.warning('匹配顺序选项加载失败，请稍后重试')
  }
}

function fillOuterStepsIfEmpty() {
  if (!form.outerNewMemberSteps) form.outerNewMemberSteps = stepDefaults.outerNewMemberSteps
  if (!form.outerOldMemberSteps) form.outerOldMemberSteps = stepDefaults.outerOldMemberSteps
}

watch(() => form.payMode, (mode) => {
  if (isAlipayUidPayMode(mode)) {
    if (form.paymentMethod !== 'alipay') form.paymentMethod = 'alipay'
  } else if (isCashierPayMode(mode) && form.paymentMethod && form.paymentMethod !== 'alipay' && form.paymentMethod !== 'bank_card') {
    form.paymentMethod = null
  }
  if (mode === 'cashier_outer') {
    void ensureStepOptions().then(fillOuterStepsIfEmpty)
  }
})

const rules: FormRules = {
  productName: [{ required: true, message: '请输入产品名称' }],
  productIdentifier: [{ required: true, message: '请输入产品编码' }],
  outerNewMemberSteps: [{
    validator: (_rule, value: string, callback) => {
      if (form.payMode !== 'cashier_outer' || value?.trim()) callback()
      else callback(new Error('请选择新会员匹配顺序'))
    },
    trigger: 'change',
  }],
  outerOldMemberSteps: [{
    validator: (_rule, value: string, callback) => {
      if (form.payMode !== 'cashier_outer' || value?.trim()) callback()
      else callback(new Error('请选择老会员匹配顺序'))
    },
    trigger: 'change',
  }],
}

async function loadData() {
  loading.value = true
  try {
    const res = await payProductApi.getList(query)
    list.value = res.records
    total.value = res.totalRow
  } finally { loading.value = false }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() { Object.assign(query, { pageNumber: 1, pageSize: 20, productName: '', productIdentifier: '', payMode: undefined, status: undefined }); loadData() }
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

function openForm(row: Product | null) {
  isEdit.value = !!row
  dialogVisible.value = true
  if (row) {
    formLoading.value = true
    payProductApi.getDetail(row.id).then((detail) => {
      assignFormFromDetail(detail)
    }).finally(() => { formLoading.value = false })
  } else {
    resetForm()
  }
}

function openRateDialog(row: Product) {
  rateProduct.value = row
  rateDialogVisible.value = true
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  try {
    applyPayProductAmountLimit(form, formFixedAmounts.value, formAmountTiers.value)
  } catch (error) {
    ElMessage.warning(error instanceof Error ? error.message : '固定额度格式不正确')
    return
  }
  if (alipayUidPayMode.value && form.paymentMethod !== 'alipay') {
    ElMessage.warning('支付宝UID 模式产品的支付方式只能为支付宝')
    return
  }
  if (cashierPayMode.value && form.paymentMethod && form.paymentMethod !== 'alipay' && form.paymentMethod !== 'bank_card') {
    ElMessage.warning('收银台产品的支付方式只能是支付宝或银行卡')
    return
  }
  form.limitRules = textToJson(formLimitRules.value)
  form.openTimeRules = textToJson(formOpenTimeRules.value)
  if (!form.iconCodes) form.iconCodes = null
  if (!form.paymentMethod) form.paymentMethod = null
  saving.value = true
  try {
    const payload: ProductForm = { ...form }
    delete payload.id
    if (payload.payMode === 'cashier_outer') {
      payload.outerNewMemberSteps = payload.outerNewMemberSteps?.trim() || stepDefaults.outerNewMemberSteps
      payload.outerOldMemberSteps = payload.outerOldMemberSteps?.trim() || stepDefaults.outerOldMemberSteps
    } else {
      delete payload.outerNewMemberSteps
      delete payload.outerOldMemberSteps
    }
    if (isEdit.value && form.id) {
      await payProductApi.update(form.id, payload)
    } else {
      await payProductApi.create(payload)
    }
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } finally { saving.value = false }
}

async function toggleStatus(row: Product) {
  await payProductApi.updateStatus(row.id, { status: row.status })
  ElMessage.success('状态已更新')
}

async function handleDelete(row: Product) {
  await ElMessageBox.confirm(`确认删除产品「${row.productName}」？`, '删除确认', { type: 'warning' })
  await payProductApi.delete(row.id)
  ElMessage.success('删除成功')
  loadData()
}

onMounted(loadData)
</script>

<style scoped>
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }
.text-muted { color: #334155; font-size: 13px; }
.amount-text { color: #10b981; font-weight: 600; }
.form-hint { margin: 4px 0 0; font-size: 12px; color: #334155; line-height: 1.4; }
.rate-input { display: flex; align-items: center; gap: 8px; width: 100%; }
.rate-suffix { color: #334155; font-size: 13px; flex-shrink: 0; }
</style>
