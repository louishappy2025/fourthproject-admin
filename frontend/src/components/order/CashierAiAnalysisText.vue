<template>
  <div class="cashier-ai-text">
    <p
      v-for="(line, index) in lines"
      :key="index"
      class="cashier-ai-line"
      :class="cashierAiLineClass(line)"
    >
      <template v-for="(part, partIndex) in splitCashierAiAnalysisLine(line)" :key="partIndex">
        <button
          v-if="part.orderNo"
          type="button"
          class="cashier-ai-order-link"
          @click="$emit('compare', part.orderNo)"
        >{{ part.text }}</button>
        <span v-else>{{ part.text }}</span>
      </template>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { cashierAiAnalysisLines, cashierAiLineClass, splitCashierAiAnalysisLine } from '@/utils/cashierAi'

const props = defineProps<{ text: string }>()
defineEmits<{ compare: [orderNo: string] }>()

const lines = computed(() => cashierAiAnalysisLines(props.text))
</script>

<style scoped>
.cashier-ai-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  color: #1e293b;
}
.cashier-ai-line {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
}
.cashier-ai-line.is-fail { color: #e5484d; }
.cashier-ai-line.is-unknown { color: #c2410c; }
.cashier-ai-line.is-pass { color: #15803d; }
.cashier-ai-line.is-hint {
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: #eff6ff;
  color: #1e40af;
}
.cashier-ai-order-link {
  padding: 0;
  border: 0;
  background: none;
  color: #1d4ed8;
  font: inherit;
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
}
</style>
