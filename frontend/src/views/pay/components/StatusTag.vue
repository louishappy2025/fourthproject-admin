<template>
  <div class="status-cell">
    <el-tag :type="tagType" size="small" class="status-tag" :class="extraClass">{{ label }}</el-tag>
    <div v-if="splitCountText" class="status-split-summary">{{ splitCountText }}</div>
    <div v-if="showFailReason" class="status-fail-reason" :title="failReason!">
      {{ failReason }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { WithdrawSplitSummary } from '@/types'

const props = defineProps<{
  status: string
  statusName?: string | null
  failReason?: string | null
  splitSummary?: WithdrawSplitSummary | null
}>()

/** 无 statusName 时的兜底文案（docs/api-order.md 3.1 / 3.9） */
const fallbackLabel: Record<string, string> = {
  created: '已创建',
  waiting_callback: '等待回调',
  forward_failed: '转发失败-待处置',
  matched: '已撮合',
  pending_review: '待审核',
  abnormal: '异常',
  success: '成功',
  failed: '失败',
  expired: '已过期',
  cancelled: '已取消',
  reversed: '已冲正',
  split: '已拆单',
}

type TagType = 'success' | 'warning' | 'danger' | 'info' | 'primary'

const colorMap: Record<string, { type: TagType; extra?: string }> = {
  created: { type: 'info' },
  waiting_callback: { type: 'primary' },
  forward_failed: { type: 'warning' },
  matched: { type: 'info', extra: 'status-tag--purple' },
  pending_review: { type: 'warning' },
  abnormal: { type: 'danger' },
  success: { type: 'success' },
  failed: { type: 'danger' },
  expired: { type: 'info' },
  cancelled: { type: 'info' },
  reversed: { type: 'danger' },
  split: { type: 'info' },
}

const splitDisplayColor: Record<string, TagType> = {
  成功: 'success',
  部分成功: 'warning',
  失败: 'danger',
  部分失败: 'danger',
  '成功-失败': 'warning',
  进行中: 'primary',
}

const splitDisplay = computed(() => props.splitSummary?.display?.trim() || '')

const tagType = computed(() => {
  if (props.status === 'split' && splitDisplay.value) {
    return splitDisplayColor[splitDisplay.value] || 'info'
  }
  return colorMap[props.status]?.type || 'info'
})
const extraClass = computed(() => colorMap[props.status]?.extra || '')
const label = computed(() => {
  if (props.status === 'split' && splitDisplay.value) {
    return `已拆单 · ${splitDisplay.value}`
  }
  return props.statusName?.trim() || fallbackLabel[props.status] || props.status
})

const splitCountText = computed(() => {
  const s = props.splitSummary
  if (props.status !== 'split' || !s) return ''
  return `成功 ${s.success} / 失败 ${s.failed} / 进行中 ${s.pending}`
})

const showFailReason = computed(() =>
  props.status === 'forward_failed' && !!props.failReason?.trim(),
)
</script>

<style scoped>
.status-cell {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  text-align: center;
}

.status-tag {
  flex-shrink: 0;
}

.status-tag--purple {
  --el-tag-bg-color: #f3e8ff;
  --el-tag-border-color: #d8b4fe;
  --el-tag-text-color: #7e22ce;
}

.status-split-summary {
  font-size: 12px;
  line-height: 1.45;
  color: #64748b;
  word-break: break-word;
  white-space: normal;
}

.status-fail-reason {
  font-size: 12px;
  line-height: 1.45;
  color: #dc2626;
  word-break: break-word;
  white-space: normal;
}
</style>
