<template>
  <el-dialog
    :model-value="modelValue"
    :title="`「${productName || '产品'}」— 调整费率`"
    width="1080px"
    :close-on-click-modal="false"
    @update:model-value="$emit('update:modelValue', $event)"
    @open="onOpen"
  >
    <SearchBar :model="query as Record<string, unknown>" @search="loadMerchants" @reset="resetQuery">
      <el-form-item label="商户号">
        <el-input v-model="query.merchantAccount" placeholder="模糊搜索" clearable style="width: 140px" />
      </el-form-item>
      <el-form-item label="商户名">
        <el-input v-model="query.merchantName" placeholder="模糊搜索" clearable style="width: 140px" />
      </el-form-item>
      <el-form-item label="代理">
        <el-select v-model="query.agentId" placeholder="全部" clearable filterable style="width: 160px" @change="loadMerchants">
          <el-option v-for="agent in agentOptions" :key="agent.id" :label="agent.account" :value="agent.id" />
        </el-select>
      </el-form-item>
    </SearchBar>

    <el-tabs v-model="activeTab">
      <el-tab-pane label="商户费率" name="bind">
        <p class="hint">
          各行按百分比填写商户实际支付的总费率（如 13 表示 13%），已含代理佣金，不要再加。「代理」列只展示按点数代理分走的部分，按比例代理此列为空。须小于 100%；按点数不能低于代理佣金，按比例不限制费率，但单笔费须大于代理单笔费。可先按代理筛选，再勾选商户统一填充费率和单笔费。
        </p>
        <div v-if="canEdit" class="fill-bar">
          <span class="fill-label">统一填充</span>
          <div class="rate-input fill-rate">
            <el-input-number
              v-model="fillRatePct"
              :min="0"
              :max="99.99"
              :step="0.01"
              :precision="2"
              :value-on-clear="null"
              placeholder="费率"
              size="small"
              controls-position="right"
            />
            <span class="rate-suffix">%</span>
          </div>
          <el-input-number
            v-model="fillSingleFee"
            :min="0"
            :precision="2"
            :value-on-clear="null"
            placeholder="单笔费"
            size="small"
            controls-position="right"
            class="fill-fee"
          />
          <el-button size="small" :disabled="bindSelected.length === 0" @click="applyFill">填充到勾选行</el-button>
        </div>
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
                  :disabled="!canEdit"
                  size="small"
                  style="width: 100%"
                  @update:model-value="(v: number | undefined | null) => setRowRatePct(row, v)"
                />
                <span class="rate-suffix">%</span>
              </div>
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
          <el-table-column label="代理" min-width="110" show-overflow-tooltip>
            <template #default="{ row }">
              <span v-if="row.agentAccount">{{ row.agentAccount }}</span>
              <span v-else class="text-muted">—</span>
              <span v-if="row.agentWithdrawRate != null && row.agentWithdrawRate > 0" class="agent-tag">
                {{ formatPayMerchantRatePct(row.agentWithdrawRate) }}
              </span>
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
          <el-table-column label="代理" min-width="110" show-overflow-tooltip>
            <template #default="{ row }">{{ row.agentAccount || '—' }}</template>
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
import { withdrawProductApi } from '@/api/product'
import { agentApi } from '@/api/system'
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
import type {
  AgentOption,
  WithdrawProductMerchantBindForm,
  WithdrawProductMerchantRate,
  WithdrawProductMerchantRateQuery,
} from '@/types'

interface BindRow {
  merchantId: number
  merchantAccount: string
  merchantName: string
  merchantStatus: number
  bound: boolean
  agentAccount: string | null
  agentWithdrawRate: number | null
  agentWithdrawSingleFee: number | null
  merchantRate: number
  singleFee: number
}

interface UnbindRow {
  merchantId: number
  merchantAccount: string
  merchantName: string
  merchantRate: number
  singleFee: number
  agentAccount: string | null
}

const props = defineProps<{
  modelValue: boolean
  productId: number
  productName?: string
}>()

defineEmits<{ (e: 'update:modelValue', v: boolean): void }>()

const { canWrite, hasPermission } = useTenantBusinessWrite()
const canEdit = computed(() => canWrite.value && hasPermission('withdraw.product.update'))

const loading = ref(false)
const saving = ref(false)
const activeTab = ref<'bind' | 'unbind'>('bind')
const bindRows = ref<BindRow[]>([])
const unbindRows = ref<UnbindRow[]>([])
const bindSelected = ref<BindRow[]>([])
const unbindSelected = ref<UnbindRow[]>([])
const bindTableRef = ref<TableInstance>()
const unbindTableRef = ref<TableInstance>()
const query = reactive<WithdrawProductMerchantRateQuery>({ merchantAccount: '', merchantName: '', agentId: undefined })
const agentOptions = ref<AgentOption[]>([])
const fillRatePct = ref<number | null>(null)
const fillSingleFee = ref<number | null>(null)

