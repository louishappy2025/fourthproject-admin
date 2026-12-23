<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>代付产品</h2>
      <el-button v-if="canWrite" type="primary" :icon="Plus" @click="openForm(null)">新增产品</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="产品名称">
        <el-input v-model="query.productName" placeholder="请输入" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="产品编码">
        <el-input v-model="query.productIdentifier" placeholder="请输入" clearable style="width: 160px" />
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
        <el-table-column label="支付方式" prop="paymentMethodName" min-width="120" align="center">
          <template #default="{ row }">{{ row.paymentMethodName || '—' }}</template>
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
            <el-button v-if="canWrite" text type="warning" size="small" @click="openForm(row)">编辑</el-button>
            <el-button v-if="canWrite" text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
            <span v-if="!canWrite && !canUpdate" class="text-muted">—</span>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑代付产品' : '新增代付产品'" width="560px" :close-on-click-modal="false">
      <el-form ref="formRef" v-loading="formLoading" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="产品名称" prop="productName">
          <el-input v-model="form.productName" placeholder="如: 银行卡提现" />
        </el-form-item>
        <el-form-item label="产品编码" prop="productIdentifier">
          <el-input v-model="form.productIdentifier" placeholder="如: bank_withdraw" />
        </el-form-item>
        <el-form-item label="支付方式">
          <el-select v-model="form.paymentMethod" placeholder="可选" clearable style="width: 100%">
            <el-option v-for="opt in WITHDRAW_PAYMENT_METHOD_OPTIONS" :key="opt.value" :label="opt.label" :value="opt.value" />
          </el-select>
          <div v-if="form.paymentMethod === 'alipay_qr'" class="form-hint">商户下单时把付款码链接填在开户支行，银行名称可省略。请绑定三方产品编号为 12 的通道。</div>
        </el-form-item>
        <AmountLimitFields
          v-model:amount-type="form.amountType"
          v-model:min-amount="form.minAmount"
          v-model:max-amount="form.maxAmount"
          v-model:fixed-text="formFixedAmounts"
          kind="product"
        />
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

    <WithdrawProductMerchantRateDialog
      v-model="rateDialogVisible"
      :product-id="rateProduct?.id ?? 0"
      :product-name="rateProduct?.productName"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import AmountLimitFields from '@/components/common/AmountLimitFields.vue'
import WithdrawProductMerchantRateDialog from '@/components/product/WithdrawProductMerchantRateDialog.vue'
import { withdrawProductApi } from '@/api/product'
import { moneyUnit } from '@/utils/settlement'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import { WITHDRAW_PAYMENT_METHOD_OPTIONS } from '@/utils/product'
import type { Product, ProductForm, ProductQuery } from '@/types'
import { formatCnyYuan } from '@/utils/amountFormat'
import { applyAmountLimit, fixedAmountsToText, formatAmountLimit, isOpenAmountLimit, normalizeAmountType } from '@/utils/amountLimit'

const { canWrite, hasPermission } = useTenantBusinessWrite()
const canUpdate = computed(() => canWrite.value && hasPermission('withdraw.product.update'))
const list = ref<Product[]>([])
const rateDialogVisible = ref(false)
const rateProduct = ref<Product | null>(null)
const total = ref(0)
const loading = ref(false)
const dialogVisible = ref(false)
const formLoading = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const formRef = ref<FormInstance>()
const query = reactive<ProductQuery>({ pageNumber: 1, pageSize: 20 })
const form = reactive<ProductForm>({
  productName: '', productIdentifier: '', paymentMethod: null,
  amountType: 'range', minAmount: null, maxAmount: null, fixedAmounts: null,
  iconCodes: '', limitRules: null, openTimeRules: null, status: 1,
})
const formLimitRules = ref('')
const formOpenTimeRules = ref('')
const formFixedAmounts = ref('')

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
    amountType: normalizeAmountType(detail.amountType),
    minAmount: detail.minAmount ?? null,
    maxAmount: detail.maxAmount ?? null,
    fixedAmounts: detail.fixedAmounts ?? null,
    iconCodes: detail.iconCodes ?? '',
    limitRules: detail.limitRules ?? null,
    openTimeRules: detail.openTimeRules ?? null,
    status: detail.status,
  })
  formLimitRules.value = jsonToText(detail.limitRules)
  formOpenTimeRules.value = jsonToText(detail.openTimeRules)
  formFixedAmounts.value = fixedAmountsToText(detail.fixedAmounts)
}

function resetForm() {
  Object.assign(form, {
    id: null, productName: '', productIdentifier: '', paymentMethod: null,
    amountType: 'range', minAmount: null, maxAmount: null, fixedAmounts: null,
    iconCodes: '', limitRules: null, openTimeRules: null, status: 1,
  })
  formLimitRules.value = ''
  formOpenTimeRules.value = ''
  formFixedAmounts.value = ''
}
const rules: FormRules = {
  productName: [{ required: true, message: '请输入产品名称' }],
  productIdentifier: [{ required: true, message: '请输入产品编码' }],
}

async function loadData() {
  loading.value = true
  try {
    const res = await withdrawProductApi.getList(query)
    list.value = res.records
    total.value = res.totalRow
  } finally { loading.value = false }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() { Object.assign(query, { pageNumber: 1, pageSize: 20, productName: '', productIdentifier: '', status: undefined }); loadData() }
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

function openRateDialog(row: Product) {
  rateProduct.value = row
  rateDialogVisible.value = true
}

function openForm(row: Product | null) {
  isEdit.value = !!row
  dialogVisible.value = true
  if (row) {
    formLoading.value = true
    withdrawProductApi.getDetail(row.id).then((detail) => {
      assignFormFromDetail(detail)
    }).finally(() => { formLoading.value = false })
  } else {
    resetForm()
  }
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  try {
    applyAmountLimit(form, formFixedAmounts.value)
  } catch (error) {
    ElMessage.warning(error instanceof Error ? error.message : '固定额度格式不正确')
    return
  }
  form.limitRules = textToJson(formLimitRules.value)
  form.openTimeRules = textToJson(formOpenTimeRules.value)
  if (!form.iconCodes) form.iconCodes = null
  if (!form.paymentMethod) form.paymentMethod = null
  saving.value = true
  try {
    const payload = { ...form }
    delete payload.id
    if (isEdit.value && form.id) {
      await withdrawProductApi.update(form.id, payload)
    } else {
      await withdrawProductApi.create(payload)
    }
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } finally { saving.value = false }
}

async function toggleStatus(row: Product) {
  await withdrawProductApi.updateStatus(row.id, { status: row.status })
  ElMessage.success('状态已更新')
}

async function handleDelete(row: Product) {
  await ElMessageBox.confirm(`确认删除产品「${row.productName}」？`, '删除确认', { type: 'warning' })
  await withdrawProductApi.delete(row.id)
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
</style>
