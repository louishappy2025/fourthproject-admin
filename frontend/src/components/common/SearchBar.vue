<template>
  <div class="search-bar">
    <el-form :model="model" inline @submit.prevent="onSearch">
      <slot />
      <el-form-item>
        <el-button type="primary" :icon="Search" @click="onSearch">搜索</el-button>
        <el-button :icon="Refresh" @click="onReset">重置</el-button>
      </el-form-item>
    </el-form>
  </div>
</template>

<script setup lang="ts">
import { Search, Refresh } from '@element-plus/icons-vue'

defineProps<{ model: Record<string, unknown> }>()
const emit = defineEmits<{
  (e: 'search'): void
  (e: 'reset'): void
}>()

function onSearch() { emit('search') }
function onReset() { emit('reset') }
</script>

<style scoped>
.search-bar {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 8px;
  padding: 16px 20px 4px;
  margin-bottom: 16px;
}

:deep(.el-form--inline .el-form-item) {
  margin-bottom: 12px;
  margin-right: 12px;
}

:deep(.el-input__wrapper),
:deep(.el-select__wrapper) {
  background: rgba(255, 255, 255, 0.04) !important;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.08) inset !important;
  border-radius: 6px !important;
}

:deep(.el-input__wrapper:hover),
:deep(.el-select__wrapper:hover) {
  box-shadow: 0 0 0 1px rgba(96, 165, 250, 0.4) inset !important;
}

:deep(.el-input__inner) {
  color: #e2e8f0 !important;
  font-size: 13px;
}

:deep(.el-input__inner::placeholder) {
  color: #4b5563 !important;
}

:deep(.el-select__placeholder) {
  color: #4b5563 !important;
  font-size: 13px;
}

:deep(.el-form-item__label) {
  color: #9ca3af;
  font-size: 13px;
}
</style>
