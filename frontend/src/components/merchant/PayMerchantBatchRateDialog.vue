<template>
  <el-dialog
    :model-value="modelValue"
    :title="`批量绑定产品费率${merchantName ? ` — ${merchantName}` : ''}`"
    width="780px"
    :close-on-click-modal="false"
    @update:model-value="$emit('update:modelValue', $event)"
    @open="onOpen"
  >
    <p class="hint">
      修改顶部默认费率/单笔费会同步到下方未手动调整的行；费率输入为含代理佣金的合计值。
      未绑定产品会按产品默认建议值 + 代理佣金预填。
    </p>

    <el-form inline class="default-form" label-width="88px">
      <el-form-item label="默认费率">
        <el-input-number v-model="defaults.merchantRate" :min="0" :max="1" :step="0.001" :precision="4" size="small" />
      </el-form-item>
      <el-form-item label="默认单笔费">
        <el-input-number v-model="defaults.singleFee" :min="0" :precision="2" size="small" />
      </el-form-item>
    </el-form>

    <el-table
      ref="tableRef"
      v-loading="loading"
      :data="rows"
      size="small"
      style="width: 100%"
      max-height="420"
      @selection-change="onSelectionChange"
    >
      <el-table-column type="selection" width="42" />
      <el-table-column label="产品" prop="productName" min-width="120" show-overflow-tooltip />
      <el-table-column label="状态" width="72" align="center">
        <template #default="{ row }">
          <el-tag :type="row.status ? 'success' : 'info'" size="small">{{ row.status ? '启用' : '禁用' }}</el-tag>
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
import { ref, reactive, watch, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import type { TableInstance } from 'element-plus'
import { payMerchantApi } from '@/api/merchant'
import { payProductApi } from '@/api/product'
import {
  displayPayMerchantRate,
  formatPayMerchantRatePct,
  suggestPayMerchantRate,
} from '@/utils/payMerchantRate'
import type { MerchantRate, MerchantRateBatchForm, Product } from '@/types'

interface BatchRow {
  productId: number
  productName: string
  status: number
  merchantRate: number
  singleFee: number
  agentPayRate: number | null
  rateManual: boolean
  feeManual: boolean
  bound: boolean
}

const props = defineProps<{
  modelValue: boolean
  merchantId: number
  merchantName?: string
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
let syncingDefaults = false
let merchantAgentPayRate: number | null = null

function rateLineProductId(rate: MerchantRate): number {
  return rate.productId ?? rate.payProductId ?? rate.withdrawProductId ?? 0
}

function resolveRowRate(existing: MerchantRate | undefined, productDefaultRate?: number | null): number {
  if (existing) {
    return displayPayMerchantRate(existing.merchantRate, existing.agentPayRate)
  }
  return suggestPayMerchantRate(productDefaultRate, merchantAgentPayRate)
}

function resolveRowFee(existing: MerchantRate | undefined, productDefaultSingleFee?: number | null): number {
  if (existing) return existing.singleFee ?? 0
  return productDefaultSingleFee ?? defaults.singleFee
}

function onSelectionChange(selection: BatchRow[]) {
  selectedRows.value = selection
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
  Object.assign(defaults, { merchantRate: 0, singleFee: 0 })
  merchantAgentPayRate = null
  try {
    const [products, rates, productPage] = await Promise.all([
      payProductApi.getOptions(),
      payMerchantApi.getRates(props.merchantId),
      payProductApi.getList({ pageNumber: 1, pageSize: 500 }),
    ])
    const productDefaultMap = new Map<number, Product>()
    for (const p of productPage.records) productDefaultMap.set(p.id, p)

    const rateMap = new Map<number, MerchantRate>()
    for (const rate of rates) {
      const pid = rateLineProductId(rate)
      if (pid > 0) rateMap.set(pid, rate)
    }
    merchantAgentPayRate = rates.find(r => r.agentPayRate != null)?.agentPayRate ?? null

    rows.value = (products || []).map(p => {
      const existing = rateMap.get(p.id)
      const productMeta = productDefaultMap.get(p.id)
      const productDefaultRate = existing?.productDefaultRate ?? productMeta?.defaultMerchantRate
      const productDefaultSingleFee = existing?.productDefaultSingleFee ?? productMeta?.defaultSingleFee
      const agentPayRate = existing?.agentPayRate ?? merchantAgentPayRate
      return {
        productId: p.id,
        productName: p.productName,
        status: p.status,
        merchantRate: resolveRowRate(existing, productDefaultRate),
        singleFee: resolveRowFee(existing, productDefaultSingleFee),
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
    ElMessage.warning('请至少勾选一个产品')
    return
  }
  const payload: MerchantRateBatchForm = {
    defaultMerchantRate: defaults.merchantRate,
    defaultSingleFee: defaults.singleFee,
    items: selectedRows.value.map(row => {
      const item: MerchantRateBatchForm['items'][number] = { productId: row.productId }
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
    await payMerchantApi.batchRates(props.merchantId, payload)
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
