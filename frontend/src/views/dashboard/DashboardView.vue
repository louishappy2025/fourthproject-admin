<template>
  <div class="dashboard">
    <div class="page-header">
      <div>
        <h2>数据概览</h2>
        <p class="page-note">今日截至当前时刻，不含测试单。代付只统计子单。收银台已包含在代收中。</p>
      </div>
      <div class="page-header-side">
        <span v-if="updatedAt" class="updated-at">数据更新于 {{ updatedAt }}</span>
        <el-button type="primary" :icon="Refresh" :loading="loading" :disabled="forbidden" @click="load(false)">刷新</el-button>
      </div>
    </div>

    <div v-if="forbidden" class="empty-card">当前账号没有数据概览权限</div>

    <template v-else-if="overview">
      <section class="balance-card">
        <div v-for="item in balanceItems" :key="item.label" class="balance-item">
          <span class="balance-label">{{ item.label }}</span>
          <strong class="balance-value">{{ money(item.value) }}</strong>
        </div>
      </section>

      <section v-for="block in blocks" :key="block.key" class="biz" :class="`biz--${block.key}`">
        <div class="biz-head">
          <div class="biz-title">
            <h3>{{ block.title }}</h3>
            <span v-if="block.hint" class="biz-hint">{{ block.hint }}</span>
          </div>
          <span class="biz-yesterday">
            昨日全天成功 {{ money(block.biz.yesterday.successAmount) }}
            · {{ countText(block.biz.yesterday.successCount) }} 笔
            · 成功率 {{ rateText(block.biz.yesterday.successRate) }}
          </span>
        </div>

        <div class="hero-grid">
          <article class="hero">
            <span class="hero-label">今日成功金额</span>
            <strong class="hero-value">{{ money(block.biz.today.successAmount) }}</strong>
            <span class="delta" :class="`delta--${block.amountDelta.dir}`">{{ block.amountDelta.text }}</span>
          </article>
          <article class="hero">
            <span class="hero-label">今日成功笔数</span>
            <strong class="hero-value">{{ countText(block.biz.today.successCount) }}</strong>
            <span class="delta" :class="`delta--${block.countDelta.dir}`">{{ block.countDelta.text }}</span>
            <span class="hero-sub">共 {{ countText(block.biz.today.totalCount) }} 笔</span>
          </article>
          <article class="hero">
            <span class="hero-label">今日成功率</span>
            <strong class="hero-value">{{ rateText(block.biz.today.successRate) }}</strong>
            <span class="delta" :class="`delta--${block.rateDelta.dir}`">{{ block.rateDelta.text }}</span>
            <span class="hero-sub">{{ countText(block.biz.today.successCount) }} / {{ countText(block.biz.today.totalCount) }}</span>
          </article>
          <article class="hero">
            <span class="hero-label">近 1 小时成功率</span>
            <strong class="hero-value">{{ rateText(block.biz.last1h.successRate) }}</strong>
            <span class="hero-sub">
              {{ countText(block.biz.last1h.successCount) }} / {{ countText(block.biz.last1h.totalCount) }} 笔
              · {{ money(block.biz.last1h.successAmount) }}
            </span>
          </article>
        </div>

        <div class="metric-grid">
          <div v-for="metric in block.metrics" :key="metric.label" class="metric">
            <span>{{ metric.label }}</span>
            <strong>{{ money(metric.value) }}</strong>
          </div>
        </div>

        <div class="backlog-row">
          <div v-for="item in block.biz.backlog" :key="item.key" class="backlog" :class="{ 'backlog--hot': num(item.count) > 0 }">
            <span class="backlog-label">{{ item.label }}</span>
            <strong>{{ countText(item.count) }} 笔</strong>
            <span>{{ money(item.amount) }}</span>
          </div>
        </div>

        <div class="chart-card">
          <div class="chart-title">今日成功金额</div>
          <v-chart class="chart" :option="block.chart" autoresize />
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { runInBackground } from '@/api/http'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import VChart from 'vue-echarts'
import { Refresh } from '@element-plus/icons-vue'
import { realtimeApi } from '@/api/realtime'
import { useAuthStore } from '@/stores/auth'
import type { BizOverview, DashboardOverview, OverviewHourly } from '@/types'
import { formatCnyYuan } from '@/utils/amountFormat'

use([CanvasRenderer, BarChart, GridComponent, TooltipComponent])

const authStore = useAuthStore()
const overview = ref<DashboardOverview | null>(null)
const loading = ref(false)
const forbidden = ref(false)
let timer: ReturnType<typeof setInterval> | null = null
let polling = false

