<template>
  <div class="page-table">
    <el-table
      v-loading="loading"
      :data="data"
      :border="false"
      stripe
      style="width: 100%"
      v-bind="$attrs"
    >
      <slot />
    </el-table>
    <div v-if="total > 0" class="pagination-wrapper">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :total="total"
        :page-sizes="[10, 20, 50, 100]"
        layout="total, sizes, prev, pager, next, jumper"
        background
        @size-change="onPageChange"
        @current-change="onPageChange"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

interface Props {
  data: unknown[]
  total: number
  loading?: boolean
  page?: number
  size?: number
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  page: 1,
  size: 20,
})

const emit = defineEmits<{
  (e: 'page-change', page: number, size: number): void
}>()

const currentPage = ref(props.page)
const pageSize = ref(props.size)

watch(() => props.page, (v) => { currentPage.value = v })
watch(() => props.size, (v) => { pageSize.value = v })

function onPageChange() {
  emit('page-change', currentPage.value, pageSize.value)
}
</script>

<style scoped>
.page-table {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  padding: 4px 0;
}

:deep(.el-table) {
  background: transparent;
  --el-table-bg-color: transparent;
  --el-table-tr-bg-color: rgba(255, 255, 255, 0.02);
  --el-table-row-hover-bg-color: rgba(59, 130, 246, 0.08);
  --el-table-header-bg-color: rgba(255, 255, 255, 0.04);
  --el-table-border-color: rgba(255, 255, 255, 0.06);
  --el-table-header-text-color: #94a3b8;
  --el-table-text-color: #cbd5e1;
  border-radius: 8px;
  overflow: hidden;
}

:deep(.el-table__header th) {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.5px;
  text-transform: uppercase;
}

:deep(.el-table__row td) {
  font-size: 13px;
}

/* 与 EP 一致使用 td.el-table__cell，否则优先级低于官方条纹样式 */
:deep(.el-table__body tr.el-table__row--striped > td.el-table__cell) {
  background-color: var(--el-fill-color-lighter) !important;
}

:deep(.el-pagination) {
  --el-pagination-bg-color: rgba(255, 255, 255, 0.04);
  --el-pagination-button-color: #94a3b8;
  --el-pagination-hover-color: #60a5fa;
}

:deep(.el-pagination .el-pagination__total) {
  color: #6b7280;
  font-size: 13px;
}
</style>
