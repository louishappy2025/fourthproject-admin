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
    <CashierAiAnalysisText
      v-if="order.matchAiAnalysis"
      :text="order.matchAiAnalysis"
      @compare="openCompare"
    />
    <p v-else-if="order.matchAiStatus === 'pending'" class="cashier-ai-pending">正在分析付款截图，通常需要 10 到 30 秒</p>
    <div v-if="primaryReview" class="cashier-ai-primary">
      <button type="button" class="cashier-ai-primary-toggle" @click="primaryOpen = !primaryOpen">
        {{ primaryOpen ? '收起初审结果' : '查看初审结果' }}
      </button>
      <div v-if="primaryOpen" class="cashier-ai-primary-body">
        <p class="cashier-ai-primary-model">初审模型 {{ primaryReview.model || '-' }}</p>
        <CashierAiAnalysisText
          :text="primaryReview.analysis || '无分析内容'"
          @compare="openCompare"
        />
      </div>
    </div>
    <CashierSimilarProofDialog ref="compareRef" />
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import type { PayOrder, PayOrderAiReview } from '@/types'
import CashierAiBadge from '@/components/order/CashierAiBadge.vue'
import CashierAiAnalysisText from '@/components/order/CashierAiAnalysisText.vue'
import CashierSimilarProofDialog from '@/components/order/CashierSimilarProofDialog.vue'
import { payApi } from '@/api/pay'
import { cashierAiTagType, showCashierAi } from '@/utils/cashierAi'

const props = defineProps<{
  order: PayOrder
  canRetry?: boolean
  retrying?: boolean
}>()

defineEmits<{ retry: [] }>()

const primaryOpen = ref(false)
const primaryReview = ref<PayOrderAiReview | null>(null)
const compareRef = ref<InstanceType<typeof CashierSimilarProofDialog> | null>(null)
let loadSeq = 0

function findPrimaryReview(records: PayOrderAiReview[]) {
  const finalIndex = records.findIndex(item => item.isFinal)
  if (finalIndex < 0) return null
  const latestFinal = records[finalIndex]
  if (latestFinal.stage !== 'review') return null
  return records.slice(finalIndex + 1).find(item => item.stage === 'primary') || null
}

async function loadPrimaryReview() {
  const seq = ++loadSeq
  primaryOpen.value = false
  primaryReview.value = null
  if (props.order.matchAiStatus !== 'done' || !props.order.platformOrderNo) return
  try {
    const records = await payApi.getAiReviews(props.order.platformOrderNo)
    if (seq !== loadSeq) return
    primaryReview.value = findPrimaryReview(records || [])
  } catch {
    if (seq !== loadSeq) return
    primaryReview.value = null
  }
}

function openCompare(orderNo: string) {
  compareRef.value?.open(props.order.platformOrderNo, orderNo)
}

watch(
  () => [props.order.platformOrderNo, props.order.matchAiStatus, props.order.matchAiAnalysis] as const,
  () => { void loadPrimaryReview() },
  { immediate: true },
)
</script>

<style scoped>
.cashier-ai-analysis {
  margin-top: 8px;
  padding: 12px 14px;
  border-radius: 10px;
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
  background: #fff1f2;
  border-color: #fecdd3;
}
.cashier-ai-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}
.cashier-ai-head-right {
  display: flex;
  align-items: center;
  gap: 8px;
}
.cashier-ai-pending {
  margin: 0;
  font-size: 13px;
  color: #64748b;
}
.cashier-ai-primary {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed #fda4af;
}
.cashier-ai-analysis.is-success .cashier-ai-primary { border-top-color: #86efac; }
.cashier-ai-analysis.is-warning .cashier-ai-primary { border-top-color: #fcd34d; }
.cashier-ai-analysis.is-info .cashier-ai-primary { border-top-color: #cbd5e1; }
.cashier-ai-primary-toggle {
  padding: 0;
  border: 0;
  background: none;
  color: #2563eb;
  font-size: 13px;
  cursor: pointer;
}
.cashier-ai-primary-body {
  margin-top: 8px;
}
.cashier-ai-primary-model {
  margin: 0 0 6px;
  font-size: 12px;
  color: #475569;
}
</style>
