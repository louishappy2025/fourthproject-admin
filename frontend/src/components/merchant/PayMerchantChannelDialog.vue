<template>
  <el-dialog
    :model-value="modelValue"
    :title="`${merchantName || '商户'} — 通道绑定`"
    width="860px"
    :close-on-click-modal="false"
    @update:model-value="$emit('update:modelValue', $event)"
    @open="loadBindings"
  >
    <div v-if="canEdit" class="toolbar">
      <el-button type="primary" plain size="small" :loading="batchLoading" @click="handleBindAll">全部绑定</el-button>
      <el-button type="danger" plain size="small" :loading="batchLoading" @click="handleUnbindAll">全部解绑</el-button>
    </div>

    <el-table v-loading="loading" :data="bindings" size="small" style="width: 100%; margin-top: 8px" max-height="480">
      <el-table-column label="通道" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ row.channelName }}</template>
      </el-table-column>
      <el-table-column label="供应商" prop="supplierName" min-width="100" show-overflow-tooltip />
      <el-table-column label="通道状态" width="80" align="center">
        <template #default="{ row }">
          <el-tag :type="row.channelStatus ? 'success' : 'info'" size="small">{{ row.channelStatus ? '启用' : '禁用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="成本费率" width="88" align="right">
        <template #default="{ row }">{{ (row.channelRate * 100).toFixed(2) }}%</template>
      </el-table-column>
      <el-table-column label="绑定" width="72" align="center">
        <template #default="{ row }">
          <el-tag :type="row.bound ? 'success' : 'info'" size="small">{{ row.bound ? '已绑' : '未绑' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="商户费率" width="88" align="center">
        <template #default="{ row }">
          <span v-if="row.bound" :class="row.merchantRate == null ? 'text-muted' : ''">{{ formatRateOverride(row.merchantRate) }}</span>
          <span v-else class="text-muted">-</span>
        </template>
      </el-table-column>
      <el-table-column label="单笔费" width="80" align="center">
        <template #default="{ row }">
          <span v-if="row.bound" :class="row.singleFee == null ? 'text-muted' : ''">{{ formatSingleFeeOverride(row.singleFee) }}</span>
          <span v-else class="text-muted">-</span>
        </template>
      </el-table-column>
      <el-table-column v-if="canEdit" label="操作" width="160" fixed="right" align="center">
        <template #default="{ row }">
          <div class="table-actions">
            <el-button v-if="!row.bound" text type="primary" size="small" :loading="actingId === row.channelId" @click="openBindForm(row)">绑定</el-button>
            <template v-else>
              <el-button text type="warning" size="small" @click="openRateForm(row)">费率</el-button>
              <el-button text type="danger" size="small" :loading="actingId === row.channelId" @click="handleUnbind(row)">解绑</el-button>
            </template>
          </div>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog
      v-model="rateDialogVisible"
      :title="rateDialogTitle"
      width="400px"
      append-to-body
      :close-on-click-modal="false"
    >
      <el-form label-width="100px">
        <el-form-item label="商户费率">
          <div class="rate-field">
            <el-checkbox v-model="rateUseProductLevel.merchantRate" @change="onRateProductLevelChange('merchantRate')">使用产品级</el-checkbox>
            <el-input-number
              v-if="!rateUseProductLevel.merchantRate"
              v-model="rateForm.merchantRate"
              :min="0"
              :max="1"
              :step="0.001"
              :precision="4"
              style="width: 100%"
            />
          </div>
        </el-form-item>
        <el-form-item label="单笔费">
          <div class="rate-field">
            <el-checkbox v-model="rateUseProductLevel.singleFee" @change="onRateProductLevelChange('singleFee')">使用产品级</el-checkbox>
            <el-input-number
              v-if="!rateUseProductLevel.singleFee"
              v-model="rateForm.singleFee"
              :min="0"
              :precision="2"
              style="width: 100%"
            />
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="rateDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="rateSaving" @click="saveRate">保存</el-button>
      </template>
    </el-dialog>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, reactive, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { payMerchantApi } from '@/api/merchant'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import { formatCnyYuan } from '@/utils/amountFormat'
import type { PayMerchantChannelBinding, PayMerchantChannelRateForm } from '@/types'

const props = defineProps<{
  modelValue: boolean
  merchantId: number
  merchantName?: string
}>()

defineEmits<{ (e: 'update:modelValue', v: boolean): void }>()

const { hasPermission } = useTenantBusinessWrite()
const canEdit = computed(() => hasPermission('pay.merchant.channel.edit'))

const loading = ref(false)
const batchLoading = ref(false)
const actingId = ref<number | null>(null)
const bindings = ref<PayMerchantChannelBinding[]>([])

const rateDialogVisible = ref(false)
const rateSaving = ref(false)
const rateTarget = ref<PayMerchantChannelBinding | null>(null)
const rateMode = ref<'bind' | 'edit'>('edit')
const rateForm = reactive<{ merchantRate: number; singleFee: number }>({ merchantRate: 0, singleFee: 0 })
const rateUseProductLevel = reactive({ merchantRate: true, singleFee: true })

const rateDialogTitle = computed(() => {
  const name = rateTarget.value?.channelName ?? '通道'
  return rateMode.value === 'bind' ? `绑定「${name}」` : `编辑「${name}」费率覆盖`
})

function formatRateOverride(rate: number | null | undefined): string {
  if (rate == null) return '产品级'
  return `${(rate * 100).toFixed(2)}%`
}

function formatSingleFeeOverride(fee: number | null | undefined): string {
  if (fee == null) return '产品级'
  return fee > 0 ? formatCnyYuan(fee) : '¥0.00'
}

function buildRatePayload(): PayMerchantChannelRateForm {
  return {
    merchantRate: rateUseProductLevel.merchantRate ? null : rateForm.merchantRate,
    singleFee: rateUseProductLevel.singleFee ? null : rateForm.singleFee,
  }
}

function resetRateForm(row?: PayMerchantChannelBinding) {
  rateUseProductLevel.merchantRate = row?.merchantRate == null
  rateUseProductLevel.singleFee = row?.singleFee == null
  rateForm.merchantRate = row?.merchantRate ?? 0
  rateForm.singleFee = row?.singleFee ?? 0
}

function onRateProductLevelChange(field: 'merchantRate' | 'singleFee') {
  if (!rateUseProductLevel[field]) {
    if (field === 'merchantRate') rateForm.merchantRate = rateTarget.value?.merchantRate ?? 0
    else rateForm.singleFee = rateTarget.value?.singleFee ?? 0
  }
}

async function loadBindings() {
  loading.value = true
  try {
    bindings.value = await payMerchantApi.getChannels(props.merchantId)
  } finally {
    loading.value = false
  }
}

function openBindForm(row: PayMerchantChannelBinding) {
  rateTarget.value = row
  rateMode.value = 'bind'
  resetRateForm()
  rateDialogVisible.value = true
}

function openRateForm(row: PayMerchantChannelBinding) {
  rateTarget.value = row
  rateMode.value = 'edit'
  resetRateForm(row)
  rateDialogVisible.value = true
}

async function saveRate() {
  if (!rateTarget.value) return
  rateSaving.value = true
  try {
    const payload = buildRatePayload()
    if (rateMode.value === 'bind') {
      await payMerchantApi.bindChannel(props.merchantId, {
        channelId: rateTarget.value.channelId,
        ...payload,
      })
      ElMessage.success('通道已绑定')
    } else {
      await payMerchantApi.updateChannelRate(props.merchantId, rateTarget.value.channelId, payload)
      ElMessage.success('费率已更新')
    }
    rateDialogVisible.value = false
    await loadBindings()
  } finally {
    rateSaving.value = false
  }
}

async function handleUnbind(row: PayMerchantChannelBinding) {
  try {
    await ElMessageBox.confirm(`确定解绑通道「${row.channelName}」？`, '解绑确认', { type: 'warning' })
  } catch {
    return
  }
  actingId.value = row.channelId
  try {
    await payMerchantApi.unbindChannel(props.merchantId, row.channelId)
    ElMessage.success('已解绑')
    await loadBindings()
  } finally {
    actingId.value = null
  }
}

async function handleBindAll() {
  try {
    await ElMessageBox.confirm('将绑定所有启用的代收通道（已绑定的不重复插入），确定继续？', '全部绑定', { type: 'info' })
  } catch {
    return
  }
  batchLoading.value = true
  try {
    await payMerchantApi.bindAllChannels(props.merchantId)
    ElMessage.success('已全部绑定')
    await loadBindings()
  } finally {
    batchLoading.value = false
  }
}

async function handleUnbindAll() {
  try {
    await ElMessageBox.confirm('将解绑该商户的所有通道，确定继续？', '全部解绑', { type: 'warning' })
  } catch {
    return
  }
  batchLoading.value = true
  try {
    await payMerchantApi.unbindAllChannels(props.merchantId)
    ElMessage.success('已全部解绑')
    await loadBindings()
  } finally {
    batchLoading.value = false
  }
}
</script>

<style scoped>
.toolbar { display: flex; gap: 8px; }
.rate-field { display: flex; flex-direction: column; gap: 8px; width: 100%; }
.text-muted { color: #94a3b8; font-size: 12px; }
</style>
