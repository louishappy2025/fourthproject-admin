<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>每日余额报表</h2>
      <div class="page-title-bar-actions">
        <el-button v-if="canReset" :loading="resetting" @click="handleReset">重置链接</el-button>
      </div>
    </div>
    <p class="report-hint">每天零点后保存前一天结束时的商户余额。打开链接即可下载，不用登录。链接里的日期比余额日期晚一天：选 2026-12-31 的余额，链接日期是 20270101。日期按系统业务时区计算。</p>

    <div v-loading="loading" class="table-card report-card">
      <div class="report-row">
        <span class="report-label">余额日期</span>
        <el-date-picker
          v-model="balanceDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="选择余额日期"
          :disabled-date="disabledBalanceDate"
          :clearable="false"
        />
      </div>
      <div class="report-row">
        <span class="report-label">下载链接</span>
        <el-input :model-value="selectedUrl" readonly />
      </div>
      <div class="report-actions">
        <el-button :disabled="!selectedUrl" @click="copyText(selectedUrl)">复制</el-button>
        <el-button type="primary" :disabled="!selectedUrl" :loading="downloading" @click="downloadReport">下载</el-button>
      </div>
      <p v-if="link?.updatedAt" class="report-meta">链接更新时间 {{ link.updatedAt }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'FinanceBalanceReport' })
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { financeReportApi } from '@/api/financeReport'
import { getApiBaseUrl } from '@/api/http'
import { useAuthStore } from '@/stores/auth'
import { copyText } from '@/utils/clipboard'
import { addCalendarDays, businessToday, type CalendarDate } from '@/utils/settlement'
import type { BalanceReportLink } from '@/types'

const authStore = useAuthStore()
const canReset = computed(() => !authStore.isSuperAdmin && authStore.hasPermission('finance.balance_report.manage'))

const loading = ref(false)
const resetting = ref(false)
const downloading = ref(false)
const link = ref<BalanceReportLink | null>(null)
const balanceDate = ref('')

function pad(n: number) {
  return String(n).padStart(2, '0')
}

function formatYmd(date: CalendarDate) {
  return `${date.year}-${pad(date.month)}-${pad(date.day)}`
}

function parseYmd(value?: string | null): CalendarDate | null {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return null
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }
}

function yesterdayYmd() {
  return formatYmd(addCalendarDays(businessToday(), -1))
}

function absoluteUrl(pathOrUrl: string) {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl
  const base = (getApiBaseUrl() || window.location.origin).replace(/\/$/, '')
  return `${base}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`
}

const selectedUrl = computed(() => {
  const template = link.value?.urlTemplate
  const date = parseYmd(balanceDate.value)
  if (!template || !date) return ''
  const linkDate = formatYmd(addCalendarDays(date, 1)).replace(/-/g, '')
  return absoluteUrl(template.replace('{date}', linkDate))
})

function disabledBalanceDate(date: Date) {
  const ymd = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  return ymd > yesterdayYmd()
}

async function loadLink() {
  loading.value = true
  try {
    link.value = await financeReportApi.getBalanceReportLink()
    balanceDate.value = parseYmd(link.value.balanceDate) ? link.value.balanceDate.slice(0, 10) : yesterdayYmd()
  } finally {
    loading.value = false
  }
}

async function downloadReport() {
  if (!selectedUrl.value) return
  downloading.value = true
  try {
    const res = await fetch(selectedUrl.value)
    if (!res.ok) {
      const data = await res.json().catch(() => null) as { message?: string } | null
      ElMessage.error(data?.message || '下载失败')
      return
    }
    const blob = await res.blob()
    const href = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = href
    anchor.download = `商户余额_${balanceDate.value}.xlsx`
    anchor.click()
    URL.revokeObjectURL(href)
  } catch {
    ElMessage.error('下载失败')
  } finally {
    downloading.value = false
  }
}

async function handleReset() {
  try {
    await ElMessageBox.confirm('重置后旧链接立即失效，包括历史日期。确认重置？', '重置链接', {
      type: 'warning',
      confirmButtonText: '确认重置',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  resetting.value = true
  try {
    link.value = await financeReportApi.resetBalanceReportLink()
    ElMessage.success('链接已重置')
  } finally {
    resetting.value = false
  }
}

onMounted(loadLink)
</script>

<style scoped>
.report-hint { margin: 0 0 12px; font-size: 12px; color: #334155; line-height: 1.5; }
.report-card { padding: 20px; }
.report-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}
.report-label { width: 72px; flex-shrink: 0; font-size: 13px; color: #334155; }
.report-row :deep(.el-input) { flex: 1; }
.report-actions { display: flex; gap: 8px; padding-left: 84px; }
.report-meta { margin: 12px 0 0; padding-left: 84px; font-size: 12px; color: #64748b; }
</style>
