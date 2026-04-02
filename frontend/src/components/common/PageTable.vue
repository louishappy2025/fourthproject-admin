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
  /* 不透明底色，确保 fixed 列 sticky 遮挡正常 */
  background: #141824;
  --el-table-bg-color: #141824;
  --el-table-tr-bg-color: #141824;
  --el-table-row-hover-bg-color: #1d2744;
  --el-table-header-bg-color: #1a1f2e;
  --el-table-border-color: rgba(255, 255, 255, 0.06);
  --el-table-header-text-color: #94a3b8;
  --el-table-text-color: #cbd5e1;
  border-radius: 8px;
  overflow: hidden;
}

/* ─── 统一行高：固定 td/th 高度，确保所有页面表格行高一致 ─── */
:deep(.el-table__header tr > th.el-table__cell) {
  height: 44px;
  padding: 0 !important;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.5px;
  text-transform: uppercase;
}

:deep(.el-table__body tr > td.el-table__cell) {
  height: 52px;
  padding: 0 !important;
  font-size: 13px;
}

/* 单元格内容容器：flex 垂直居中 + 禁止换行 */
:deep(.el-table__cell .cell) {
  display: flex;
  align-items: center;
  white-space: nowrap;
  height: 100%;
  padding: 0 12px;
  box-sizing: border-box;
  overflow: hidden;
  justify-content: flex-start; /* 默认左对齐 */
}

/* EP align 对齐映射：EP 在 td/th 上添加 is-right/is-center class 或 inline text-align，
   flex 容器下需手动映射为 justify-content */
:deep(td.el-table__cell.is-right .cell),
:deep(th.el-table__cell.is-right .cell),
:deep(td.el-table__cell[style*="text-align: right"] .cell),
:deep(th.el-table__cell[style*="text-align: right"] .cell) {
  justify-content: flex-end;
}
:deep(td.el-table__cell.is-center .cell),
:deep(th.el-table__cell.is-center .cell),
:deep(td.el-table__cell[style*="text-align: center"] .cell),
:deep(th.el-table__cell[style*="text-align: center"] .cell) {
  justify-content: center;
}

/* 斑马纹行 - 使用预计算实色（rgba(255,255,255,0.065) 叠加 #141824） */
:deep(.el-table__body tr.el-table__row--striped > td.el-table__cell) {
  background-color: #232732 !important;
}

/* 斑马纹行固定列 - 与斑马纹同色，明确覆盖防止透视 */
:deep(.el-table__body tr.el-table__row--striped > td.el-table__cell.el-table-fixed-column--right),
:deep(.el-table__body tr.el-table__row--striped > td.el-table__cell.el-table-fixed-column--left) {
  background-color: #232732 !important;
}

/* 普通行固定列 */
:deep(td.el-table__cell.el-table-fixed-column--right),
:deep(td.el-table__cell.el-table-fixed-column--left) {
  background-color: #141824 !important;
}

/* hover 行固定列 */
:deep(.el-table__row:hover > td.el-table__cell.el-table-fixed-column--right),
:deep(.el-table__row:hover > td.el-table__cell.el-table-fixed-column--left) {
  background-color: #1d2744 !important;
}

/* 表头固定列 */
:deep(th.el-table__cell.el-table-fixed-column--right),
:deep(th.el-table__cell.el-table-fixed-column--left) {
  background-color: #1a1f2e !important;
}

/* ─────────────────────────────────────────────────────────
   操作列（右固定列）：横排布局 + 徽章风格按钮
   ───────────────────────────────────────────────────────── */

/* 强制横排，防止按钮换行导致行高膨胀 */
:deep(.el-table__cell.el-table-fixed-column--right .cell) {
  display: flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: 4px;
}

/* 操作按钮基础：紧凑高度 + 圆角 + 平滑过渡 */
:deep(.el-table__cell.el-table-fixed-column--right .el-button.is-text) {
  height: 24px !important;
  padding: 0 9px !important;
  font-size: 12px !important;
  font-weight: 500 !important;
  border-radius: 4px !important;
  margin: 0 !important;
  border: 1px solid transparent !important;
  transition: background-color 0.15s ease, border-color 0.15s ease !important;
  line-height: 1 !important;
}

/* Primary（详情 / 关联产品） */
:deep(.el-table__cell.el-table-fixed-column--right .el-button.is-text.el-button--primary) {
  color: #60a5fa !important;
  border-color: rgba(96, 165, 250, 0.28) !important;
  background: rgba(96, 165, 250, 0.07) !important;
}
:deep(.el-table__cell.el-table-fixed-column--right .el-button.is-text.el-button--primary:hover) {
  background: rgba(96, 165, 250, 0.18) !important;
  border-color: rgba(96, 165, 250, 0.55) !important;
}

/* Warning（编辑 / 补单） */
:deep(.el-table__cell.el-table-fixed-column--right .el-button.is-text.el-button--warning) {
  color: #fbbf24 !important;
  border-color: rgba(251, 191, 36, 0.28) !important;
  background: rgba(251, 191, 36, 0.07) !important;
}
:deep(.el-table__cell.el-table-fixed-column--right .el-button.is-text.el-button--warning:hover) {
  background: rgba(251, 191, 36, 0.18) !important;
  border-color: rgba(251, 191, 36, 0.55) !important;
}

/* Danger（删除） */
:deep(.el-table__cell.el-table-fixed-column--right .el-button.is-text.el-button--danger) {
  color: #f87171 !important;
  border-color: rgba(248, 113, 113, 0.28) !important;
  background: rgba(248, 113, 113, 0.07) !important;
}
:deep(.el-table__cell.el-table-fixed-column--right .el-button.is-text.el-button--danger:hover) {
  background: rgba(248, 113, 113, 0.18) !important;
  border-color: rgba(248, 113, 113, 0.55) !important;
}

/* Success（启用等） */
:deep(.el-table__cell.el-table-fixed-column--right .el-button.is-text.el-button--success) {
  color: #34d399 !important;
  border-color: rgba(52, 211, 153, 0.28) !important;
  background: rgba(52, 211, 153, 0.07) !important;
}
:deep(.el-table__cell.el-table-fixed-column--right .el-button.is-text.el-button--success:hover) {
  background: rgba(52, 211, 153, 0.18) !important;
  border-color: rgba(52, 211, 153, 0.55) !important;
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
