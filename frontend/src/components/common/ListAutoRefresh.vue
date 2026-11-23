<template>
  <div class="list-auto-refresh">
    <span class="list-auto-refresh__label">自动刷新</span>
    <el-switch :model-value="enabled" size="small" @update:model-value="onEnabledChange" />
    <el-radio-group :model-value="interval" size="small" @update:model-value="onIntervalChange">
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
  enabled: boolean
  interval: ListAutoRefreshSeconds
}>()

const emit = defineEmits<{
  'update:enabled': [value: boolean]
  'update:interval': [value: ListAutoRefreshSeconds]
}>()

function onEnabledChange(v: string | number | boolean) {
  emit('update:enabled', v === true)
}

function onIntervalChange(v: string | number | boolean | undefined) {
  const n = Number(v)
  emit('update:interval', n === 5 || n === 10 || n === 20 ? n : 20)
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
  color: #334155;
  white-space: nowrap;
}
</style>
