<template>
  <el-dialog
    :model-value="modelValue"
    :title="title"
    width="560px"
    @update:model-value="emit('update:modelValue', $event)"
    @open="loadRates"
  >
    <el-table v-loading="loading" :data="rates" size="small" empty-text="暂无已开通产品">
      <el-table-column label="产品" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ row.productName || row.productId }}</template>
      </el-table-column>
      <el-table-column label="商户费率" min-width="100" align="right">
        <template #default="{ row }">{{ formatRate(row.merchantRate) }}</template>
      </el-table-column>
      <el-table-column label="单笔费" min-width="100" align="right">
        <template #default="{ row }">{{ formatMoney(row.singleFee) }}</template>
      </el-table-column>
    </el-table>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { agentPortalApi } from '@/api/agentPortal'
import { formatBackendCny } from '@/utils/amountFormat'
import { withMoney } from '@/utils/settlement'
import type { AgentPortalMerchantRate } from '@/types'

const props = defineProps<{
  modelValue: boolean
  merchantId: number | null
  title: string
  kind: 'pay' | 'withdraw'
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

const loading = ref(false)
const rates = ref<AgentPortalMerchantRate[]>([])

function formatRate(rate?: number | null) {
  if (rate == null) return '-'
  return `${(rate * 100).toFixed(2)}%`
}

function formatMoney(val?: number | null) {
  if (val == null) return '-'
  return withMoney(formatBackendCny(val))
}

async function loadRates() {
  if (props.merchantId == null) {
    rates.value = []
    return
  }
  loading.value = true
  try {
    rates.value = props.kind === 'withdraw'
      ? await agentPortalApi.getWithdrawMerchantRates(props.merchantId)
      : await agentPortalApi.getPayMerchantRates(props.merchantId)
  } catch {
    rates.value = []
  } finally {
    loading.value = false
  }
}
</script>
