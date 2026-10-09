<template>
  <div class="list-auto-refresh">
    <span class="list-auto-refresh__label">自动刷新</span>
    <el-radio-group :model-value="modelValue" size="small" @update:model-value="onChange">
      <el-radio-button
        v-for="opt in LIST_AUTO_REFRESH_OPTIONS"
        :key="opt.value"
        :value="opt.value"
      >
        {{ opt.label }}
      </el-radio-button>
    </el-radio-group>
  </div>
</template>

<script setup lang="ts">
import {
  LIST_AUTO_REFRESH_OPTIONS,
  type ListAutoRefreshSeconds,
} from '@/composables/useListAutoRefresh'

defineProps<{
  modelValue: ListAutoRefreshSeconds
}>()

const emit = defineEmits<{
  'update:modelValue': [value: ListAutoRefreshSeconds]
}>()

function onChange(v: string | number | boolean | undefined) {
  const n = Number(v)
  emit('update:modelValue', n === 5 || n === 10 || n === 20 ? n : 0)
}
</script>

<style scoped>
.list-auto-refresh {
  display: flex;
  align-items: center;
  gap: 8px;
}
.list-auto-refresh__label {
  font-size: 13px;
  color: #64748b;
  white-space: nowrap;
}
</style>
