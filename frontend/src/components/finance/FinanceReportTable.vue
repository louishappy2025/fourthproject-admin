<template>
  <el-table :data="data" v-loading="loading" stripe style="width: 100%">
    <el-table-column label="名称" prop="name" min-width="140" show-overflow-tooltip />
    <el-table-column label="类型" prop="orderType" width="80" align="center" />
    <el-table-column label="总笔数" prop="totalCount" width="90" align="right" />
    <el-table-column label="总金额" min-width="110" align="right">
      <template #default="{ row }"><span class="amount-text">{{ formatMoney(row.totalAmount) }}</span></template>
    </el-table-column>
    <el-table-column :label="feeTotalLabel" min-width="110" align="right">
      <template #default="{ row }"><span class="fee-text">{{ formatMoney(row.totalFee) }}</span></template>
    </el-table-column>
    <el-table-column :label="feeAvgLabel" min-width="120" align="right">
      <template #default="{ row }">{{ formatMoney(row.avgFee, 4) }}</template>
    </el-table-column>
    <el-table-column
      v-if="feeMode === 'channel'"
      label="通道单笔费"
      min-width="120"
      align="right"
    >
      <template #default="{ row }">
        <span v-if="row.totalChannelSingleFee != null" class="fee-text">{{ formatMoney(row.totalChannelSingleFee) }}</span>
        <span v-else>-</span>
      </template>
    </el-table-column>
    <el-table-column v-if="feeMode === 'agent'" label="入款金额" min-width="110" align="right">
      <template #default="{ row }">
        <span v-if="row.creditAmount != null" class="amount-green">{{ formatMoney(row.creditAmount) }}</span>
        <span v-else>-</span>
      </template>
    </el-table-column>
    <el-table-column v-if="feeMode !== 'channel'" label="出款金额" min-width="110" align="right">
      <template #default="{ row }">
        <span v-if="row.debitAmount != null" class="amount-orange">{{ formatMoney(row.debitAmount) }}</span>
        <span v-else>-</span>
      </template>
    </el-table-column>
  </el-table>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { formatBackendCny } from '@/utils/amountFormat'
import { withMoney } from '@/utils/settlement'
import type { FinanceReportRow } from '@/types'

const props = withDefaults(defineProps<{
  data: FinanceReportRow[]
  loading?: boolean
  /** channel：通道总成本；agent：代理佣金；merchant：商户手续费 */
  feeMode?: 'merchant' | 'agent' | 'channel'
}>(), {
  feeMode: 'merchant',
})

const feeTotalLabel = computed(() => {
  if (props.feeMode === 'agent') return '总佣金'
  if (props.feeMode === 'channel') return '通道总成本'
  return '总手续费'
})
const feeAvgLabel = computed(() => {
  if (props.feeMode === 'agent') return '平均单笔佣金'
  if (props.feeMode === 'channel') return '平均通道成本'
  return '平均单笔手续费'
})

/** 报表金额为后端汇总，截断展示 */
function formatMoney(n: number | string | null | undefined, digits?: number) {
  return withMoney(formatBackendCny(Number(n ?? 0), digits))
}
</script>

<style scoped>
.amount-text { color: #2563eb; font-weight: 600; }
.fee-text { color: #334155; font-weight: 600; }
.amount-green { color: #059669; font-weight: 600; }
.amount-orange { color: #d97706; font-weight: 600; }
</style>