function mapBindRow(item: WithdrawProductMerchantRate): BindRow {
  return {
    merchantId: item.merchantId,
    merchantAccount: item.merchantAccount,
    merchantName: item.merchantName,
    merchantStatus: item.merchantStatus,
    bound: item.bound,
    agentAccount: item.agentAccount ?? null,
    agentWithdrawRate: item.agentWithdrawRate ?? null,
    agentWithdrawSingleFee: item.agentWithdrawSingleFee ?? null,
    merchantRate: item.bound ? displayPayMerchantRate(item.merchantRate) : 0,
    singleFee: item.bound ? roundPayMerchantSingleFee(item.singleFee) : 0,
  }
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
  Object.assign(query, { merchantAccount: '', merchantName: '', agentId: undefined })
  void loadMerchants()
}

function resetFill() {
  fillRatePct.value = null
  fillSingleFee.value = null
}

function applyFill() {
  if (bindSelected.value.length === 0) {
    ElMessage.warning('请先勾选要填充的商户')
    return
  }
  const hasRate = fillRatePct.value != null
  const hasFee = fillSingleFee.value != null
  if (!hasRate && !hasFee) {
    ElMessage.warning('请填写要统一填充的费率或单笔费')
    return
  }
  for (const row of bindSelected.value) {
    if (hasRate) row.merchantRate = pctInputToRate(fillRatePct.value) ?? 0
    if (hasFee) row.singleFee = roundPayMerchantSingleFee(fillSingleFee.value)
  }
  ElMessage.success(`已填充 ${bindSelected.value.length} 个商户`)
}

async function loadMerchants() {
  loading.value = true
  try {
    const params: WithdrawProductMerchantRateQuery = {}
    if (query.merchantAccount?.trim()) params.merchantAccount = query.merchantAccount.trim()
    if (query.merchantName?.trim()) params.merchantName = query.merchantName.trim()
    if (query.agentId != null) params.agentId = query.agentId
    const merchants = await withdrawProductApi.getMerchants(props.productId, params) || []
    bindRows.value = merchants.map(mapBindRow)
    unbindRows.value = merchants
      .filter(item => item.bound)
      .map(item => ({
        merchantId: item.merchantId,
        merchantAccount: item.merchantAccount,
        merchantName: item.merchantName,
        merchantRate: displayPayMerchantRate(item.merchantRate),
        singleFee: roundPayMerchantSingleFee(item.singleFee),
        agentAccount: item.agentAccount ?? null,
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
  Object.assign(query, { merchantAccount: '', merchantName: '', agentId: undefined })
  resetFill()
  try {
    agentOptions.value = await agentApi.getOptions() || []
  } catch {
    agentOptions.value = []
  }
  await loadMerchants()
}

function rowError(row: BindRow): string | null {
  const rateError = payMerchantRateError(row.merchantRate, row.agentWithdrawRate)
  if (rateError) return rateError
  const agentFee = row.agentWithdrawSingleFee
  if (agentFee != null && agentFee > 0 && !(row.singleFee > agentFee)) {
    return `商户单笔费须大于所属代理的单笔费 ${formatCnyYuan(agentFee)}`
  }
  return null
}

function warnRow(row: BindRow): boolean {
  const message = rowError(row)
  if (!message) return false
  ElMessage.warning(row.merchantAccount ? `商户 ${row.merchantAccount}：${message}` : message)
  return true
}

async function handleBind() {
  if (bindSelected.value.length === 0) {
    ElMessage.warning('请至少勾选一个商户')
    return
  }
  const invalid = bindSelected.value.find(row => warnRow(row))
  if (invalid) return
  const payload: WithdrawProductMerchantBindForm = {
    items: bindSelected.value.map(row => ({
      merchantId: row.merchantId,
      merchantRate: roundPayMerchantRate(row.merchantRate),
      singleFee: roundPayMerchantSingleFee(row.singleFee),
    })),
  }
  saving.value = true
  try {
    await withdrawProductApi.bindMerchants(props.productId, payload)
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
    await withdrawProductApi.unbindMerchants(props.productId, {
      merchantIds: unbindSelected.value.map(row => row.merchantId),
    })
    ElMessage.success('批量解绑成功')
    await loadMerchants()
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.hint { margin: 0 0 12px; font-size: 13px; color: #334155; }
.fill-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 12px; }
.fill-label { font-size: 13px; color: #334155; }
.fill-rate { width: 120px; }
.fill-fee { width: 120px; }
.rate-input { display: flex; align-items: center; gap: 4px; width: 100%; }
.rate-suffix { color: #334155; font-size: 12px; flex-shrink: 0; }
.text-muted { color: #334155; font-size: 12px; }
.agent-tag { margin-left: 6px; font-size: 12px; color: #334155; }
.empty-tip { margin: 12px 0 0; font-size: 13px; color: #334155; text-align: center; }
</style>
