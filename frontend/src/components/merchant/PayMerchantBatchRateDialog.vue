<template>
  <el-dialog
    :model-value="modelValue"
    :title="`批量绑定/解绑产品${merchantName ? ` — ${merchantName}` : ''}`"
    width="860px"
    :close-on-click-modal="false"
    @update:model-value="$emit('update:modelValue', $event)"
    @open="onOpen"
  >
    <el-tabs v-model="activeTab">
      <el-tab-pane label="批量绑定" name="bind">
        <p class="hint">
          勾选产品并设置费率（含代理佣金合计值）后保存；已绑定产品会更新费率（upsert）。统一费率框输入 X 后，未手动调整的行自动设为 X + 代理佣金。
        </p>

        <el-form inline class="default-form" label-width="88px">
          <el-form-item label="统一费率">
            <el-input-number
              v-model="unifiedBaseRate"
              :min="0"
              :max="1"
              :step="0.0001"
              :precision="PAY_MERCHANT_RATE_DECIMALS"
              size="small"
              @change="onUnifiedRateChange"
            />
          </el-form-item>
          <el-form-item label="统一单笔费">
            <el-input-number
              v-model="unifiedSingleFee"
              :min="0"
              :precision="2"
              size="small"
              @change="onUnifiedFeeChange"
            />
          </el-form-item>
        </el-form>
        <p v-if="agentRateHint" class="form-hint">{{ agentRateHint }}（统一费率不含代理，行内费率为合计值）</p>

        <el-table
          ref="bindTableRef"
          v-loading="loading"
          :data="bindRows"
          size="small"
          style="width: 100%"
          max-height="420"
          row-key="productId"
          @selection-change="onBindSelectionChange"
        >
          <el-table-column type="selection" width="42" reserve-selection />
          <el-table-column label="产品" prop="productName" min-width="120" show-overflow-tooltip />
          <el-table-column label="状态" width="72" align="center">
            <template #default="{ row }">
              <el-tag :type="row.status ? 'success' : 'info'" size="small">{{ row.status ? '启用' : '禁用' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="建议费率" width="88" align="right">
            <template #default="{ row }">
              {{ row.suggestedRate != null ? formatPayMerchantRatePct(row.suggestedRate) : '—' }}
            </template>
          </el-table-column>
          <el-table-column label="已绑定" width="72" align="center">
            <template #default="{ row }">
              <el-tag v-if="row.alreadyBound" type="warning" size="small">是</el-tag>
              <span v-else class="text-muted">否</span>
            </template>
          </el-table-column>
          <el-table-column label="商户费率" min-width="130">
            <template #default="{ row }">
              <el-input-number
                v-model="row.merchantRate"
                :min="0"
                :max="1"
                :step="0.0001"
                :precision="PAY_MERCHANT_RATE_DECIMALS"
                size="small"
                style="width: 100%"
                @change="onRowRateChange(row)"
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
                @change="onRowFeeChange(row)"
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
      </el-tab-pane>

      <el-tab-pane label="批量解绑" name="unbind">
        <p class="hint">勾选要解绑的产品；未绑定的产品会被静默跳过。</p>
        <el-table
          ref="unbindTableRef"
          v-loading="loading"
          :data="unbindRows"
          size="small"
          style="width: 100%"
          max-height="420"
          @selection-change="onUnbindSelectionChange"
        >
          <el-table-column type="selection" width="42" />
          <el-table-column label="产品" prop="productName" min-width="120" show-overflow-tooltip />
          <el-table-column label="商户费率" min-width="100" align="right">
            <template #default="{ row }">
              {{ formatPayMerchantRatePct(row.merchantRate) }}
            </template>
          </el-table-column>
          <el-table-column label="单笔费" min-width="90" align="right">
            <template #default="{ row }">
              {{ row.singleFee > 0 ? formatCnyYuan(row.singleFee) : '—' }}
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
        <p v-if="!loading && unbindRows.length === 0" class="empty-tip">暂无已绑定产品</p>
      </el-tab-pane>
    </el-tabs>

    <template #footer>
      <el-button @click="$emit('update:modelValue', false)">取消</el-button>
      <el-button
        v-if="activeTab === 'bind'"
        type="primary"
        :loading="saving"
        :disabled="bindSelected.length === 0"
        @click="handleBind"
      >
        确认保存（{{ bindSelected.length }}）
      </el-button>
      <el-button
        v-else
        type="danger"
        :loading="saving"
        :disabled="unbindSelected.length === 0"
        @click="handleUnbind"
      >
        确认解绑（{{ unbindSelected.length }}）
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, computed, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { TableInstance } from 'element-plus'
import { payMerchantApi } from '@/api/merchant'
import {
  formatPayMerchantRatePct,
  formatAgentPayRateHint,
  roundPayMerchantRate,
  roundPayMerchantSingleFee,
  PAY_MERCHANT_RATE_DECIMALS,
} from '@/utils/payMerchantRate'
import { formatCnyYuan } from '@/utils/amountFormat'
import type { MerchantProductForBind, MerchantRateBindForm } from '@/types'

interface BindRow {
  productId: number
  productName: string
  status: number
  suggestedRate: number | null | null | null
  agentPayRate: number | null
  alreadyBound: boolean
  merchantRate: number
  singleFee: number
  rateManual: boolean
  feeManual: boolean
}

interface UnbindRow {
  productId: number
  productName: string
  merchantRate: number
  singleFee: number
  agentPayRate: number | null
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
const activeTab = ref<'bind' | 'unbind'>('bind')
const bindRows = ref<BindRow[]>([])
const unbindRows = ref<UnbindRow[]>([])
const bindSelected = ref<BindRow[]>([])
const unbindSelected = ref<UnbindRow[]>([])
const bindTableRef = ref<TableInstance>()
const unbindTableRef = ref<TableInstance>()
const unifiedBaseRate = ref(0)
const unifiedSingleFee = ref(0)
let merchantAgentPayRate: number | null = null
let syncingUnified = false

const agentRateHint = computed(() => formatAgentPayRateHint(merchantAgentPayRate))

/** 绑定 Tab 行内预填：优先 suggestedRate / defaultSingleFee（文档 4.A.9A）；已绑定且当前费率 > 0 时用 current */
function resolveBindRowMerchantRate(item: MerchantProductForBind): number {
  if (item.alreadyBound && item.currentMerchantRate != null && item.currentMerchantRate > 0) {
    return roundPayMerchantRate(item.currentMerchantRate)
  }
  return roundPayMerchantRate(item.suggestedRate)
}

function resolveBindRowSingleFee(item: MerchantProductForBind): number {
  if (item.alreadyBound && item.currentSingleFee != null && item.currentSingleFee > 0) {
    return roundPayMerchantSingleFee(item.currentSingleFee)
  }
  return roundPayMerchantSingleFee(item.defaultSingleFee)
}

function mapBindRow(item: MerchantProductForBind): BindRow {
  const useCurrentRate = item.alreadyBound && item.currentMerchantRate != null && item.currentMerchantRate > 0
  const useCurrentFee = item.alreadyBound && item.currentSingleFee != null && item.currentSingleFee > 0
  return {
    productId: item.productId,
    productName: item.productName,
    status: item.status,
    suggestedRate: item.suggestedRate,
    agentPayRate: item.agentPayRate,
    alreadyBound: item.alreadyBound,
    merchantRate: resolveBindRowMerchantRate(item),
    singleFee: resolveBindRowSingleFee(item),
    rateManual: useCurrentRate,
    feeManual: useCurrentFee,
  }
}

function onBindSelectionChange(selection: BindRow[]) {
  bindSelected.value = selection
}

function onUnbindSelectionChange(selection: UnbindRow[]) {
  unbindSelected.value = selection
}

function markRateManual(row: BindRow) {
  if (syncingUnified) return
  row.rateManual = true
}

function markFeeManual(row: BindRow) {
  if (syncingUnified) return
  row.feeManual = true
}

function onUnifiedRateChange(val: number | undefined) {
  unifiedBaseRate.value = roundPayMerchantRate(val)
  syncUnifiedRateToRows()
}

function onUnifiedFeeChange(val: number | undefined) {
  unifiedSingleFee.value = roundPayMerchantSingleFee(val)
  syncUnifiedFeeToRows()
}

function onRowRateChange(row: BindRow) {
  row.merchantRate = roundPayMerchantRate(row.merchantRate)
  markRateManual(row)
}

function onRowFeeChange(row: BindRow) {
  row.singleFee = roundPayMerchantSingleFee(row.singleFee)
  markFeeManual(row)
}

function syncUnifiedRateToRows() {
  syncingUnified = true
  const agent = merchantAgentPayRate ?? 0
  const total = roundPayMerchantRate(unifiedBaseRate.value + agent)
  for (const row of bindRows.value) {
    if (!row.rateManual) row.merchantRate = total
  }
  nextTick(() => { syncingUnified = false })
}

function syncUnifiedFeeToRows() {
  syncingUnified = true
  const fee = roundPayMerchantSingleFee(unifiedSingleFee.value)
  for (const row of bindRows.value) {
    if (!row.feeManual) row.singleFee = fee
  }
  nextTick(() => { syncingUnified = false })
}

async function onOpen() {
  loading.value = true
  activeTab.value = 'bind'
  bindSelected.value = []
  unbindSelected.value = []
  unifiedBaseRate.value = 0
  unifiedSingleFee.value = 0
  merchantAgentPayRate = null
  try {
    const products = await payMerchantApi.getProductsForBind(props.merchantId)
    merchantAgentPayRate = products.find(p => p.agentPayRate != null)?.agentPayRate ?? null

    bindRows.value = (products || []).map(mapBindRow)
    unbindRows.value = (products || [])
      .filter(p => p.alreadyBound)
      .map(p => ({
        productId: p.productId,
        productName: p.productName,
        merchantRate: roundPayMerchantRate(p.currentMerchantRate),
        singleFee: roundPayMerchantSingleFee(p.currentSingleFee),
        agentPayRate: p.agentPayRate,
      }))

    await nextTick()
    bindTableRef.value?.clearSelection()
    for (const row of bindRows.value) {
      if (!row.alreadyBound) bindTableRef.value?.toggleRowSelection(row, true)
    }
    unbindTableRef.value?.clearSelection()
  } finally {
    loading.value = false
  }
}

async function handleBind() {
  if (bindSelected.value.length === 0) {
    ElMessage.warning('请至少勾选一个产品')
    return
  }
  const payload: MerchantRateBindForm = {
    items: bindSelected.value.map(row => ({
      productId: row.productId,
      merchantRate: roundPayMerchantRate(row.merchantRate),
      singleFee: roundPayMerchantSingleFee(row.singleFee),
    })),
  }
  saving.value = true
  try {
    await payMerchantApi.bindRates(props.merchantId, payload)
    ElMessage.success('批量保存成功')
    emit('update:modelValue', false)
    emit('success')
  } finally {
    saving.value = false
  }
}

async function handleUnbind() {
  if (unbindSelected.value.length === 0) {
    ElMessage.warning('请至少勾选一个已绑定的产品')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确定解绑选中的 ${unbindSelected.value.length} 个产品？解绑后该商户将无法使用这些产品下单。`,
      '批量解绑确认',
      { type: 'warning' },
    )
  } catch {
    return
  }
  saving.value = true
  try {
    await payMerchantApi.unbindRates(props.merchantId, {
      productIds: unbindSelected.value.map(row => row.productId),
    })
    ElMessage.success('批量解绑成功')
    emit('update:modelValue', false)
    emit('success')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.hint { margin: 0 0 12px; font-size: 13px; color: #64748b; }
.default-form { margin-bottom: 8px; }
.form-hint { margin: 0 0 12px; font-size: 12px; color: #64748b; }
.text-muted { color: #94a3b8; font-size: 12px; }
.agent-tag { font-size: 12px; color: #64748b; }
.empty-tip { margin: 12px 0 0; font-size: 13px; color: #94a3b8; text-align: center; }
</style>
