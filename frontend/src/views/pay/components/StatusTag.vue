<template>
  <el-tag :type="tagType" size="small" class="status-tag">{{ label }}</el-tag>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ status: string }>()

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
</script>