const updatedAt = computed(() => formatServerNow(overview.value?.serverNow))

const balanceItems = computed(() => {
  const balances = overview.value?.balances
  if (!balances) return []
  return [
    { label: '代收商户', value: balances.payMerchant },
    { label: '代付商户', value: balances.withdrawMerchant },
    { label: '代收供应商', value: balances.paySupplier },
    { label: '代付供应商', value: balances.withdrawSupplier },
    { label: '代理', value: balances.agent },
  ]
})

const blocks = computed(() => {
  const data = overview.value
  if (!data) return []
  const sources = [
    data.pay ? { key: 'pay', title: '代收', color: '#2563eb', biz: data.pay, hint: '含收银台' } : null,
    data.cashier ? { key: 'cashier', title: '收银台', color: '#0f766e', biz: data.cashier, hint: '已包含在代收中，不要相加' } : null,
    data.withdraw ? { key: 'withdraw', title: '代付', color: '#b45309', biz: data.withdraw, hint: '' } : null,
  ].filter((block) => block != null)
  return sources.map((block) => ({
    ...block,
    amountDelta: amountDelta(block.biz.today.successAmount, block.biz.yesterdaySamePeriod.successAmount),
    countDelta: amountDelta(block.biz.today.successCount, block.biz.yesterdaySamePeriod.successCount),
    rateDelta: rateDelta(block.biz.today.successRate, block.biz.yesterdaySamePeriod.successRate),
    metrics: incomeMetrics(block.biz),
    chart: hourlyChart(block.biz.todayHourly, block.color),
  }))
})

function num(value: number | string | null | undefined) {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

function money(value: number | string | null | undefined) {
  return formatCnyYuan(num(value))
}

function countText(value: number | string | null | undefined) {
  return num(value).toLocaleString('zh-CN')
}

function rateText(value: number | string | null | undefined) {
  return `${num(value).toFixed(2)}%`
}

function formatServerNow(value?: string | null) {
  if (!value) return ''
  return value.replace('T', ' ').slice(0, 19)
}

function amountDelta(current: number | string, base: number | string) {
  const now = num(current)
  const prev = num(base)
  if (prev === 0 && now === 0) return { dir: 'flat' as const, text: '与昨日同期持平' }
  if (prev === 0) return { dir: 'up' as const, text: '昨日同期为 0' }
  const pct = ((now - prev) / prev) * 100
  if (Math.abs(pct) < 0.05) return { dir: 'flat' as const, text: '与昨日同期持平' }
  const abs = Math.abs(pct)
  const shown = abs >= 100 ? abs.toFixed(0) : abs.toFixed(1)
  return {
    dir: pct > 0 ? 'up' as const : 'down' as const,
    text: `${pct > 0 ? '↑' : '↓'} ${shown}% 较昨日同期`,
  }
}

function rateDelta(current: number | string, base: number | string) {
  const diff = num(current) - num(base)
  if (Math.abs(diff) < 0.005) return { dir: 'flat' as const, text: '与昨日同期持平' }
  return {
    dir: diff > 0 ? 'up' as const : 'down' as const,
    text: `${diff > 0 ? '↑' : '↓'} ${Math.abs(diff).toFixed(2)} 个百分点`,
  }
}

function incomeMetrics(biz: BizOverview) {
  const today = biz.today
  return [
    { label: '手续费', value: today.fee },
    { label: '通道成本', value: today.channelCost },
    { label: '代理收益', value: today.agentIncome },
    { label: '平台收益', value: today.platformIncome },
    { label: '商户入账', value: today.merchantIncome },
    { label: '今日总金额', value: today.totalAmount },
  ]
}

function hourlyChart(rows: OverviewHourly[], color: string) {
  const hourly = rows || []
  return {
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#fff',
      borderColor: '#e2e8f0',
      textStyle: { color: '#0f172a', fontSize: 12 },
      formatter: (params: { dataIndex: number }[]) => {
        const row = hourly[params[0]?.dataIndex ?? 0]
        if (!row) return ''
        const hour = String(row.hour).padStart(2, '0')
        return `${hour}:00<br/>成功金额 ${money(row.successAmount)}<br/>成功 ${countText(row.successCount)} / 共 ${countText(row.totalCount)} 笔`
      },
    },
    grid: { left: 8, right: 12, top: 16, bottom: 4, containLabel: true },
    xAxis: {
      type: 'category',
      data: hourly.map((row) => String(row.hour).padStart(2, '0')),
      axisTick: { show: false },
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisLabel: { color: '#334155', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: '#f1f5f9' } },
      axisLabel: { color: '#334155', fontSize: 11, formatter: (value: number) => (value >= 10000 ? `${value / 10000}万` : String(value)) },
    },
    series: [{
      type: 'bar',
      data: hourly.map((row) => num(row.successAmount)),
      barMaxWidth: 18,
      itemStyle: { color, borderRadius: [3, 3, 0, 0] },
    }],
  }
}

