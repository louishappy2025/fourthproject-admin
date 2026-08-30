<template>
  <el-dialog
    :model-value="modelValue"
    :title="`批量绑定商户费率${productName ? ` — ${productName}` : ''}`"
    width="820px"
    append-to-body
    :close-on-click-modal="false"
    @update:model-value="$emit('update:modelValue', $event)"
    @open="onOpen"
  >
    <p class="hint">
      修改顶部默认费率/单笔费会同步到下方未手动调整的行；费率输入为含代理佣金的合计值。
      未绑定商户会按产品默认建议值预填（有代理时需另行加上代理佣金）。
    </p>

    <el-form inline class="default-form" label-width="88px">
      <el-form-item label="默认费率">
        <el-input-number v-model="defaults.merchantRate" :min="0" :max="1" :step="0.001" :precision="4" size="small" />
      </el-form-item>
      <el-form-item label="默认单笔费">
        <el-input-number v-model="defaults.singleFee" :min="0" :precision="2" size="small" />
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
      <el-table-column label="商户费率" min-width="130">
        <template #default="{ row }">
          <el-input-number
            v-model="row.merchantRate"
            :min="0"
            :max="1"
            :step="0.001"
            :precision="4"
            size="small"
            style="width: 100%"
            @change="markRateManual(row)"
          />
        </template>
      </el-table-column>
      <el-table-column label="单笔费" min-width="110">
        <template #default="{ row }">
          <el-input-number
            v-model="row.singleFee"
            :min="0"
            :precision="2"
            size="small"
            style="width: 100%"
            @change="markFeeManual(row)"
          />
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
        提交（{{ selectedRows.length }}）
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import type { TableInstance } from 'element-plus'
import SearchBar from '@/components/common/SearchBar.vue'
import { payMerchantApi } from '@/api/merchant'
import { payProductApi } from '@/api/product'
import {
  displayPayMerchantRate,
  formatPayMerchantRatePct,
  suggestPayMerchantRate,
} from '@/utils/payMerchantRate'
import type { ProductMerchantRate, ProductMerchantRateBatchForm } from '@/types'

interface BatchRow {
  merchantId: number
  merchantAccount: string
  merchantName: string
  merchantStatus: number
  merchantRate: number
  singleFee: number
  agentPayRate: number | null
  rateManual: boolean
  feeManual: boolean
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
const defaults = reactive({ merchantRate: 0, singleFee: 0 })
const rows = ref<BatchRow[]>([])
const selectedRows = ref<BatchRow[]>([])
const tableRef = ref<TableInstance>()
const query = reactive({ merchantAccount: '', merchantName: '' })
let syncingDefaults = false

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
  // computed handles filtering; keep selection across filter via reserve-selection
}

function resetQuery() {
  Object.assign(query, { merchantAccount: '', merchantName: '' })
}

function markRateManual(row: BatchRow) {
  if (syncingDefaults) return
  row.rateManual = true
}

function markFeeManual(row: BatchRow) {
  if (syncingDefaults) return
  row.feeManual = true
}

function syncDefaultsToRows() {
  syncingDefaults = true
  for (const row of rows.value) {
    if (!row.rateManual) row.merchantRate = defaults.merchantRate
    if (!row.feeManual) row.singleFee = defaults.singleFee
  }
  nextTick(() => { syncingDefaults = false })
}

watch(() => defaults.merchantRate, syncDefaultsToRows)
watch(() => defaults.singleFee, syncDefaultsToRows)

async function onOpen() {
  loading.value = true
  selectedRows.value = []
  resetQuery()
  Object.assign(defaults, { merchantRate: 0, singleFee: 0 })
  try {
    const [merchants, boundRates, productDetail] = await Promise.all([
      payMerchantApi.getOptions(),
      payProductApi.getMerchants(props.productId),
      payProductApi.getDetail(props.productId),
    ])
    const productDefaultRate = productDetail.defaultMerchantRate
    const productDefaultSingleFee = productDetail.defaultSingleFee
    const sampleBound = boundRates[0]
    const fallbackProductDefaultRate = sampleBound?.productDefaultRate ?? productDefaultRate
    const fallbackProductDefaultSingleFee = sampleBound?.productDefaultSingleFee ?? productDefaultSingleFee

    const rateMap = new Map<number, ProductMerchantRate>()
    for (const r of boundRates) rateMap.set(r.merchantId, r)

    rows.value = (merchants || []).map(m => {
      const existing = rateMap.get(m.id)
      const agentPayRate = existing?.agentPayRate ?? null
      const merchantRate = existing
        ? displayPayMerchantRate(existing.merchantRate, existing.agentPayRate)
        : suggestPayMerchantRate(fallbackProductDefaultRate, agentPayRate)
      const singleFee = existing
        ? (existing.singleFee ?? 0)
        : (fallbackProductDefaultSingleFee ?? defaults.singleFee)
      return {
        merchantId: m.id,
        merchantAccount: m.account,
        merchantName: m.merchantName,
        merchantStatus: m.status,
        merchantRate,
        singleFee,
        agentPayRate,
        rateManual: false,
        feeManual: false,
        bound: !!existing,
      }
    })
    await nextTick()
    tableRef.value?.clearSelection()
    for (const row of rows.value) {
      if (!row.bound) tableRef.value?.toggleRowSelection(row, true)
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
  const payload: ProductMerchantRateBatchForm = {
    defaultMerchantRate: defaults.merchantRate,
    defaultSingleFee: defaults.singleFee,
    items: selectedRows.value.map(row => {
      const item: ProductMerchantRateBatchForm['items'][number] = { merchantId: row.merchantId }
      if (row.merchantRate !== defaults.merchantRate) {
        item.merchantRate = row.merchantRate
      }
      if (row.singleFee !== defaults.singleFee) {
        item.singleFee = row.singleFee
      }
      return item
    }),
  }
  saving.value = true
  try {
    await payProductApi.batchMerchants(props.productId, payload)
    ElMessage.success('批量绑定成功')
    emit('update:modelValue', false)
    emit('success')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.hint { margin: 0 0 12px; font-size: 13px; color: #64748b; }
.default-form { margin-bottom: 12px; }
.text-muted { color: #94a3b8; font-size: 12px; }
.agent-tag { font-size: 12px; color: #64748b; }
</style>
