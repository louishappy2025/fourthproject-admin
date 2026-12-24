<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>代付通道</h2>
      <el-button v-if="canWrite" type="primary" :icon="Plus" @click="openForm(null)">新增通道</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="通道名称">
        <el-input v-model="query.channelName" placeholder="请输入" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="三方产品编号">
        <el-input v-model="query.supplierProductId" placeholder="模糊" clearable style="width: 140px" />
      </el-form-item>
      <el-form-item label="供应商">
        <el-select v-model="query.supplierId" placeholder="全部" clearable filterable style="width: 160px">
          <el-option v-for="s in supplierOptions" :key="s.id" :label="s.supplierName" :value="s.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 100px">
          <el-option label="启用" :value="1" />
          <el-option label="禁用" :value="0" />
        </el-select>
      </el-form-item>
      <el-form-item label="优先级">
        <el-select v-model="query.priorityStatus" placeholder="全部" clearable style="width: 100px">
          <el-option label="优先" :value="1" />
          <el-option label="普通" :value="0" />
        </el-select>
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="通道名称" prop="channelName" min-width="140" show-overflow-tooltip />
        <el-table-column label="三方产品编号" min-width="130" show-overflow-tooltip>
          <template #default="{ row }"><span class="mono-text">{{ supplierProductIdOf(row) }}</span></template>
        </el-table-column>
        <el-table-column label="供应商" prop="supplierName" min-width="120" show-overflow-tooltip />
        <el-table-column label="费率" prop="rate" min-width="80" align="right">
          <template #default="{ row }">{{ (row.rate * 100).toFixed(3) }}%</template>
        </el-table-column>
        <el-table-column label="权重" prop="weight" min-width="70" align="center" />
        <el-table-column label="单笔费" prop="singleFee" min-width="80" align="right">
          <template #default="{ row }">{{ row.singleFee > 0 ? formatBackendCnyYuan(row.singleFee) : '-' }}</template>
        </el-table-column>
        <el-table-column label="单笔限额" min-width="160" align="right" show-overflow-tooltip>
          <template #default="{ row }">
            <span :class="{ 'text-muted': isOpenAmountLimit(row) }">{{ formatAmountLimit(row) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="优先" min-width="70" align="center">
          <template #default="{ row }">
            <el-switch v-if="canWrite" v-model="row.priorityStatus" :active-value="1" :inactive-value="0" @change="togglePriority(row)" />
            <el-tag v-else :type="row.priorityStatus ? 'success' : 'info'" size="small">{{ row.priorityStatus ? '优先' : '普通' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="70" align="center">
          <template #default="{ row }">
            <el-switch v-if="canWrite" v-model="row.status" :active-value="1" :inactive-value="0" @change="toggleStatus(row)" />
            <el-tag v-else :type="row.status ? 'success' : 'danger'" size="small">{{ row.status ? '启用' : '禁用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="200" fixed="right">
          <template #default="{ row }">
            <el-button text type="primary" size="small" @click="openProducts(row)">关联产品</el-button>
            <el-button v-if="canWrite" text type="warning" size="small" @click="openForm(row)">编辑</el-button>
            <el-button v-if="canWrite" text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
            <span v-if="!canWrite" class="text-muted">—</span>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑代付通道' : '新增代付通道'" width="560px" :close-on-click-modal="false">
      <el-form ref="formRef" v-loading="formLoading" :model="form" :rules="rules" label-width="110px">
        <el-form-item label="供应商" prop="supplierId">
          <el-select v-model="form.supplierId" filterable placeholder="请选择" style="width: 100%">
            <el-option v-for="s in supplierOptions" :key="s.id" :label="s.supplierName" :value="s.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="通道名称" prop="channelName">
          <el-input v-model="form.channelName" placeholder="请输入" />
        </el-form-item>
        <el-form-item label="三方产品编号" prop="supplierProductId">
          <el-input v-model="form.supplierProductId" placeholder="通道 supplierProductId，如 BANK_CARD" />
          <p class="form-hint">众赢、精英代付（jingying_df）有值时作为 cardtype，默认 0（人民币银行卡）；新支付宝代付（dfapi_df）、顺势代付（shunshi_df）默认 6（支付宝），支付宝付款码为 12。滴滴代付填对方分配的 productId</p>
        </el-form-item>
        <el-form-item label="费率">
          <div class="rate-input">
            <el-input-number
              v-model="channelRatePct"
              :min="0"
              :max="100"
              :step="0.01"
              :precision="2"
              placeholder="如 13 表示 13%"
              style="width: 100%"
            />
            <span class="rate-suffix">%</span>
          </div>
          <p class="form-hint">按百分比填写，如 13 表示 13%</p>
        </el-form-item>
        <el-form-item label="权重">
          <el-input-number v-model="form.weight" :min="0" :max="10000" style="width: 100%" />
        </el-form-item>
        <el-form-item label="单笔费">
          <el-input-number v-model="form.singleFee" :min="0" :precision="2" style="width: 100%" />
        </el-form-item>
        <AmountLimitFields
          v-model:amount-type="form.amountType"
          v-model:min-amount="form.minAmount"
          v-model:max-amount="form.maxAmount"
          v-model:fixed-text="formFixedAmounts"
          kind="channel"
        />
        <el-form-item label="限额规则">
          <el-input v-model="formLimitRules" type="textarea" :rows="2" placeholder="JSON（可选）" />
        </el-form-item>
        <el-form-item label="开放时间">
          <el-input v-model="formOpenTimeRules" type="textarea" :rows="2" placeholder="JSON（可选）" />
        </el-form-item>
        <el-form-item label="测试金额">
          <el-input-number v-model="form.testAmount" :min="0" :precision="2" :controls="false" style="width: 100%" placeholder="留空表示不限制" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="状态">
              <el-switch v-model="form.status" :active-value="1" :inactive-value="0" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="优先级">
              <el-switch v-model="form.priorityStatus" :active-value="1" :inactive-value="0" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>

    <!-- 关联产品管理弹窗 -->
    <el-dialog v-model="productsDialogVisible" :title="`通道「${currentChannel?.channelName}」关联产品`" width="520px" :close-on-click-modal="false">
      <div class="products-dialog-body">
        <div class="products-list-section">
          <div class="section-title">已关联产品</div>
          <div v-if="channelProducts.length === 0" class="empty-tip">暂无关联产品</div>
          <div v-for="cp in channelProducts" :key="cp.id" class="product-item">
            <span>{{ productNameById(cp.productId) }}</span>
            <el-button v-if="canWrite" text type="danger" size="small" :loading="unlinkingId === cp.id" @click="handleUnlink(cp)">解除</el-button>
          </div>
        </div>
        <el-divider v-if="canWrite" />
        <div v-if="canWrite" class="link-section">
          <div class="section-title">新增关联</div>
          <el-form :inline="true">
            <el-form-item label="选择产品">
              <el-select v-model="linkProductId" filterable placeholder="请选择产品" style="width: 200px" clearable>
                <el-option v-for="p in productOptions" :key="p.id" :label="p.productName" :value="p.id" />
              </el-select>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" size="small" :loading="linking" @click="handleLink">关联</el-button>
            </el-form-item>
          </el-form>
        </div>
      </div>
      <template #footer>
        <el-button @click="productsDialogVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import AmountLimitFields from '@/components/common/AmountLimitFields.vue'
import { withdrawChannelApi } from '@/api/channel'
import { withdrawSupplierApi } from '@/api/supplier'
import { withdrawProductApi } from '@/api/product'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import type { Channel, ChannelForm, ChannelQuery, ChannelProduct, SupplierOption, ProductOption } from '@/types'
import { formatBackendCnyYuan } from '@/utils/amountFormat'
import { applyAmountLimit, fixedAmountsToText, formatAmountLimit, isOpenAmountLimit, normalizeAmountType } from '@/utils/amountLimit'
import { pctInputToRate, rateToPctInput } from '@/utils/payMerchantRate'

const { canWrite } = useTenantBusinessWrite()
const list = ref<Channel[]>([])
const total = ref(0)
const loading = ref(false)
const dialogVisible = ref(false)
const formLoading = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const formRef = ref<FormInstance>()
const query = reactive<ChannelQuery>({ pageNumber: 1, pageSize: 20 })
const supplierOptions = ref<SupplierOption[]>([])
const productOptions = ref<ProductOption[]>([])

function productNameById(id: number): string {
  return productOptions.value.find((p) => p.id === id)?.productName ?? `产品 #${id}`
}

const form = reactive<ChannelForm>({
  supplierId: undefined, channelName: '', supplierProductId: '', rate: 0, weight: 100,
  priorityStatus: 0, singleFee: 0, amountType: 'range', minAmount: null, maxAmount: null, fixedAmounts: null,
  limitRules: null, openTimeRules: null, testAmount: null, status: 1,
})
const formLimitRules = ref('')
const formOpenTimeRules = ref('')
const formFixedAmounts = ref('')

const channelRatePct = computed({
  get: () => rateToPctInput(form.rate) ?? 0,
  set: (v: number | undefined | null) => {
    form.rate = pctInputToRate(v) ?? 0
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

function assignChannelForm(detail: Channel) {
  Object.assign(form, {
    id: detail.id,
    supplierId: detail.supplierId,
    channelName: detail.channelName,
    supplierProductId: detail.supplierProductId ?? detail.channelCode ?? '',
    rate: detail.rate == null ? 0 : Number(detail.rate),
    weight: detail.weight,
    priorityStatus: detail.priorityStatus,
    singleFee: detail.singleFee,
    amountType: normalizeAmountType(detail.amountType),
    minAmount: detail.minAmount ?? null,
    maxAmount: detail.maxAmount ?? null,
    fixedAmounts: detail.fixedAmounts ?? null,
    limitRules: detail.limitRules ?? null,
    openTimeRules: detail.openTimeRules ?? null,
    testAmount: detail.testAmount ?? null,
    status: detail.status,
  })
  formLimitRules.value = jsonToText(detail.limitRules)
  formOpenTimeRules.value = jsonToText(detail.openTimeRules)
  formFixedAmounts.value = fixedAmountsToText(detail.fixedAmounts)
}

function resetChannelForm() {
  Object.assign(form, {
    id: null, supplierId: undefined, channelName: '', supplierProductId: '', rate: 0, weight: 100,
    priorityStatus: 0, singleFee: 0, amountType: 'range', minAmount: null, maxAmount: null, fixedAmounts: null,
    limitRules: null, openTimeRules: null, testAmount: null, status: 1,
  })
  formLimitRules.value = ''
  formOpenTimeRules.value = ''
  formFixedAmounts.value = ''
}

const rules: FormRules = {
  supplierId: [{ required: true, type: 'number', min: 1, message: '请输入供应商ID' }],
  channelName: [{ required: true, message: '请输入通道名称' }],
  supplierProductId: [{ required: true, message: '请输入三方产品编号' }],
}

function supplierProductIdOf(row: Channel) {
  return row.supplierProductId ?? row.channelCode ?? '—'
}

const productsDialogVisible = ref(false)
const currentChannel = ref<Channel | null>(null)
const channelProducts = ref<ChannelProduct[]>([])
const linkProductId = ref<number | undefined>(undefined)
const linking = ref(false)
const unlinkingId = ref<number | null>(null)

async function loadData() {
  loading.value = true
  try {
    const res = await withdrawChannelApi.getList(query)
    list.value = res.records
    total.value = res.totalRow
  } finally { loading.value = false }
}

async function loadOptions() {
  const [s, p] = await Promise.allSettled([withdrawSupplierApi.getOptions(), withdrawProductApi.getOptions()])
  if (s.status === 'fulfilled') supplierOptions.value = s.value || []
  if (p.status === 'fulfilled') productOptions.value = p.value || []
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() { Object.assign(query, { pageNumber: 1, pageSize: 20, channelName: '', supplierProductId: '', supplierId: undefined, status: undefined, priorityStatus: undefined }); loadData() }
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

async function openForm(row: Channel | null) {
  isEdit.value = !!row
  dialogVisible.value = true
  if (row) {
    formLoading.value = true
    try {
      const detail = await withdrawChannelApi.getDetail(row.id)
      assignChannelForm(detail)
    } finally { formLoading.value = false }
  } else {
    resetChannelForm()
  }
}

async function openProducts(row: Channel) {
  currentChannel.value = row
  channelProducts.value = []
  productsDialogVisible.value = true
  try {
    channelProducts.value = await withdrawChannelApi.getProducts(row.id)
  } catch {
    channelProducts.value = []
  }
}

async function handleLink() {
  if (!currentChannel.value || !linkProductId.value) return
  linking.value = true
  try {
    const cp = await withdrawChannelApi.linkProduct(currentChannel.value.id, { productId: linkProductId.value })
    channelProducts.value.push(cp)
    ElMessage.success('关联成功')
    linkProductId.value = undefined
  } finally { linking.value = false }
}

async function handleUnlink(cp: ChannelProduct) {
  if (!currentChannel.value) return
  unlinkingId.value = cp.id
  try {
    await withdrawChannelApi.unlinkProduct(currentChannel.value.id, cp.productId)
    channelProducts.value = channelProducts.value.filter(p => p.id !== cp.id)
    ElMessage.success('已解除关联')
  } finally { unlinkingId.value = null }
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
  saving.value = true
  try {
    if (isEdit.value && form.id) {
      await withdrawChannelApi.update(form.id, form)
    } else {
      await withdrawChannelApi.create(form)
    }
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } finally { saving.value = false }
}

async function toggleStatus(row: Channel) {
  await withdrawChannelApi.updateStatus(row.id, { status: row.status })
  ElMessage.success('状态已更新')
}

async function togglePriority(row: Channel) {
  await withdrawChannelApi.updatePriority(row.id, { priorityStatus: row.priorityStatus })
  ElMessage.success('优先级已更新')
}

async function handleDelete(row: Channel) {
  await ElMessageBox.confirm(`确认删除通道「${row.channelName}」？`, '删除确认', { type: 'warning' })
  await withdrawChannelApi.delete(row.id)
  ElMessage.success('删除成功')
  loadData()
}

onMounted(() => { loadData(); loadOptions() })
</script>

<style scoped>
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }
.text-muted { color: #334155; font-size: 13px; }
.form-hint { margin: 4px 0 0; font-size: 12px; color: #334155; line-height: 1.4; }
.rate-input { display: flex; align-items: center; gap: 8px; width: 100%; }
.rate-suffix { color: #334155; font-size: 13px; flex-shrink: 0; }
.products-dialog-body { padding: 4px 0; }
.section-title { font-size: 13px; font-weight: 600; color: #334155; margin-bottom: 10px; }
.empty-tip { font-size: 13px; color: #334155; padding: 8px 0; }
.product-item { display: flex; align-items: center; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid rgba(255,255,255,0.04); font-size: 13px; color: #e2e8f0; }
.link-section { padding-top: 4px; }
</style>
