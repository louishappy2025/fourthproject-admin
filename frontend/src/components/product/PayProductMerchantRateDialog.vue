<template>
  <el-dialog
    :model-value="modelValue"
    :title="`「${productName || '产品'}」— 调整费率`"
    width="1280px"
    :close-on-click-modal="false"
    @update:model-value="$emit('update:modelValue', $event)"
    @open="onOpen"
  >
    <div v-if="canEdit" class="toolbar">
      <el-button type="success" plain size="small" :loading="bindingAll" @click="handleBindAll">全部绑定</el-button>
      <el-button type="danger" plain size="small" :loading="unbindingAll" @click="handleUnbindAll">全部解绑</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="loadMerchants" @reset="resetQuery">
      <el-form-item label="商户号">
        <el-input v-model="query.merchantAccount" placeholder="模糊搜索" clearable style="width: 140px" />
      </el-form-item>
      <el-form-item label="商户名">
        <el-input v-model="query.merchantName" placeholder="模糊搜索" clearable style="width: 140px" />
      </el-form-item>
    </SearchBar>

    <el-tabs v-model="activeTab">
      <el-tab-pane label="商户费率" name="bind">
        <p class="hint">
          各行按百分比填写商户实际支付的总费率（如 13 表示 13%），已含代理佣金，不要再加。「代理」列只展示按点数代理分走的部分，按比例代理此列为空。须小于 100%；按点数不能低于代理佣金，按比例不限制费率，但单笔费须大于代理单笔费。未绑定行已按建议费率预填，下单金额默认跟随产品。
        </p>
        <el-table
          ref="bindTableRef"
          v-loading="loading"
          :data="bindRows"
          size="small"
          style="width: 100%"
          max-height="420"
          row-key="merchantId"
          @selection-change="onBindSelectionChange"
        >
          <el-table-column v-if="canEdit" type="selection" width="42" reserve-selection />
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
          <el-table-column label="商户费率" min-width="120">
            <template #default="{ row }">
              <div class="rate-input">
                <el-input-number
                  :model-value="rateToPctInput(row.merchantRate) ?? 0"
                  :min="0"
                  :max="99.99"
                  :step="0.01"
                  :precision="2"
                  :disabled="!canEdit || rowRateLocked(row)"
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
                :disabled="!canEdit"
                size="small"
                style="width: 100%"
                @change="onRowFeeChange(row)"
              />
            </template>
          </el-table-column>
          <el-table-column label="下单金额" min-width="420">
            <template #default="{ row }">
              <el-select v-model="row.amountMode" :disabled="!canEdit" size="small" style="width: 100%">
                <el-option label="跟随产品" value="follow" />
                <el-option label="区间" value="range" />
                <el-option label="固定金额" value="fixed" />
                <el-option label="分档" value="tiered" />
              </el-select>
              <p v-if="row.amountMode === 'follow'" class="limit-sub">产品：{{ row.productLimitText }}</p>
              <div v-else-if="row.amountMode === 'range'" class="limit-row">
                <el-input v-model="row.minAmount" :disabled="!canEdit" size="small" placeholder="最低，留空不限" />
                <el-input v-model="row.maxAmount" :disabled="!canEdit" size="small" placeholder="最高，留空不限" />
              </div>
              <el-input v-else-if="row.amountMode === 'fixed'" v-model="row.fixedText" :disabled="!canEdit" size="small" placeholder="如 100, 200, 500" />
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
          <el-table-column v-if="canEdit" label="操作" width="88" fixed="right" align="center">
            <template #default="{ row }">
              <el-button
                v-if="!row.bound"
                text
                type="primary"
                size="small"
                :loading="rowActionId === row.merchantId"
                @click="handleRowBind(row)"
              >
                绑定
              </el-button>
              <el-button
                v-else
                text
                type="danger"
                size="small"
                :loading="rowActionId === row.merchantId"
                @click="handleRowUnbind(row)"
              >
                解绑
              </el-button>
            </template>
          </el-table-column>
        </el-table>
        <p v-if="!loading && bindRows.length === 0" class="empty-tip">暂无商户</p>
      </el-tab-pane>

      <el-tab-pane v-if="canEdit" label="批量解绑" name="unbind">
        <p class="hint">勾选要解绑的商户；未绑定的商户会被静默跳过。</p>
        <el-table
          ref="unbindTableRef"
          v-loading="loading"
          :data="unbindRows"
          size="small"
          style="width: 100%"
          max-height="420"
          row-key="merchantId"
          @selection-change="onUnbindSelectionChange"
        >
          <el-table-column type="selection" width="42" />
          <el-table-column label="商户号" prop="merchantAccount" min-width="110" show-overflow-tooltip />
          <el-table-column label="商户名称" prop="merchantName" min-width="120" show-overflow-tooltip />
          <el-table-column label="商户费率" min-width="100" align="right">
            <template #default="{ row }">{{ formatPayMerchantRatePct(row.merchantRate) }}</template>
          </el-table-column>
          <el-table-column label="单笔费" min-width="90" align="right">
            <template #default="{ row }">{{ row.singleFee > 0 ? formatCnyYuan(row.singleFee) : '—' }}</template>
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
        <p v-if="!loading && unbindRows.length === 0" class="empty-tip">暂无已绑定商户</p>
      </el-tab-pane>
    </el-tabs>

    <template v-if="canEdit" #footer>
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
import { ref, reactive, computed, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { TableInstance } from 'element-plus'
import SearchBar from '@/components/common/SearchBar.vue'
import AmountTierEditor from '@/components/common/AmountTierEditor.vue'
import { payProductApi } from '@/api/product'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import { formatCnyYuan } from '@/utils/amountFormat'
import {
  displayPayMerchantRate,
  formatPayMerchantRatePct,
  payMerchantRateError,
  pctInputToRate,
  rateToPctInput,
  roundPayMerchantRate,
  roundPayMerchantSingleFee,
} from '@/utils/payMerchantRate'
import { amountTiersToDrafts, buildMerchantAmountLimit, emptyAmountTierDraft, fixedAmountsToText, formatAmountLimit, formatMerchantAmountLimit, merchantAmountMode, merchantRateLockedByTiers, type AmountTierDraft, type MerchantAmountMode } from '@/utils/amountLimit'
import type { ProductMerchantBindForm, ProductMerchantBindItem, ProductMerchantRate, ProductMerchantRateQuery } from '@/types'

interface BindRow {
  merchantId: number
  merchantAccount: string
  merchantName: string
  merchantStatus: number
  bound: boolean
  agentPayRate: number | null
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
  merchantId: number
  merchantAccount: string
  merchantName: string
  merchantRate: number
  singleFee: number
  agentPayRate: number | null
  amountText: string
}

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
const rowActionId = ref<number | null>(null)
const activeTab = ref<'bind' | 'unbind'>('bind')
const bindRows = ref<BindRow[]>([])
const unbindRows = ref<UnbindRow[]>([])
const bindSelected = ref<BindRow[]>([])
const unbindSelected = ref<UnbindRow[]>([])
const bindTableRef = ref<TableInstance>()
const unbindTableRef = ref<TableInstance>()
const query = reactive<ProductMerchantRateQuery>({ merchantAccount: '', merchantName: '' })

function resolveRate(item: ProductMerchantRate): number {
  if (item.bound && item.merchantRate != null) return displayPayMerchantRate(item.merchantRate)
  return displayPayMerchantRate(item.suggestedRate)
}

function resolveFee(item: ProductMerchantRate): number {
  if (item.bound) return roundPayMerchantSingleFee(item.singleFee)
  return roundPayMerchantSingleFee(item.productDefaultSingleFee)
}

function mapBindRow(item: ProductMerchantRate): BindRow {
  const custom = item.bound && (item.currentAmountType === 'range' || item.currentAmountType === 'fixed' || item.currentAmountType === 'tiered')
  return {
    merchantId: item.merchantId,
    merchantAccount: item.merchantAccount,
    merchantName: item.merchantName,
    merchantStatus: item.merchantStatus,
    bound: item.bound,
    agentPayRate: item.agentPayRate ?? null,
    merchantRate: resolveRate(item),
    singleFee: resolveFee(item),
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

function resetQuery() {
  Object.assign(query, { merchantAccount: '', merchantName: '' })
  void loadMerchants()
}

async function loadMerchants() {
  loading.value = true
  try {
    const params: ProductMerchantRateQuery = {}
    if (query.merchantAccount?.trim()) params.merchantAccount = query.merchantAccount.trim()
    if (query.merchantName?.trim()) params.merchantName = query.merchantName.trim()
    const merchants = await payProductApi.getMerchants(props.productId, params) || []
    bindRows.value = merchants.map(mapBindRow)
    unbindRows.value = merchants
      .filter(item => item.bound)
      .map(item => ({
        merchantId: item.merchantId,
        merchantAccount: item.merchantAccount,
        merchantName: item.merchantName,
        merchantRate: displayPayMerchantRate(item.merchantRate),
        singleFee: roundPayMerchantSingleFee(item.singleFee),
        agentPayRate: item.agentPayRate ?? null,
        amountText: formatMerchantAmountLimit({
          amountType: item.currentAmountType,
          minAmount: item.currentMinAmount,
          maxAmount: item.currentMaxAmount,
          fixedAmounts: item.currentFixedAmounts,
          amountTiers: item.currentAmountTiers,
        }),
      }))
    await nextTick()
    bindTableRef.value?.clearSelection()
    for (const row of bindRows.value) {
      if (!row.bound) bindTableRef.value?.toggleRowSelection(row, true)
    }
    unbindTableRef.value?.clearSelection()
    bindSelected.value = bindRows.value.filter(row => !row.bound)
  } finally {
    loading.value = false
  }
}

async function onOpen() {
  activeTab.value = 'bind'
  bindSelected.value = []
  unbindSelected.value = []
  Object.assign(query, { merchantAccount: '', merchantName: '' })
  await loadMerchants()
}

function warnRate(row: BindRow): boolean {
  if (rowRateLocked(row) && row.bound) return false
  const message = payMerchantRateError(row.merchantRate, row.agentPayRate)
  if (!message) return false
  ElMessage.warning(row.merchantName ? `「${row.merchantName}」${message}` : message)
  return true
}

function rowPayload(row: BindRow): ProductMerchantBindItem {
  const item: ProductMerchantBindItem = {
    merchantId: row.merchantId,
    singleFee: roundPayMerchantSingleFee(row.singleFee),
    amountLimit: rowAmountLimit(row),
  }
  if (!(rowRateLocked(row) && row.bound)) {
    item.merchantRate = roundPayMerchantRate(row.merchantRate)
  }
  return item
}

async function handleRowBind(row: BindRow) {
  if (warnRate(row)) return
  try {
    rowAmountLimit(row)
  } catch (error) {
    ElMessage.warning(error instanceof Error ? error.message : '下单金额不正确')
    return
  }
  rowActionId.value = row.merchantId
  try {
    const item = rowPayload(row)
    await payProductApi.updateMerchantRate(props.productId, row.merchantId, {
      merchantRate: item.merchantRate,
      singleFee: item.singleFee,
      amountLimit: item.amountLimit,
    })
    ElMessage.success(`「${row.merchantName}」绑定成功`)
    await loadMerchants()
  } finally {
    rowActionId.value = null
  }
}

async function handleRowUnbind(row: BindRow) {
  try {
    await ElMessageBox.confirm(
      `确定解绑商户「${row.merchantName}」？解绑后该商户将无法使用此产品下单。`,
      '解绑确认',
      { type: 'warning' },
    )
  } catch {
    return
  }
  rowActionId.value = row.merchantId
  try {
    await payProductApi.unbindMerchant(props.productId, row.merchantId)
    ElMessage.success(`「${row.merchantName}」已解绑`)
    await loadMerchants()
  } finally {
    rowActionId.value = null
  }
}

async function handleBind() {
  if (bindSelected.value.length === 0) {
    ElMessage.warning('请至少勾选一个商户')
    return
  }
  const invalid = bindSelected.value.find(row => warnRate(row))
  if (invalid) return
  for (const row of bindSelected.value) {
    try {
      rowAmountLimit(row)
    } catch (error) {
      const message = error instanceof Error ? error.message : '下单金额不正确'
      ElMessage.warning(`「${row.merchantName}」${message}`)
      return
    }
  }
  const payload: ProductMerchantBindForm = {
    items: bindSelected.value.map(rowPayload),
  }
  saving.value = true
  try {
    await payProductApi.bindMerchants(props.productId, payload)
    ElMessage.success('批量保存成功')
    await loadMerchants()
  } finally {
    saving.value = false
  }
}

async function handleUnbind() {
  if (unbindSelected.value.length === 0) {
    ElMessage.warning('请至少勾选一个已绑定的商户')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确定解绑选中的 ${unbindSelected.value.length} 个商户？解绑后这些商户将无法使用此产品下单。`,
      '批量解绑确认',
      { type: 'warning' },
    )
  } catch {
    return
  }
  saving.value = true
  try {
    await payProductApi.unbindMerchants(props.productId, {
      merchantIds: unbindSelected.value.map(row => row.merchantId),
    })
    ElMessage.success('批量解绑成功')
    await loadMerchants()
  } finally {
    saving.value = false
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
.hint { margin: 0 0 12px; font-size: 13px; color: #334155; }
.rate-input { display: flex; align-items: center; gap: 4px; width: 100%; }
.rate-suffix { color: #334155; font-size: 12px; flex-shrink: 0; }
.text-muted { color: #334155; font-size: 12px; }
.agent-tag { font-size: 12px; color: #334155; }
.limit-sub { margin: 4px 0 0; font-size: 12px; color: #334155; line-height: 1.4; }
.limit-row { display: flex; gap: 6px; margin-top: 6px; }
.empty-tip { margin: 12px 0 0; font-size: 13px; color: #334155; text-align: center; }
</style>
