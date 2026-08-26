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
      <el-button type="primary" plain size="small" :loading="bindingAll" @click="handleBindAll">绑定全部商户</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="loadMerchants" @reset="resetQuery">
      <el-form-item label="商户号">
        <el-input v-model="query.merchantAccount" placeholder="模糊搜索" clearable style="width: 140px" />
      </el-form-item>
      <el-form-item label="商户名">
        <el-input v-model="query.merchantName" placeholder="模糊搜索" clearable style="width: 140px" />
      </el-form-item>
    </SearchBar>

    <el-table v-loading="loading" :data="merchants" size="small" style="width: 100%" max-height="480">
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
      <el-table-column label="商户费率" width="88" align="right">
        <template #default="{ row }">{{ (row.merchantRate * 100).toFixed(2) }}%</template>
      </el-table-column>
      <el-table-column label="单笔费" width="80" align="right">
        <template #default="{ row }">{{ row.singleFee > 0 ? formatCnyYuan(row.singleFee) : '—' }}</template>
      </el-table-column>
      <el-table-column label="更新时间" prop="updatedAt" min-width="150" show-overflow-tooltip />
      <el-table-column v-if="canEdit" label="操作" width="120" fixed="right" align="center">
        <template #default="{ row }">
          <div class="table-actions">
            <el-button text type="warning" size="small" @click="openEditForm(row)">修改</el-button>
            <el-button text type="danger" size="small" :loading="unbindingId === row.merchantId" @click="handleUnbind(row)">解绑</el-button>
          </div>
        </template>
      </el-table-column>
    </el-table>
    <p v-if="!loading && merchants.length === 0" class="empty-tip">暂无已配置费率的商户</p>

    <el-dialog
      v-model="editDialogVisible"
      :title="`修改「${editingRow?.merchantName ?? ''}」费率`"
      width="400px"
      append-to-body
      :close-on-click-modal="false"
    >
      <el-form label-width="90px">
        <el-form-item label="商户费率" required>
          <el-input-number
            v-model="editForm.merchantRate"
            :min="0"
            :max="1"
            :step="0.001"
            :precision="4"
            style="width: 100%"
          />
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
</template>

<script setup lang="ts">
import { ref, reactive, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import SearchBar from '@/components/common/SearchBar.vue'
import { payProductApi } from '@/api/product'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import { formatCnyYuan } from '@/utils/amountFormat'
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
const unbindingId = ref<number | null>(null)
const merchants = ref<ProductMerchantRate[]>([])
const query = reactive<ProductMerchantRateQuery>({ merchantAccount: '', merchantName: '' })

const editDialogVisible = ref(false)
const editingRow = ref<ProductMerchantRate | null>(null)
const editForm = reactive({ merchantRate: 0, singleFee: 0 })

function resetQuery() {
  Object.assign(query, { merchantAccount: '', merchantName: '' })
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
  editForm.merchantRate = row.merchantRate
  editForm.singleFee = row.singleFee ?? 0
  editDialogVisible.value = true
}

async function saveRate() {
  if (!editingRow.value) return
  saving.value = true
  try {
    await payProductApi.updateMerchantRate(props.productId, editingRow.value.merchantId, {
      merchantRate: editForm.merchantRate,
      singleFee: editForm.singleFee,
    })
    ElMessage.success('费率已更新')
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
      '将绑定所有启用的代收商户到该产品。已绑定的商户不会覆盖现有费率，新绑定默认费率为 0，确定继续？',
      '绑定全部商户',
      { type: 'info' },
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
</script>

<style scoped>
.toolbar { margin-bottom: 8px; }
.empty-tip { margin: 12px 0 0; font-size: 13px; color: #94a3b8; text-align: center; }
</style>
