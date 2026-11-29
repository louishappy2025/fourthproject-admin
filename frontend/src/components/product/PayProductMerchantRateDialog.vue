<template>
  <el-dialog
    :model-value="modelValue"
    :title="`「${productName || '产品'}」— 调整费率`"
    width="920px"
    :close-on-click-modal="false"
    @update:model-value="$emit('update:modelValue', $event)"
    @open="onOpen"
  >
    <div v-if="canEdit" class="toolbar">
      <el-button type="success" plain size="small" :loading="bindingAll" @click="handleBindAll">全部绑定</el-button>
      <el-button type="danger" plain size="small" :loading="unbindingAll" @click="handleUnbindAll">全部解绑</el-button>
      <el-button type="primary" plain size="small" @click="batchDialogVisible = true">批量调整费率</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="loadMerchants" @reset="resetQuery">
      <el-form-item label="商户号">
        <el-input v-model="query.merchantAccount" placeholder="模糊搜索" clearable style="width: 140px" />
      </el-form-item>
      <el-form-item label="商户名">
        <el-input v-model="query.merchantName" placeholder="模糊搜索" clearable style="width: 140px" />
      </el-form-item>
      <el-form-item label="绑定">
        <el-select v-model="boundFilter" placeholder="全部" clearable style="width: 110px">
          <el-option label="已绑定" value="bound" />
          <el-option label="未绑定" value="unbound" />
        </el-select>
      </el-form-item>
    </SearchBar>

    <el-table v-loading="loading" :data="displayedMerchants" size="small" style="width: 100%" max-height="480">
      <el-table-column label="商户号" prop="merchantAccount" min-width="110" show-overflow-tooltip />
      <el-table-column label="商户名称" prop="merchantName" min-width="120" show-overflow-tooltip />
      <el-table-column label="代理" prop="agentAccount" min-width="90" show-overflow-tooltip>
        <template #default="{ row }">{{ row.agentAccount || '—' }}</template>
      </el-table-column>
      <el-table-column label="状态" width="72" align="center">
        <template #default="{ row }">
          <el-tag :type="row.merchantStatus ? 'success' : 'info'" size="small">{{ row.merchantStatus ? '正常' : '禁用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="绑定" width="80" align="center">
        <template #default="{ row }">
          <el-tag v-if="row.bound" type="success" size="small">已绑定</el-tag>
          <el-tag v-else type="info" size="small">未绑定</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="商户费率" width="88" align="right">
        <template #default="{ row }">
          <span v-if="row.bound">{{ formatPayMerchantRatePct(displayPayMerchantRate(row.merchantRate)) }}</span>
          <span v-else class="text-muted">—</span>
        </template>
      </el-table-column>
      <el-table-column label="代理佣金" width="88" align="right">
        <template #default="{ row }">
          <span v-if="row.agentPayRate != null && row.agentPayRate > 0">{{ formatPayMerchantRatePct(row.agentPayRate) }}</span>
          <span v-else class="text-muted">—</span>
        </template>
      </el-table-column>
      <el-table-column label="单笔费" width="80" align="right">
        <template #default="{ row }">{{ row.singleFee != null && row.singleFee > 0 ? formatCnyYuan(row.singleFee) : '—' }}</template>
      </el-table-column>
      <el-table-column label="更新时间" prop="updatedAt" min-width="150" show-overflow-tooltip>
        <template #default="{ row }">{{ row.updatedAt || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="canEdit" label="操作" width="132" fixed="right" align="center">
        <template #default="{ row }">
          <div class="table-actions">
            <el-button text type="warning" size="small" @click="openEditForm(row)">{{ row.bound ? '修改' : '绑定' }}</el-button>
            <el-button
              v-if="row.bound"
              text
              type="danger"
              size="small"
              :loading="unbindingId === row.merchantId"
              @click="handleUnbind(row)"
            >解绑</el-button>
          </div>
        </template>
      </el-table-column>
    </el-table>
    <p v-if="!loading && displayedMerchants.length === 0" class="empty-tip">暂无商户</p>

    <el-dialog
      v-model="editDialogVisible"
      :title="`${editingRow?.bound ? '修改' : '绑定'}「${editingRow?.merchantName ?? ''}」费率`"
      width="400px"
      append-to-body
      :close-on-click-modal="false"
    >
      <el-form label-width="90px">
        <el-form-item label="商户费率" required>
          <div class="rate-input">
            <el-input-number
              v-model="editMerchantRatePct"
              :min="0"
              :max="99.99"
              :step="0.01"
              :precision="2"
              placeholder="如 1 表示 1%"
              style="width: 100%"
            />
            <span class="rate-suffix">%</span>
          </div>
          <p class="form-hint">按百分比填写，如 1 表示 1%，须小于 100%。这是商户实际支付的总费率{{ editAgentHint ? `，${editAgentHint}` : '' }}</p>
        </el-form-item>
        <el-form-item label="单笔费">
          <el-input-number v-model="editForm.singleFee" :min="0" :precision="2" style="width: 100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveRate">保存</el-button>
      </template>
    </el-dialog>
  </el-dialog>

  <PayProductBatchMerchantDialog
    v-model="batchDialogVisible"
    :product-id="productId"
    :product-name="productName"
    @success="loadMerchants"
  />
</template>

<script setup lang="ts">
import { ref, reactive, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import SearchBar from '@/components/common/SearchBar.vue'
import PayProductBatchMerchantDialog from '@/components/product/PayProductBatchMerchantDialog.vue'
import { payProductApi } from '@/api/product'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import { formatCnyYuan } from '@/utils/amountFormat'
import {
  displayPayMerchantRate,
  payMerchantRateError,
  formatPayMerchantRatePct,
  formatAgentPayRateHint,
  pctInputToRate,
  rateToPctInput,
  suggestPayMerchantRate,
} from '@/utils/payMerchantRate'
import type { ProductMerchantRate, ProductMerchantRateQuery } from '@/types'

const props = defineProps<{
  modelValue: boolean
  productId: number
  productName?: string
}>()

defineEmits<{ (e: 'update:modelValue', v: boolean): void }>()

const { canWrite, hasPermission } = useTenantBusinessWrite()
const canEdit = computed(() => canWrite.value && hasPermission('pay.product.update'))

const loading = ref(false)
const saving = ref(false)
const bindingAll = ref(false)
const unbindingAll = ref(false)
const batchDialogVisible = ref(false)
const unbindingId = ref<number | null>(null)
const merchants = ref<ProductMerchantRate[]>([])
const boundFilter = ref<'bound' | 'unbound' | ''>('')
const query = reactive<ProductMerchantRateQuery>({ merchantAccount: '', merchantName: '' })

const displayedMerchants = computed(() => {
  if (boundFilter.value === 'bound') return merchants.value.filter(m => m.bound)
  if (boundFilter.value === 'unbound') return merchants.value.filter(m => !m.bound)
  return merchants.value
})

const editDialogVisible = ref(false)
const editingRow = ref<ProductMerchantRate | null>(null)
const editForm = reactive({ merchantRate: 0, singleFee: 0 })

const editMerchantRatePct = computed({
  get: () => rateToPctInput(editForm.merchantRate) ?? 0,
  set: (v: number | undefined | null) => {
    editForm.merchantRate = pctInputToRate(v) ?? 0
  },
})

const editAgentHint = computed(() => formatAgentPayRateHint(editingRow.value?.agentPayRate))

function resetQuery() {
  Object.assign(query, { merchantAccount: '', merchantName: '' })
  boundFilter.value = ''
  loadMerchants()
}

async function loadMerchants() {
  loading.value = true
  try {
    const params: ProductMerchantRateQuery = {}
    if (query.merchantAccount?.trim()) params.merchantAccount = query.merchantAccount.trim()
    if (query.merchantName?.trim()) params.merchantName = query.merchantName.trim()
    merchants.value = await payProductApi.getMerchants(props.productId, params)
  } finally {
    loading.value = false
  }
}

function onOpen() {
  resetQuery()
}

function openEditForm(row: ProductMerchantRate) {
  editingRow.value = row
  editForm.merchantRate = row.bound
    ? displayPayMerchantRate(row.merchantRate)
    : suggestPayMerchantRate(row.productDefaultRate)
  editForm.singleFee = row.bound
    ? (row.singleFee ?? 0)
    : (row.productDefaultSingleFee ?? 0)
  editDialogVisible.value = true
}

async function saveRate() {
  if (!editingRow.value) return
  const rateError = payMerchantRateError(editForm.merchantRate, editingRow.value.agentPayRate)
  if (rateError) {
    ElMessage.warning(rateError)
    return
  }
  saving.value = true
  try {
    await payProductApi.updateMerchantRate(props.productId, editingRow.value.merchantId, {
      merchantRate: editForm.merchantRate,
      singleFee: editForm.singleFee,
    })
    ElMessage.success(editingRow.value.bound ? '费率已更新' : '已绑定')
    editDialogVisible.value = false
    await loadMerchants()
  } finally {
    saving.value = false
  }
}

async function handleUnbind(row: ProductMerchantRate) {
  try {
    await ElMessageBox.confirm(
      `确定解绑商户「${row.merchantName}」？解绑后该商户将无法使用此产品下单。`,
      '解绑确认',
      { type: 'warning' },
    )
  } catch {
    return
  }
  unbindingId.value = row.merchantId
  try {
    await payProductApi.unbindMerchant(props.productId, row.merchantId)
    ElMessage.success('已解绑')
    await loadMerchants()
  } finally {
    unbindingId.value = null
  }
}

async function handleBindAll() {
  try {
    await ElMessageBox.confirm(
      '将所有未绑定商户绑定到该产品，已绑定的不受影响。费率使用产品默认建议值。',
      '全部绑定',
      { type: 'warning', confirmButtonText: '确认绑定' },
    )
  } catch {
    return
  }
  bindingAll.value = true
  try {
    await payProductApi.bindAllMerchants(props.productId)
    ElMessage.success('已全部绑定')
    await loadMerchants()
  } finally {
    bindingAll.value = false
  }
}

async function handleUnbindAll() {
  try {
    await ElMessageBox.confirm(
      '将所有商户从该产品解绑。解绑后这些商户将无法使用此产品下单。',
      '全部解绑',
      { type: 'warning', confirmButtonText: '确认解绑' },
    )
  } catch {
    return
  }
  unbindingAll.value = true
  try {
    await payProductApi.unbindAllMerchants(props.productId)
    ElMessage.success('已全部解绑')
    await loadMerchants()
  } finally {
    unbindingAll.value = false
  }
}
</script>

<style scoped>
.toolbar { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
.empty-tip { margin: 12px 0 0; font-size: 13px; color: #334155; text-align: center; }
.text-muted { color: #334155; font-size: 12px; }
.form-hint { margin: 4px 0 0; font-size: 12px; color: #334155; line-height: 1.4; }
.rate-input { display: flex; align-items: center; gap: 8px; width: 100%; }
.rate-suffix { color: #334155; font-size: 13px; flex-shrink: 0; }
.table-actions { display: flex; justify-content: center; gap: 0; }
</style>
