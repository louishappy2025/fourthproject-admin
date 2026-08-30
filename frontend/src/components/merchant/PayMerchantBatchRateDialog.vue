<template>
  <el-dialog
    :model-value="modelValue"
    :title="`批量绑定产品费率${merchantName ? ` — ${merchantName}` : ''}`"
    width="720px"
    :close-on-click-modal="false"
    @update:model-value="$emit('update:modelValue', $event)"
    @open="onOpen"
  >
    <p class="hint">修改顶部默认费率/单笔费会同步到下方未手动调整的行；勾选后统一提交，已绑定会更新、未绑定会新建。</p>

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
import type { MerchantRate, MerchantRateBatchForm } from '@/types'

interface BatchRow {
  productId: number
  productName: string
  status: number
  merchantRate: number
  singleFee: number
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

function rateLineProductId(rate: MerchantRate): number {
  return rate.productId ?? rate.payProductId ?? rate.withdrawProductId ?? 0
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
  try {
    const [products, rates] = await Promise.all([
      payProductApi.getOptions(),
      payMerchantApi.getRates(props.merchantId),
    ])
    const rateMap = new Map<number, MerchantRate>()
    for (const rate of rates) {
      const pid = rateLineProductId(rate)
      if (pid > 0) rateMap.set(pid, rate)
    }
    rows.value = (products || []).map(p => {
      const existing = rateMap.get(p.id)
      return {
        productId: p.id,
        productName: p.productName,
        status: p.status,
        merchantRate: existing?.merchantRate ?? defaults.merchantRate,
        singleFee: existing?.singleFee ?? defaults.singleFee,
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
</style>
