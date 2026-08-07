<template>
  <div class="status-cell">
    <el-tag :type="tagType" size="small" class="status-tag">{{ label }}</el-tag>
    <div v-if="showFailReason" class="status-fail-reason" :title="failReason!">
      {{ failReason }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  status: string
  failReason?: string | null
}>()

const statusMap: Record<string, { label: string; type: 'success' | 'warning' | 'danger' | 'info' }> = {
  created: { label: '已创建', type: 'info' },
  waiting_callback: { label: '待回调', type: 'warning' },
  forward_failed: { label: '转发失败', type: 'danger' },
  success: { label: '成功', type: 'success' },
  failed: { label: '失败', type: 'danger' },
  expired: { label: '已过期', type: 'info' },
  cancelled: { label: '已撤销', type: 'warning' },
  reversed: { label: '已冲正', type: 'info' },
  split: { label: '已拆单', type: 'warning' },
}

const tagType = computed(() => statusMap[props.status]?.type || 'info')
const label = computed(() => statusMap[props.status]?.label || props.status)

const showFailReason = computed(() =>
  props.status === 'forward_failed' && !!props.failReason?.trim(),
)
</script>

<style scoped>
.status-cell {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  max-width: 100%;
  text-align: left;
}

.status-tag {
  flex-shrink: 0;
}

.status-fail-reason {
  font-size: 12px;
  line-height: 1.45;
  color: #dc2626;
  word-break: break-word;
  white-space: normal;
}
</style>
