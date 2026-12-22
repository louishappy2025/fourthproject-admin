<template>
  <span v-if="showCashierAi(order)" class="cashier-ai-badge">
    <el-tag :type="cashierAiTagType(order)" size="small" effect="plain">{{ cashierAiTagLabel(order) }}</el-tag>
    <el-tag
      v-if="cashierAiActionLabel(order.matchAiAction)"
      :type="cashierAiActionType(order.matchAiAction)"
      size="small"
      effect="plain"
    >{{ cashierAiActionLabel(order.matchAiAction) }}</el-tag>
  </span>
</template>

<script setup lang="ts">
import type { PayOrder } from '@/types'
import { cashierAiActionLabel, cashierAiActionType, cashierAiTagLabel, cashierAiTagType, showCashierAi } from '@/utils/cashierAi'

defineProps<{
  order: PayOrder
}>()
</script>

<style scoped>
.cashier-ai-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
</style>
