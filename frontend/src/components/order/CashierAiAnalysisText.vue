<template>
  <div class="cashier-ai-text">
    <template v-for="(block, index) in blocks" :key="index">
      <p
        v-if="block.kind === 'conclusion'"
        class="cashier-ai-conclusion"
        :class="`is-${block.tone}`"
      >{{ block.text }}</p>
      <p v-else-if="block.kind === 'summary'" class="cashier-ai-summary">{{ block.text }}</p>
      <p v-else-if="block.kind === 'note'" class="cashier-ai-note">{{ block.text }}</p>
      <div
        v-else-if="block.kind === 'check'"
        class="cashier-ai-check"
        :class="`is-${block.result}`"
      >
        <span class="cashier-ai-check-icon" aria-hidden="true">
          <svg v-if="block.result === 'fail'" viewBox="0 0 16 16">
            <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" stroke-width="1.5" />
            <path d="M5.6 5.6 10.4 10.4M10.4 5.6 5.6 10.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
          </svg>
          <svg v-else-if="block.result === 'unknown'" viewBox="0 0 16 16">
            <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" stroke-width="1.5" />
            <path d="M8 4.8v3.5l2.2 1.3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <svg v-else viewBox="0 0 16 16">
            <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" stroke-width="1.5" />
            <path d="M5.2 8.1 7.1 10l3.8-4.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </span>
        <div class="cashier-ai-check-body">
          <div class="cashier-ai-check-main">
            <span class="cashier-ai-check-title">{{ block.title }}</span>
            <span v-if="block.percent" class="cashier-ai-check-percent">{{ block.percent }}</span>
          </div>
          <p v-if="block.detail" class="cashier-ai-check-detail">
            <template v-for="(part, partIndex) in splitCashierAiAnalysisLine(block.detail)" :key="partIndex">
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
      </div>
      <p v-else class="cashier-ai-line is-hint">
        <template v-for="(part, partIndex) in splitCashierAiAnalysisLine(block.text)" :key="partIndex">
          <button
            v-if="part.orderNo"
            type="button"
            class="cashier-ai-order-link"
            @click="$emit('compare', part.orderNo)"
          >{{ part.text }}</button>
          <span v-else>{{ part.text }}</span>
        </template>
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { parseCashierAiAnalysis, splitCashierAiAnalysisLine } from '@/utils/cashierAi'

const props = defineProps<{ text: string }>()
defineEmits<{ compare: [orderNo: string] }>()

const blocks = computed(() => parseCashierAiAnalysis(props.text))
</script>

<style scoped>
.cashier-ai-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: #1e293b;
}
.cashier-ai-conclusion {
  margin: 0 0 8px;
  font-weight: 650;
}
.cashier-ai-conclusion.is-fail { color: #e11d48; }
.cashier-ai-conclusion.is-unknown { color: #c2410c; }
.cashier-ai-conclusion.is-pass { color: #15803d; }
.cashier-ai-summary {
  margin: 0 0 10px;
  padding: 8px 10px;
  border-radius: 8px;
  background: #f1f5f9;
  color: #334155;
}
.cashier-ai-note {
  margin: 0 0 8px;
  color: #475569;
  font-size: 12px;
}
.cashier-ai-check {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 7px 0;
}
.cashier-ai-check + .cashier-ai-check {
  border-top: 1px solid rgba(148, 163, 184, 0.28);
}
.cashier-ai-check-icon {
  flex: none;
  width: 16px;
  height: 16px;
  margin-top: 2px;
}
.cashier-ai-check-icon svg {
  display: block;
  width: 16px;
  height: 16px;
}
.cashier-ai-check.is-fail .cashier-ai-check-icon { color: #e11d48; }
.cashier-ai-check.is-unknown .cashier-ai-check-icon { color: #d97706; }
.cashier-ai-check.is-pass .cashier-ai-check-icon { color: #16a34a; }
.cashier-ai-check-body {
  flex: 1;
  min-width: 0;
}
.cashier-ai-check-main {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.cashier-ai-check-title {
  color: #0f172a;
  font-weight: 600;
}
.cashier-ai-check.is-unknown .cashier-ai-check-title { color: #c2410c; font-weight: 550; }
.cashier-ai-check.is-pass .cashier-ai-check-title { color: #15803d; font-weight: 550; }
.cashier-ai-check-percent {
  flex: none;
  color: #e11d48;
  font-size: 20px;
  font-weight: 700;
  line-height: 1;
}
.cashier-ai-check-detail {
  margin: 3px 0 0;
  color: #1e293b;
  font-size: 12px;
  line-height: 1.5;
  word-break: break-word;
}
.cashier-ai-line {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
}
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
