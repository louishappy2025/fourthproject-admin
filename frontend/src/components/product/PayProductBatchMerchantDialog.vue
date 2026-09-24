<template>
  <el-dialog
    :model-value="modelValue"
    :title="`批量调整商户费率${productName ? ` — ${productName}` : ''}`"
    width="780px"
    append-to-body
    :close-on-click-modal="false"
    @update:model-value="$emit('update:modelValue', $event)"
    @open="onOpen"
  >
    <p class="hint">
      对已选商户设置统一费率（含代理佣金的合计值）；尚未绑定该产品的商户会自动建立绑定。
    </p>

    <el-form inline class="rate-form" label-width="88px">
      <el-form-item label="统一费率" required>
        <div class="rate-input">
          <el-input-number
            v-model="merchantRatePct"
            :min="0"
            :max="100"
            :step="0.01"
            :precision="2"
            placeholder="如 1 表示 1%"
            size="small"
          />
          <span class="rate-suffix">%</span>
        </div>
      </el-form-item>
      <el-form-item label="单笔费">
        <el-input-number v-model="form.singleFee" :min="0" :precision="2" size="small" />
      </el-form-item>
    </el-form>

    <SearchBar :model="query as Record<string, unknown>" @search="filterRows" @reset="resetQuery">
      <el-form-item label="商户号">
        <el-input v-model="query.merchantAccount" placeholder="模糊搜索" clearable style="width: 140px" />
      </el-form-item>
      <el-form-item label="商户名">
        <el-input v-model="query.merchantName" placeholder="模糊搜索" clearable style="width: 140px" />
      </el-form-item>
    </SearchBar>

    <el-table
      ref="tableRef"
      v-loading="loading"
      :data="filteredRows"
      size="small"
      style="width: 100%"
      max-height="420"
      row-key="merchantId"
      @selection-change="onSelectionChange"
    >
      <el-table-column type="selection" width="42" reserve-selection />
      <el-table-column label="商户号" prop="merchantAccount" min-width="110" show-overflow-tooltip />
      <el-table-column label="商户名称" prop="merchantName" min-width="120" show-overflow-tooltip />
      <el-table-column label="状态" width="72" align="center">
        <template #default="{ row }">
          <el-tag :type="row.merchantStatus ? 'success' : 'info'" size="small">{{ row.merchantStatus ? '正常' : '禁用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="已绑定" width="72" align="center">
        <template #default="{ row }">
          <el-tag v-if="row.bound" type="warning" size="small">是</el-tag>
          <span v-else class="text-muted">否</span>
        </template>
      </el-table-column>
      <el-table-column label="当前费率" min-width="100" align="right">
        <template #default="{ row }">
          <span v-if="row.bound">{{ formatPayMerchantRatePct(displayPayMerchantRate(row.currentMerchantRate, row.agentPayRate)) }}</span>
          <span v-else class="text-muted">—</span>
        </template>
      </el-table-column>
      <el-table-column label="代理" width="80" align="right">
        <template #default="{ row }">
          <span v-if="row.agentPayRate != null && row.agentPayRate > 0" class="agent-tag">
            {{ formatPayMerchantRatePct(row.agentPayRate) }}
          </span>
          <span v-else class="text-muted">—</span>
        </template>
      </el-table-column>
    </el-table>

    <template #footer>
      <el-button @click="$emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" :loading="saving" :disabled="selectedRows.length === 0" @click="handleSubmit">
        确认调整（{{ selectedRows.length }}）
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, reactive, computed, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import type { TableInstance } from 'element-plus'
import SearchBar from '@/components/common/SearchBar.vue'
import { payMerchantApi } from '@/api/merchant'
import { payProductApi } from '@/api/product'
import {
  displayPayMerchantRate,
  formatPayMerchantRatePct,
  pctInputToRate,
  rateToPctInput,
  suggestPayMerchantRate,
} from '@/utils/payMerchantRate'
import type { ProductMerchantRate } from '@/types'

interface BatchRow {
  merchantId: number
  merchantAccount: string
  merchantName: string
  merchantStatus: number
  currentMerchantRate: number
  agentPayRate: number | null
  bound: boolean
}

const props = defineProps<{
  modelValue: boolean
  productId: number
  productName?: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', v: boolean): void
  (e: 'success'): void
}>()

const loading = ref(false)
const saving = ref(false)
const form = reactive({ merchantRate: 0, singleFee: 0 })
const merchantRatePct = computed({
  get: () => rateToPctInput(form.merchantRate) ?? 0,
  set: (v: number | undefined | null) => {
    form.merchantRate = pctInputToRate(v) ?? 0
  },
})
const rows = ref<BatchRow[]>([])
const selectedRows = ref<BatchRow[]>([])
const tableRef = ref<TableInstance>()
const query = reactive({ merchantAccount: '', merchantName: '' })

const filteredRows = computed(() => {
  const account = query.merchantAccount.trim().toLowerCase()
  const name = query.merchantName.trim().toLowerCase()
  return rows.value.filter(row => {
    if (account && !row.merchantAccount.toLowerCase().includes(account)) return false
    if (name && !row.merchantName.toLowerCase().includes(name)) return false
    return true
  })
})

function onSelectionChange(selection: BatchRow[]) {
  selectedRows.value = selection
}

function filterRows() {
  // computed handles filtering
}

function resetQuery() {
  Object.assign(query, { merchantAccount: '', merchantName: '' })
}

async function onOpen() {
  loading.value = true
  selectedRows.value = []
  resetQuery()
  Object.assign(form, { merchantRate: 0, singleFee: 0 })
  try {
    const [merchants, boundRates, productDetail] = await Promise.all([
      payMerchantApi.getOptions(),
      payProductApi.getMerchants(props.productId),
      payProductApi.getDetail(props.productId),
    ])
    const productDefaultRate = productDetail.defaultMerchantRate
    const productDefaultSingleFee = productDetail.defaultSingleFee ?? 0

    const rateMap = new Map<number, ProductMerchantRate>()
    for (const r of boundRates) rateMap.set(r.merchantId, r)

    form.merchantRate = suggestPayMerchantRate(productDefaultRate, null)
    form.singleFee = productDefaultSingleFee

    rows.value = (merchants || []).map(m => {
      const existing = rateMap.get(m.id)
      return {
        merchantId: m.id,
        merchantAccount: m.account,
        merchantName: m.merchantName,
        merchantStatus: m.status,
        currentMerchantRate: existing?.merchantRate ?? 0,
        agentPayRate: existing?.agentPayRate ?? null,
        bound: !!existing,
      }
    })
    await nextTick()
    tableRef.value?.clearSelection()
    for (const row of rows.value) {
      tableRef.value?.toggleRowSelection(row, true)
    }
  } finally {
    loading.value = false
  }
}

async function handleSubmit() {
  if (selectedRows.value.length === 0) {
    ElMessage.warning('请至少勾选一个商户')
    return
  }
  saving.value = true
  try {
    await payProductApi.batchMerchants(props.productId, {
      merchantRate: form.merchantRate,
      singleFee: form.singleFee,
      merchantIds: selectedRows.value.map(row => row.merchantId),
    })
    ElMessage.success('批量调整成功')
    emit('update:modelValue', false)
    emit('success')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.hint { margin: 0 0 12px; font-size: 13px; color: #64748b; }
.rate-form { margin-bottom: 12px; }
.rate-input { display: flex; align-items: center; gap: 6px; }
.rate-suffix { color: #64748b; font-size: 13px; flex-shrink: 0; }
.text-muted { color: #94a3b8; font-size: 12px; }
.agent-tag { font-size: 12px; color: #64748b; }
</style>
