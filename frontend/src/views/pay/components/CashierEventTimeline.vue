<template>
  <div v-loading="loading">
    <div v-if="showTitle" class="title">会员行为</div>
    <el-alert
      v-if="timeline?.eventsPurged"
      class="purge-tip"
      type="warning"
      :closable="false"
      show-icon
      title="这条链接已超过 30 天，行为明细可能不完整"
    />
    <p v-if="errorText" class="error-text">{{ errorText }}</p>
    <template v-else-if="timeline">
      <div class="meta">
        <span>状态 {{ timeline.finalStatusLabel || '—' }}</span>
        <span>下发 {{ formatCashierStatsTime(timeline.createdAt) || '—' }}</span>
        <span>打开 {{ formatCashierStatsTime(timeline.openedAt) || '未打开' }}</span>
        <span v-if="timeline.openedIp">IP {{ timeline.openedIp }}</span>
        <span v-if="timeline.apiDomain">接口 {{ timeline.apiDomain }}</span>
      </div>
      <p v-if="timeline.openedUa" class="ua" :title="timeline.openedUa">{{ timeline.openedUa }}</p>
      <el-table :data="timeline.events" size="small" border empty-text="暂无行为记录">
        <el-table-column label="时间" min-width="168">
          <template #default="{ row }">{{ formatCashierStatsTime(row.occurredAt) || '—' }}</template>
        </el-table-column>
        <el-table-column label="行为" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">{{ row.label || row.type }}</template>
        </el-table-column>
        <el-table-column label="来源" width="80">
          <template #default="{ row }">{{ sourceLabel(row.source) }}</template>
        </el-table-column>
        <el-table-column label="时长" width="110">
          <template #default="{ row }">{{ formatDuration(row.durationMs) }}</template>
        </el-table-column>
        <el-table-column label="IP" min-width="130" show-overflow-tooltip>
          <template #default="{ row }">{{ row.clientIp || '—' }}</template>
        </el-table-column>
      </el-table>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { payApi } from '@/api/pay'
import type { CashierEventTimeline } from '@/types'
import { axiosErrorMessage, formatCashierStatsTime } from '@/utils/order'

const props = withDefaults(defineProps<{ platformOrderNo: string; showTitle?: boolean }>(), { showTitle: true })

const loading = ref(false)
const errorText = ref('')
const timeline = ref<CashierEventTimeline | null>(null)

function sourceLabel(source?: string | null) {
  if (source === 'server') return '后台'
  if (source === 'client') return '页面'
  return '—'
}

function formatDuration(ms?: number | null) {
  if (ms == null || Number.isNaN(Number(ms))) return '—'
  const sec = Math.max(0, Math.round(Number(ms) / 1000))
  if (sec < 60) return `${sec} 秒`
  const min = Math.floor(sec / 60)
  const rest = sec % 60
  return rest ? `${min} 分 ${rest} 秒` : `${min} 分`
}

async function load() {
  const orderNo = props.platformOrderNo.trim()
  if (!orderNo) {
    timeline.value = null
    errorText.value = ''
    return
  }
  loading.value = true
  errorText.value = ''
  try {
    timeline.value = await payApi.getCashierEventTimeline(orderNo)
  } catch (err) {
    timeline.value = null
    errorText.value = axiosErrorMessage(err) || '行为记录加载失败'
  } finally {
    loading.value = false
  }
}

watch(() => props.platformOrderNo, load, { immediate: true })
</script>

<style scoped>
.title { font-size: 13px; font-weight: 600; color: #334155; margin-bottom: 14px; padding-bottom: 10px; border-bottom: 1px solid #e2e8f0; }
.purge-tip { margin-bottom: 10px; }
.meta { display: flex; flex-wrap: wrap; gap: 8px 16px; margin-bottom: 8px; color: #334155; font-size: 13px; }
.ua { margin: 0 0 10px; color: #64748b; font-size: 12px; line-height: 1.5; word-break: break-all; }
.error-text { margin: 0; color: #b45309; font-size: 13px; }
</style>
