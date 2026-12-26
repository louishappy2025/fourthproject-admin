<template>
  <div v-if="hints.length" class="behavior-hints" :class="{ compact }">
    <span v-if="showLabel" class="behavior-hints-label">可疑行为</span>
    <div class="behavior-hints-list">
      <el-tag
        v-for="item in hints"
        :key="item.code + item.text"
        :type="hintType(item.code)"
        size="small"
        effect="plain"
      >{{ item.text }}</el-tag>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { CashierBehaviorHint } from '@/types'

const props = withDefaults(defineProps<{
  hints?: CashierBehaviorHint[] | null
  compact?: boolean
  showLabel?: boolean
}>(), {
  compact: false,
  showLabel: false,
})

const hints = computed(() => (props.hints || []).filter(item => item?.text?.trim()))

function hintType(code?: string | null) {
  return code === 'page_not_opened' || code === 'no_page_events' ? 'danger' : 'warning'
}
</script>

<style scoped>
.behavior-hints {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.behavior-hints.compact {
  margin-top: 4px;
}
.behavior-hints-label {
  font-size: 12px;
  color: #64748b;
}
.behavior-hints-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.behavior-hints-list :deep(.el-tag) {
  height: auto;
  white-space: normal;
  line-height: 1.4;
  padding: 4px 8px;
}
</style>
