<template>
  <div v-if="showCashierAi(order)" class="cashier-ai-analysis" :class="`is-${cashierAiTagType(order)}`">
    <div class="cashier-ai-head">
      <span>AI 分析</span>
      <div class="cashier-ai-head-right">
        <CashierAiBadge :order="order" />
        <el-button
          v-if="canRetry"
          size="small"
          :loading="retrying"
          @click="$emit('retry')"
        >重新分析</el-button>
      </div>
    </div>
    <pre v-if="order.matchAiAnalysis" class="cashier-ai-text">{{ order.matchAiAnalysis }}</pre>
    <p v-else-if="order.matchAiStatus === 'pending'" class="cashier-ai-pending">正在分析付款截图，通常需要 10 到 30 秒</p>
  </div>
</template>

<script setup lang="ts">
import type { PayOrder } from '@/types'
import CashierAiBadge from '@/components/order/CashierAiBadge.vue'
import { cashierAiTagType, showCashierAi } from '@/utils/cashierAi'

defineProps<{
  order: PayOrder
  canRetry?: boolean
  retrying?: boolean
}>()

defineEmits<{ retry: [] }>()
</script>

<style scoped>
.cashier-ai-analysis {
  margin-top: 8px;
  padding: 10px 12px;
  border-radius: 8px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}
.cashier-ai-analysis.is-success {
  background: #f0fdf4;
  border-color: #bbf7d0;
}
.cashier-ai-analysis.is-warning {
  background: #fffbeb;
  border-color: #fde68a;
}
.cashier-ai-analysis.is-danger {
  background: #fef2f2;
  border-color: #fecaca;
}
.cashier-ai-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 600;
  color: #334155;
}
.cashier-ai-head-right {
  display: flex;
  align-items: center;
  gap: 8px;
}
.cashier-ai-text {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.6;
  color: #1e293b;
}
.cashier-ai-pending {
  margin: 0;
  font-size: 13px;
  color: #64748b;
}
</style>
