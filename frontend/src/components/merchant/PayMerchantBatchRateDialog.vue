<template>
  <el-dialog
    :model-value="modelValue"
    :title="`批量绑定/解绑产品${merchantName ? ` — ${merchantName}` : ''}`"
    width="760px"
    :close-on-click-modal="false"
    @update:model-value="$emit('update:modelValue', $event)"
    @open="onOpen"
  >
    <el-tabs v-model="activeTab">
      <el-tab-pane label="批量绑定" name="bind">
        <p class="hint">
          勾选要绑定的产品；已绑定的产品会被跳过。未指定统一费率时，按各产品在「支付产品」中配置的默认费率绑定；产品无默认值时显示「—」，可在下方统一指定或先到产品页配置。
        </p>
        <el-form inline class="bind-form" label-width="100px">
          <el-form-item label="统一指定费率">
            <el-switch v-model="useCustomRate" />
          </el-form-item>
          <template v-if="useCustomRate">
            <el-form-item label="商户费率">
              <el-input-number
                v-model="bindForm.merchantRate"
                :min="0"
                :max="1"
                :step="0.001"
                :precision="4"
                size="small"
              />
            </el-form-item>
            <el-form-item label="单笔费">
              <el-input-number v-model="bindForm.singleFee" :min="0" :precision="2" size="small" />
            </el-form-item>
          </template>
        </el-form>
        <p v-if="useCustomRate && agentRateHint" class="form-hint">{{ agentRateHint }}</p>
        <el-table
          ref="bindTableRef"
          v-loading="loading"
          :data="bindRows"
          size="small"
          style="width: 100%"
          max-height="420"
          @selection-change="onBindSelectionChange"
        >
          <el-table-column type="selection" width="42" :selectable="isBindRowSelectable" />
          <el-table-column label="产品" prop="productName" min-width="120" show-overflow-tooltip />
          <el-table-column label="状态" width="72" align="center">
            <template #default="{ row }">
              <el-tag :type="row.status ? 'success' : 'info'" size="small">{{ row.status ? '启用' : '禁用' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="默认费率" min-width="100" align="right">
            <template #default="{ row }">
              {{ row.defaultMerchantRate != null ? formatPayMerchantRatePct(row.defaultMerchantRate) : '—' }}
            </template>
          </el-table-column>
          <el-table-column label="默认单笔费" min-width="100" align="right">
            <template #default="{ row }">
              {{ row.defaultSingleFee != null && row.defaultSingleFee > 0 ? formatCnyYuan(row.defaultSingleFee) : '—' }}
            </template>
          </el-table-column>
          <el-table-column label="已绑定" width="72" align="center">
            <template #default="{ row }">
              <el-tag v-if="row.bound" type="warning" size="small">是</el-tag>
              <span v-else class="text-muted">否</span>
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
              {{ formatPayMerchantRatePct(displayPayMerchantRate(row.merchantRate, row.agentPayRate)) }}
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
        确认绑定（{{ bindSelected.length }}）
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
import { payMerchantApi } from '@/api/merchant'
import { payProductApi } from '@/api/product'
import {
  displayPayMerchantRate,
  formatPayMerchantRatePct,
  formatAgentPayRateHint,
  suggestPayMerchantRate,
} from '@/utils/payMerchantRate'
import { formatCnyYuan } from '@/utils/amountFormat'
import type { MerchantRate, Product } from '@/types'

interface BindRow {
  productId: number
  productName: string
  status: number
  defaultMerchantRate: number | null
  defaultSingleFee: number | null
  bound: boolean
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
const useCustomRate = ref(false)
const bindForm = reactive({ merchantRate: 0, singleFee: 0 })
let merchantAgentPayRate: number | null = null

const agentRateHint = computed(() => formatAgentPayRateHint(merchantAgentPayRate))

function rateLineProductId(rate: MerchantRate): number {
  return rate.productId ?? rate.payProductId ?? rate.withdrawProductId ?? 0
}

function isBindRowSelectable(row: BindRow): boolean {
  return !row.bound
}

function onBindSelectionChange(selection: BindRow[]) {
  bindSelected.value = selection
}

function onUnbindSelectionChange(selection: UnbindRow[]) {
  unbindSelected.value = selection
}

async function onOpen() {
  loading.value = true
  activeTab.value = 'bind'
  bindSelected.value = []
  unbindSelected.value = []
  useCustomRate.value = false
  Object.assign(bindForm, { merchantRate: 0, singleFee: 0 })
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

    bindRows.value = (products || []).map(p => {
      const existing = rateMap.get(p.id)
      const productMeta = productDefaultMap.get(p.id)
      return {
        productId: p.id,
        productName: p.productName,
        status: p.status,
        defaultMerchantRate: existing?.productDefaultRate ?? productMeta?.defaultMerchantRate ?? null,
        defaultSingleFee: existing?.productDefaultSingleFee ?? productMeta?.defaultSingleFee ?? null,
        bound: !!existing,
      }
    })

    unbindRows.value = rates.map(rate => ({
      productId: rateLineProductId(rate),
      productName: rate.productName ?? `产品 #${rateLineProductId(rate)}`,
      merchantRate: rate.merchantRate ?? 0,
      singleFee: rate.singleFee ?? 0,
      agentPayRate: rate.agentPayRate ?? null,
    })).filter(row => row.productId > 0)

    await nextTick()
    bindTableRef.value?.clearSelection()
    const defaultUnbound = bindRows.value.filter(row => !row.bound)
    for (const row of defaultUnbound) {
      bindTableRef.value?.toggleRowSelection(row, true)
    }
    if (defaultUnbound.length > 0) {
      const sample = defaultUnbound[0]
      bindForm.merchantRate = suggestPayMerchantRate(sample.defaultMerchantRate, merchantAgentPayRate)
      bindForm.singleFee = sample.defaultSingleFee ?? 0
    }
    unbindTableRef.value?.clearSelection()
  } finally {
    loading.value = false
  }
}

async function handleBind() {
  if (bindSelected.value.length === 0) {
    ElMessage.warning('请至少勾选一个未绑定的产品')
    return
  }
  saving.value = true
  try {
    const payload: { productIds: number[]; merchantRate?: number; singleFee?: number } = {
      productIds: bindSelected.value.map(row => row.productId),
    }
    if (useCustomRate.value) {
      payload.merchantRate = bindForm.merchantRate
      payload.singleFee = bindForm.singleFee
    }
    await payMerchantApi.bindRates(props.merchantId, payload)
    ElMessage.success('批量绑定成功')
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
.bind-form { margin-bottom: 8px; }
.form-hint { margin: 0 0 12px; font-size: 12px; color: #64748b; }
.text-muted { color: #94a3b8; font-size: 12px; }
.agent-tag { font-size: 12px; color: #64748b; }
.empty-tip { margin: 12px 0 0; font-size: 13px; color: #94a3b8; text-align: center; }
</style>
