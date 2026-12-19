<template>
  <el-dialog
    :model-value="modelValue"
    :title="`绑定/解绑产品${merchantName ? ` — ${merchantName}` : ''}`"
    width="1280px"
    :close-on-click-modal="false"
    @update:model-value="$emit('update:modelValue', $event)"
    @open="onOpen"
  >
    <el-tabs v-model="activeTab">
      <el-tab-pane label="产品费率" name="bind">
        <p class="hint">
          各行按百分比填写商户实际支付的总费率（如 13 表示 13%），已含代理佣金，不要再加。「代理」列只展示按点数代理分走的部分，按比例代理此列为空。须小于 100%；按点数不能低于代理佣金，按比例不限制费率，但单笔费须大于代理单笔费。
        </p>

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
              {{ row.defaultMerchantRate != null ? formatPayMerchantRatePct(row.defaultMerchantRate) : '—' }}
            </template>
          </el-table-column>
          <el-table-column label="已绑定" width="72" align="center">
            <template #default="{ row }">
              <el-tag v-if="row.alreadyBound" type="warning" size="small">是</el-tag>
              <span v-else class="text-muted">否</span>
            </template>
          </el-table-column>
          <el-table-column label="商户费率" min-width="120">
            <template #default="{ row }">
              <div class="rate-input">
                <el-input-number
                  :model-value="rateToPctInput(row.merchantRate) ?? 0"
                  :min="0"
                  :max="99.99"
                  :step="0.01"
                  :precision="2"
                  :disabled="rowRateLocked(row)"
                  size="small"
                  style="width: 100%"
                  @update:model-value="(v: number | undefined | null) => setRowRatePct(row, v)"
                />
                <span class="rate-suffix">%</span>
              </div>
              <p v-if="rowRateLocked(row)" class="limit-sub">已按档位设置费率</p>
            </template>
          </el-table-column>
          <el-table-column label="单笔费" min-width="100">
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
          <el-table-column label="下单金额" min-width="420">
            <template #default="{ row }">
              <el-select v-model="row.amountMode" size="small" style="width: 100%">
                <el-option label="跟随产品" value="follow" />
                <el-option label="区间" value="range" />
                <el-option label="固定金额" value="fixed" />
                <el-option label="分档" value="tiered" />
              </el-select>
              <p v-if="row.amountMode === 'follow'" class="limit-sub">产品：{{ row.productLimitText }}</p>
              <div v-else-if="row.amountMode === 'range'" class="limit-row">
                <el-input v-model="row.minAmount" size="small" placeholder="最低，留空不限" />
                <el-input v-model="row.maxAmount" size="small" placeholder="最高，留空不限" />
              </div>
              <el-input v-else-if="row.amountMode === 'fixed'" v-model="row.fixedText" size="small" placeholder="如 100, 200, 500" />
              <AmountTierEditor v-else v-model="row.tiers" hint="费率留空时，产品同金额档位设了费率则用产品费率，否则用本行商户费率。" />
            </template>
          </el-table-column>
          <el-table-column label="代理" width="72" align="right">
            <template #default="{ row }">
              <span v-if="row.agentPayRate != null && row.agentPayRate > 0" class="agent-tag">
                {{ formatPayMerchantRatePct(row.agentPayRate) }}
              </span>
              <span v-else class="text-muted">—</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="88" fixed="right" align="center">
            <template #default="{ row }">
              <el-button
                v-if="!row.alreadyBound"
                text
                type="primary"
                size="small"
                :loading="rowActionId === row.productId"
                @click="handleRowBind(row)"
              >
                绑定
              </el-button>
              <el-button
                v-else
                text
                type="danger"
                size="small"
                :loading="rowActionId === row.productId"
                :disabled="row.currentRateId == null"
                @click="handleRowUnbind(row)"
              >
                解绑
              </el-button>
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
          <el-table-column label="下单金额" min-width="140" show-overflow-tooltip>
            <template #default="{ row }">{{ row.amountText }}</template>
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
import { ref, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { TableInstance } from 'element-plus'
import { payMerchantApi } from '@/api/merchant'
import {
  formatPayMerchantRatePct,
  payMerchantRateError,
  pctInputToRate,
  rateToPctInput,
  roundPayMerchantRate,
  roundPayMerchantSingleFee,
  suggestPayMerchantRate,
} from '@/utils/payMerchantRate'
import { formatCnyYuan } from '@/utils/amountFormat'
import AmountTierEditor from '@/components/common/AmountTierEditor.vue'
import { amountTiersToDrafts, buildMerchantAmountLimit, emptyAmountTierDraft, fixedAmountsToText, formatAmountLimit, formatMerchantAmountLimit, merchantAmountMode, merchantRateLockedByTiers, type AmountTierDraft, type MerchantAmountMode } from '@/utils/amountLimit'
import type { MerchantProductForBind, MerchantRateBindForm, MerchantRateBindItem } from '@/types'

interface BindRow {
  productId: number
  productName: string
  status: number
  defaultMerchantRate: number | null
  agentPayRate: number | null
  alreadyBound: boolean
  currentRateId: number | null
  merchantRate: number
  singleFee: number
  amountMode: MerchantAmountMode
  minAmount: string
  maxAmount: string
  fixedText: string
  tiers: AmountTierDraft[]
  productLimitText: string
}

interface UnbindRow {
  productId: number
  productName: string
  merchantRate: number
  singleFee: number
  agentPayRate: number | null
  amountText: string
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
const rowActionId = ref<number | null>(null)
const activeTab = ref<'bind' | 'unbind'>('bind')
const bindRows = ref<BindRow[]>([])
const unbindRows = ref<UnbindRow[]>([])
const bindSelected = ref<BindRow[]>([])
const unbindSelected = ref<UnbindRow[]>([])
const bindTableRef = ref<TableInstance>()
const unbindTableRef = ref<TableInstance>()

function resolveBindRowMerchantRate(item: MerchantProductForBind): number {
  if (item.alreadyBound && item.currentMerchantRate != null) {
    return roundPayMerchantRate(item.currentMerchantRate)
  }
  return suggestPayMerchantRate(item.defaultMerchantRate)
}

function resolveBindRowSingleFee(item: MerchantProductForBind): number {
  if (item.alreadyBound && item.currentSingleFee != null) {
    return roundPayMerchantSingleFee(item.currentSingleFee)
  }
  return roundPayMerchantSingleFee(item.defaultSingleFee)
}

function mapBindRow(item: MerchantProductForBind): BindRow {
  const custom = item.alreadyBound && (item.currentAmountType === 'range' || item.currentAmountType === 'fixed' || item.currentAmountType === 'tiered')
  return {
    productId: item.productId,
    productName: item.productName,
    status: item.status,
    defaultMerchantRate: item.defaultMerchantRate,
    agentPayRate: item.agentPayRate,
    alreadyBound: item.alreadyBound,
    currentRateId: item.currentRateId,
    merchantRate: resolveBindRowMerchantRate(item),
    singleFee: resolveBindRowSingleFee(item),
    amountMode: custom ? merchantAmountMode(item.currentAmountType) : 'follow',
    minAmount: custom && item.currentMinAmount != null ? String(item.currentMinAmount) : '',
    maxAmount: custom && item.currentMaxAmount != null ? String(item.currentMaxAmount) : '',
    fixedText: custom ? fixedAmountsToText(item.currentFixedAmounts) : '',
    tiers: item.currentAmountType === 'tiered'
      ? amountTiersToDrafts(item.currentAmountTiers)
      : [emptyAmountTierDraft()],
    productLimitText: formatAmountLimit({
      amountType: item.productAmountType,
      minAmount: item.productMinAmount,
      maxAmount: item.productMaxAmount,
      fixedAmounts: item.productFixedAmounts,
      amountTiers: item.productAmountTiers,
    }),
  }
}

function rowAmountLimit(row: BindRow) {
  return buildMerchantAmountLimit({
    mode: row.amountMode,
    minAmount: row.minAmount,
    maxAmount: row.maxAmount,
    fixedText: row.fixedText,
    tiers: row.tiers,
  })
}

function rowRateLocked(row: BindRow) {
  return merchantRateLockedByTiers(row.amountMode, row.tiers)
}

function bindItem(row: BindRow): MerchantRateBindItem {
  const item: MerchantRateBindItem = {
    productId: row.productId,
    singleFee: roundPayMerchantSingleFee(row.singleFee),
    amountLimit: rowAmountLimit(row),
  }
  if (!(rowRateLocked(row) && row.alreadyBound)) {
    item.merchantRate = roundPayMerchantRate(row.merchantRate)
  }
  return item
}

function onBindSelectionChange(selection: BindRow[]) {
  bindSelected.value = selection
}

function onUnbindSelectionChange(selection: UnbindRow[]) {
  unbindSelected.value = selection
}

function setRowRatePct(row: BindRow, v: number | undefined | null) {
  row.merchantRate = pctInputToRate(v) ?? 0
}

function onRowFeeChange(row: BindRow) {
  row.singleFee = roundPayMerchantSingleFee(row.singleFee)
}

async function loadRows() {
  loading.value = true
  try {
    const products = await payMerchantApi.getProductsForBind(props.merchantId)
    bindRows.value = (products || []).map(mapBindRow)
    unbindRows.value = (products || [])
      .filter(p => p.alreadyBound)
      .map(p => ({
        productId: p.productId,
        productName: p.productName,
        merchantRate: roundPayMerchantRate(p.currentMerchantRate),
        singleFee: roundPayMerchantSingleFee(p.currentSingleFee),
        agentPayRate: p.agentPayRate,
        amountText: formatMerchantAmountLimit({
          amountType: p.currentAmountType,
          minAmount: p.currentMinAmount,
          maxAmount: p.currentMaxAmount,
          fixedAmounts: p.currentFixedAmounts,
          amountTiers: p.currentAmountTiers,
        }),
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

async function onOpen() {
  activeTab.value = 'bind'
  bindSelected.value = []
  unbindSelected.value = []
  await loadRows()
}

function warnRate(row: BindRow): boolean {
  if (rowRateLocked(row) && row.alreadyBound) return false
  const message = payMerchantRateError(row.merchantRate, row.agentPayRate)
  if (!message) return false
  ElMessage.warning(row.productName ? `「${row.productName}」${message}` : message)
  return true
}

async function handleRowBind(row: BindRow) {
  if (warnRate(row)) return
  try {
    rowAmountLimit(row)
  } catch (error) {
    ElMessage.warning(error instanceof Error ? error.message : '下单金额不正确')
    return
  }
  rowActionId.value = row.productId
  try {
    await payMerchantApi.setRate(props.merchantId, bindItem(row))
    ElMessage.success(`「${row.productName}」绑定成功`)
    emit('success')
    await loadRows()
  } finally {
    rowActionId.value = null
  }
}

async function handleRowUnbind(row: BindRow) {
  if (row.currentRateId == null) {
    ElMessage.warning('缺少绑定记录 ID，请刷新后重试')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确定解绑产品「${row.productName}」？解绑后该商户将无法使用此产品下单。`,
      '解绑确认',
      { type: 'warning' },
    )
  } catch {
    return
  }
  rowActionId.value = row.productId
  try {
    await payMerchantApi.deleteRate(props.merchantId, row.currentRateId)
    ElMessage.success(`「${row.productName}」已解绑`)
    emit('success')
    await loadRows()
  } finally {
    rowActionId.value = null
  }
}

async function handleBind() {
  if (bindSelected.value.length === 0) {
    ElMessage.warning('请至少勾选一个产品')
    return
  }
  const invalid = bindSelected.value.find(row => warnRate(row))
  if (invalid) return
  for (const row of bindSelected.value) {
    try {
      rowAmountLimit(row)
    } catch (error) {
      const message = error instanceof Error ? error.message : '下单金额不正确'
      ElMessage.warning(`「${row.productName}」${message}`)
      return
    }
  }
  const payload: MerchantRateBindForm = {
    items: bindSelected.value.map(bindItem),
  }
  saving.value = true
  try {
    await payMerchantApi.bindRates(props.merchantId, payload)
    ElMessage.success('批量保存成功')
    emit('success')
    await loadRows()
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
    emit('success')
    await loadRows()
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.hint { margin: 0 0 12px; font-size: 13px; color: #334155; }
.rate-input { display: flex; align-items: center; gap: 4px; width: 100%; }
.rate-suffix { color: #334155; font-size: 12px; flex-shrink: 0; }
.text-muted { color: #334155; font-size: 12px; }
.agent-tag { font-size: 12px; color: #334155; }
.limit-sub { margin: 4px 0 0; font-size: 12px; color: #334155; line-height: 1.4; }
.limit-row { display: flex; gap: 6px; margin-top: 6px; }
.empty-tip { margin: 12px 0 0; font-size: 13px; color: #334155; text-align: center; }
</style>