async function load(silent: boolean) {
  if (forbidden.value || polling) return
  polling = true
  if (!silent) loading.value = true
  try {
    overview.value = await realtimeApi.getOverview(silent)
  } catch (err) {
    const status = (err as { response?: { status?: number } })?.response?.status
    if (status === 403) {
      forbidden.value = true
      if (timer) clearInterval(timer)
      timer = null
    }
  } finally {
    loading.value = false
    polling = false
  }
}

onMounted(() => {
  if (!authStore.hasPermission('realtime.view')) {
    forbidden.value = true
    return
  }
  void load(false)
  timer = setInterval(() => { void runInBackground(() => load(true)) }, 30000)
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
})
</script>

<style scoped>
.dashboard {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.page-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.page-header h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: #0f172a;
}

.page-note {
  margin: 4px 0 0;
  font-size: 13px;
  color: #334155;
}

.page-header-side {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.updated-at {
  font-size: 13px;
  color: #334155;
}

.empty-card,
.balance-card,
.biz,
.chart-card {
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
}

.empty-card {
  padding: 28px 16px;
  text-align: center;
  color: #334155;
}

.balance-card {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
}

.balance-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
}

.balance-item + .balance-item {
  border-left: 1px solid #e2e8f0;
}

.balance-label {
  font-size: 13px;
  color: #334155;
}

.balance-value {
  font-size: 18px;
  font-weight: 700;
  color: #0f172a;
  font-variant-numeric: tabular-nums;
}

.biz {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
}

.biz-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.biz-head h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: #0f172a;
}

.biz-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.biz-hint {
  font-size: 13px;
  font-weight: 500;
  color: #334155;
}

.biz--pay .biz-head h3 { color: #1d4ed8; }
.biz--cashier .biz-head h3 { color: #0f766e; }
.biz--withdraw .biz-head h3 { color: #b45309; }

.biz-yesterday {
  font-size: 13px;
  color: #334155;
}

.hero-grid,
.metric-grid,
.backlog-row {
  display: grid;
  gap: 12px;
}

.hero-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.metric-grid { grid-template-columns: repeat(6, minmax(0, 1fr)); }
.backlog-row { grid-template-columns: repeat(3, minmax(0, 1fr)); }

.hero,
.metric,
.backlog {
  min-width: 0;
  padding: 12px 14px;
  border-radius: 10px;
  background: #f8fafc;
}

.hero-label,
.metric span,
.backlog-label {
  display: block;
  font-size: 13px;
  color: #334155;
}

.hero-value {
  display: block;
  margin-top: 6px;
  font-size: 26px;
  line-height: 1.2;
  font-weight: 700;
  color: #0f172a;
  font-variant-numeric: tabular-nums;
}

.hero-sub,
.delta {
  display: block;
  margin-top: 6px;
  font-size: 13px;
  color: #334155;
}

.delta--up { color: #15803d; }
.delta--down { color: #b91c1c; }

.metric strong,
.backlog strong {
  display: block;
  margin-top: 4px;
  font-size: 16px;
  color: #0f172a;
  font-variant-numeric: tabular-nums;
}

.backlog {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.backlog span:last-child {
  font-size: 13px;
  color: #334155;
}

.backlog--hot {
  background: #fff7ed;
}

.chart-card {
  padding: 12px 12px 4px;
}

.chart-title {
  padding: 0 4px;
  font-size: 13px;
  font-weight: 650;
  color: #334155;
}

.chart {
  height: 220px;
}

@media (max-width: 1100px) {
  .balance-card,
  .hero-grid,
  .metric-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .balance-item + .balance-item { border-left: 0; }
  .balance-item { border-top: 1px solid #e2e8f0; }
  .balance-item:nth-child(-n + 2) { border-top: 0; }
}

@media (max-width: 768px) {
  .page-header,
  .biz-head,
  .page-header-side {
    flex-direction: column;
    align-items: flex-start;
  }
  .hero-grid,
  .metric-grid,
  .backlog-row,
  .balance-card {
    grid-template-columns: 1fr 1fr;
  }
  .hero-value { font-size: 22px; }
  .balance-item:nth-child(odd) { border-right: 1px solid #e2e8f0; }
  .balance-item:last-child:nth-child(odd) {
    grid-column: 1 / -1;
    border-right: 0;
  }
}
</style>
