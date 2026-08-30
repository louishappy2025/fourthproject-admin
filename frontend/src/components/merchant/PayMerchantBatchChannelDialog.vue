<template>
  <el-dialog
    :model-value="modelValue"
    :title="`通道绑定${merchantName ? ` — ${merchantName}` : ''}`"
    width="820px"
    append-to-body
    :close-on-click-modal="false"
    @update:model-value="$emit('update:modelValue', $event)"
    @open="onOpen"
  >
    <p class="hint">
      <template v-if="canEdit">
        勾选通道后统一提交。默认费率/单笔费留空表示不覆盖（沿用商户-产品费率）；权重默认 1。
        若商户存在启用的通道绑定，选路仅在这些通道中按权重加权随机。
      </template>
      <template v-else>
        当前为只读查看。若商户存在启用的通道绑定，选路仅在这些通道中按权重加权随机。
      </template>
    </p>

    <el-form v-if="canEdit" inline class="default-form" label-width="96px">
      <el-form-item label="默认费率">
        <el-input-number
          v-model="defaults.merchantRate"
          :min="0"
          :max="1"
          :step="0.001"
          :precision="4"
          size="small"
          :disabled="!defaults.rateEnabled"
        />
        <el-checkbox v-model="defaults.rateEnabled" style="margin-left: 8px">覆盖</el-checkbox>
      </el-form-item>
      <el-form-item label="默认单笔费">
        <el-input-number
          v-model="defaults.singleFee"
          :min="0"
          :precision="2"
          size="small"
          :disabled="!defaults.feeEnabled"
        />
        <el-checkbox v-model="defaults.feeEnabled" style="margin-left: 8px">覆盖</el-checkbox>
      </el-form-item>
    </el-form>

    <el-table
      ref="tableRef"
      v-loading="loading"
      :data="rows"
      size="small"
      style="width: 100%"
      max-height="420"
      row-key="channelId"
      @selection-change="onSelectionChange"
    >
      <el-table-column v-if="canEdit" type="selection" width="42" reserve-selection />
      <el-table-column label="通道" prop="channelName" min-width="140" show-overflow-tooltip />
      <el-table-column v-if="canEdit" label="状态" width="72" align="center">
        <template #default="{ row }">
          <el-tag :type="row.channelStatus ? 'success' : 'info'" size="small">{{ row.channelStatus ? '启用' : '禁用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="canEdit" label="已绑定" width="72" align="center">
        <template #default="{ row }">
          <el-tag v-if="row.bound" type="warning" size="small">是</el-tag>
          <span v-else class="text-muted">否</span>
        </template>
      </el-table-column>
      <el-table-column label="权重" width="110" align="center">
        <template #default="{ row }">
          <el-input-number
            v-if="canEdit"
            v-model="row.weight"
            :min="1"
            :max="10000"
            :step="1"
            size="small"
            style="width: 100%"
          />
          <span v-else>{{ row.weight }}</span>
        </template>
      </el-table-column>
      <el-table-column label="费率覆盖" min-width="100" align="right">
        <template #default="{ row }">
          <div v-if="canEdit" class="override-cell">
            <el-checkbox v-model="row.rateOverride" @change="onRateOverrideToggle(row)" />
            <el-input-number
              v-if="row.rateOverride"
              v-model="row.merchantRate"
              :min="0"
              :max="1"
              :step="0.001"
              :precision="4"
              size="small"
              style="flex: 1"
            />
          </div>
          <span v-else>{{ formatRateOverride(row.merchantRate) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="单笔费覆盖" min-width="100" align="right">
        <template #default="{ row }">
          <div v-if="canEdit" class="override-cell">
            <el-checkbox v-model="row.feeOverride" @change="onFeeOverrideToggle(row)" />
            <el-input-number
              v-if="row.feeOverride"
              v-model="row.singleFee"
              :min="0"
              :precision="2"
              size="small"
              style="flex: 1"
            />
          </div>
          <span v-else>{{ formatFeeOverride(row.singleFee) }}</span>
        </template>
      </el-table-column>
      <el-table-column v-if="!canEdit" label="绑定状态" width="88" align="center">
        <template #default="{ row }">
          <el-tag :type="row.bindingStatus ? 'success' : 'info'" size="small">{{ row.bindingStatus ? '启用' : '禁用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="canEdit" label="操作" width="72" align="center" fixed="right">
        <template #default="{ row }">
          <el-button
            v-if="row.bound"
            text
            type="danger"
            size="small"
            :loading="unbindingId === row.channelId"
            @click="handleUnbind(row)"
          >解绑</el-button>
        </template>
      </el-table-column>
    </el-table>
    <p v-if="!loading && !canEdit && rows.length === 0" class="empty-tip">暂无通道绑定</p>

    <template #footer>
      <el-button @click="$emit('update:modelValue', false)">{{ canEdit ? '取消' : '关闭' }}</el-button>
      <el-button
        v-if="canEdit"
        type="primary"
        :loading="saving"
        :disabled="selectedRows.length === 0"
        @click="handleSubmit"
      >
        提交（{{ selectedRows.length }}）
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, reactive, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { TableInstance } from 'element-plus'
import { payMerchantApi } from '@/api/merchant'
import { payChannelApi } from '@/api/channel'
import { formatCnyYuan } from '@/utils/amountFormat'
import type { MerchantChannel, MerchantChannelBatchForm } from '@/types'

interface BatchRow {
  channelId: number
  channelName: string
  channelStatus: number
  bindingStatus: number
  weight: number
  merchantRate: number | null
  singleFee: number | null
  rateOverride: boolean
  feeOverride: boolean
  bound: boolean
}

const props = withDefaults(defineProps<{
  modelValue: boolean
  merchantId: number
  merchantName?: string
  /** 需 pay.merchant.set_channel；否则只读展示已绑定通道（pay.merchant.view） */
  canEdit?: boolean
}>(), {
  canEdit: true,
})

const emit = defineEmits<{
  (e: 'update:modelValue', v: boolean): void
  (e: 'success'): void
}>()

const loading = ref(false)
const saving = ref(false)
const unbindingId = ref<number | null>(null)
const defaults = reactive({
  rateEnabled: false,
  feeEnabled: false,
  merchantRate: 0.018,
  singleFee: 0,
})
const rows = ref<BatchRow[]>([])
const selectedRows = ref<BatchRow[]>([])
const tableRef = ref<TableInstance>()

function formatRateOverride(val: number | null | undefined) {
  return val != null ? `${(val * 100).toFixed(2)}%` : '不覆盖'
}

function formatFeeOverride(val: number | null | undefined) {
  return val != null && val > 0 ? formatCnyYuan(val) : '不覆盖'
}

function onSelectionChange(selection: BatchRow[]) {
  selectedRows.value = selection
}

function onRateOverrideToggle(row: BatchRow) {
  if (!row.rateOverride) row.merchantRate = 0.018
  else if (row.merchantRate == null) row.merchantRate = 0.018
}

function onFeeOverrideToggle(row: BatchRow) {
  if (!row.feeOverride) row.singleFee = 0
  else if (row.singleFee == null) row.singleFee = 0
}

function mapBindingRow(item: MerchantChannel, channelStatus = 1): BatchRow {
  return {
    channelId: item.channelId,
    channelName: item.channelName,
    channelStatus,
    bindingStatus: item.status,
    weight: item.weight,
    merchantRate: item.merchantRate,
    singleFee: item.singleFee,
    rateOverride: item.merchantRate != null,
    feeOverride: item.singleFee != null,
    bound: true,
  }
}

async function onOpen() {
  await loadRows()
}

async function loadRows() {
  loading.value = true
  selectedRows.value = []
  Object.assign(defaults, { rateEnabled: false, feeEnabled: false, merchantRate: 0.018, singleFee: 0 })
  try {
    if (!props.canEdit) {
      const bindings = await payMerchantApi.getChannels(props.merchantId)
      rows.value = (bindings || []).map(item => mapBindingRow(item))
      return
    }

    const [channels, bindings] = await Promise.all([
      payChannelApi.getOptions(),
      payMerchantApi.getChannels(props.merchantId),
    ])
    const bindingMap = new Map<number, MerchantChannel>()
    for (const item of bindings) bindingMap.set(item.channelId, item)
    rows.value = (channels || []).map(c => {
      const existing = bindingMap.get(c.id)
      if (existing) return mapBindingRow(existing, c.status)
      return {
        channelId: c.id,
        channelName: c.channelName,
        channelStatus: c.status,
        bindingStatus: 0,
        weight: 100,
        merchantRate: 0.018,
        singleFee: 0,
        rateOverride: false,
        feeOverride: false,
        bound: false,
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

async function handleUnbind(row: BatchRow) {
  try {
    await ElMessageBox.confirm(`确定解绑通道「${row.channelName}」？`, '解绑确认', { type: 'warning' })
  } catch {
    return
  }
  unbindingId.value = row.channelId
  try {
    await payMerchantApi.deleteChannel(props.merchantId, row.channelId)
    ElMessage.success('已解绑')
    emit('success')
    await loadRows()
  } finally {
    unbindingId.value = null
  }
}

async function handleSubmit() {
  if (selectedRows.value.length === 0) {
    ElMessage.warning('请至少勾选一个通道')
    return
  }
  const payload: MerchantChannelBatchForm = {
    items: selectedRows.value.map(row => {
      const item: MerchantChannelBatchForm['items'][number] = {
        channelId: row.channelId,
        weight: row.weight,
      }
      if (row.rateOverride && row.merchantRate != null) item.merchantRate = row.merchantRate
      if (row.feeOverride && row.singleFee != null) item.singleFee = row.singleFee
      return item
    }),
  }
  if (defaults.rateEnabled) payload.defaultMerchantRate = defaults.merchantRate
  if (defaults.feeEnabled) payload.defaultSingleFee = defaults.singleFee

  saving.value = true
  try {
    await payMerchantApi.batchChannels(props.merchantId, payload)
    ElMessage.success('通道绑定成功')
    emit('success')
    await loadRows()
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.hint { margin: 0 0 12px; font-size: 13px; color: #64748b; line-height: 1.5; }
.default-form { margin-bottom: 12px; }
.text-muted { color: #94a3b8; font-size: 12px; }
.empty-tip { margin: 12px 0 0; font-size: 13px; color: #94a3b8; text-align: center; }
.override-cell { display: flex; align-items: center; gap: 6px; }
</style>
