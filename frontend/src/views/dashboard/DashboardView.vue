<template>
  <div class="dashboard">
    <div class="page-header">
      <h2>数据概览</h2>
      <div class="date-picker">
        <el-date-picker
          v-model="dateRange"
          type="daterange"
          :shortcuts="dateRangeShortcuts"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          :value-format="dateTimeValueFormat"
          size="small"
          @change="loadAnalytics"
        />
      </div>
    </div>

    <!-- 统计卡片 -->
    <div class="stat-cards">
      <div v-for="card in statCards" :key="card.title" class="stat-card">
        <div class="stat-icon" :style="{ background: card.gradient }">
          <el-icon size="22" color="#fff"><component :is="card.icon" /></el-icon>
        </div>
        <div class="stat-body">
          <div class="stat-value">{{ card.value }}</div>
          <div class="stat-title">{{ card.title }}</div>
        </div>
        <div class="stat-trend" :class="card.trend >= 0 ? 'up' : 'down'">
          <el-icon><component :is="card.trend >= 0 ? 'ArrowUp' : 'ArrowDown'" /></el-icon>
          {{ Math.abs(card.trend) }}%
        </div>
      </div>
    </div>

    <!-- 图表区域 -->
    <div class="charts-grid">
      <div class="chart-card wide">
        <div class="chart-header">
          <span class="chart-title">按产品交易统计</span>
          <el-tag size="small" type="info">支付金额</el-tag>
        </div>
        <v-chart class="chart" :option="productChartOption" autoresize />
      </div>

      <div class="chart-card">
        <div class="chart-header">
          <span class="chart-title">按供应商分布</span>
        </div>
        <v-chart class="chart" :option="supplierPieOption" autoresize />
      </div>

      <div class="chart-card wide">
        <div class="chart-header">
          <span class="chart-title">按商户交易排行</span>
          <el-tag size="small" type="success">Top 10</el-tag>
        </div>
        <v-chart class="chart" :option="merchantChartOption" autoresize />
      </div>

      <div class="chart-card">
        <div class="chart-header">
          <span class="chart-title">按通道成功率</span>
        </div>
        <v-chart class="chart" :option="channelRateOption" autoresize />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { BarChart, PieChart, LineChart } from 'echarts/charts'
import {
  GridComponent, TooltipComponent, LegendComponent,
  TitleComponent, DataZoomComponent,
} from 'echarts/components'
import VChart from 'vue-echarts'
import { analyticsApi } from '@/api/analytics'
import type { AnalyticsItem } from '@/types'
import { dateTimeValueFormat, normalizeRangeStart, normalizeRangeEnd, dateRangeShortcuts } from '@/utils/date'
import { Money, TrendCharts, CreditCard, Wallet } from '@element-plus/icons-vue'
import { formatCalcCny } from '@/utils/amountFormat'

use([CanvasRenderer, BarChart, PieChart, LineChart, GridComponent, TooltipComponent, LegendComponent, TitleComponent, DataZoomComponent])

const dateRange = ref<[string, string] | null>(null)
const products = ref<AnalyticsItem[]>([])
const merchants = ref<AnalyticsItem[]>([])
const suppliers = ref<AnalyticsItem[]>([])
const channels = ref<AnalyticsItem[]>([])

const statCards = computed(() => [
  {
    title: '支付总金额',
    value: formatAmount(products.value.reduce((s, i) => s + i.totalAmount, 0)),
    icon: Money,
    gradient: 'linear-gradient(135deg, #3b82f6, #6366f1)',
    trend: 8.2,
  },
  {
    title: '成功交易笔数',
    value: products.value.reduce((s, i) => s + i.successCount, 0).toLocaleString(),
    icon: TrendCharts,
    gradient: 'linear-gradient(135deg, #10b981, #059669)',
    trend: 5.4,
  },
  {
    title: '活跃商户数',
    value: merchants.value.length.toString(),
    icon: CreditCard,
    gradient: 'linear-gradient(135deg, #f59e0b, #d97706)',
    trend: -2.1,
  },
  {
    title: '通道数量',
    value: channels.value.length.toString(),
    icon: Wallet,
    gradient: 'linear-gradient(135deg, #ec4899, #db2777)',
    trend: 0,
  },
])

const chartTheme = {
  textStyle: { color: '#334155', fontSize: 12 },
  backgroundColor: 'transparent',
}

const productChartOption = computed(() => ({
  ...chartTheme,
  tooltip: {
    trigger: 'axis',
    backgroundColor: 'rgba(15, 17, 23, 0.9)',
    borderColor: '#e2e8f0',
    textStyle: { color: '#1e293b' },
  },
  grid: { left: '3%', right: '4%', bottom: '3%', top: '10%', containLabel: true },
  xAxis: {
    type: 'category',
    data: products.value.map(p => p.name),
    axisLine: { lineStyle: { color: '#e2e8f0' } },
    axisLabel: { color: '#334155' },
    axisTick: { show: false },
  },
  yAxis: {
    type: 'value',
    axisLine: { show: false },
    splitLine: { lineStyle: { color: '#f1f5f9' } },
    axisLabel: { color: '#334155', formatter: (v: number) => formatAmount(v) },
  },
  series: [
    {
      name: '成功金额',
      type: 'bar',
      data: products.value.map(p => p.successAmount),
      itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#60a5fa' }, { offset: 1, color: '#3b82f680' }] }, borderRadius: [4, 4, 0, 0] },
      barMaxWidth: 48,
    },
    {
      name: '总金额',
      type: 'bar',
      data: products.value.map(p => p.totalAmount),
      itemStyle: { color: 'rgba(99, 102, 241, 0.4)', borderRadius: [4, 4, 0, 0] },
      barMaxWidth: 48,
    },
  ],
}))

const supplierPieOption = computed(() => ({
  ...chartTheme,
  tooltip: {
    trigger: 'item',
    backgroundColor: 'rgba(15, 17, 23, 0.9)',
    borderColor: '#e2e8f0',
    textStyle: { color: '#1e293b' },
    formatter: '{b}: {d}%',
  },
  legend: {
    orient: 'vertical',
    right: 10,
    top: 'center',
    textStyle: { color: '#334155', fontSize: 12 },
    itemWidth: 12,
    itemHeight: 12,
  },
  series: [{
    type: 'pie',
    radius: ['50%', '75%'],
    center: ['40%', '50%'],
    data: suppliers.value.map((s, i) => ({
      name: s.name,
      value: s.successAmount,
      itemStyle: { color: ['#3b82f6', '#6366f1', '#10b981', '#f59e0b', '#ec4899', '#06b6d4'][i % 6] },
    })),
    label: { show: false },
    labelLine: { show: false },
    emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(59,130,246,0.5)' } },
  }],
}))

const merchantChartOption = computed(() => ({
  ...chartTheme,
  tooltip: {
    trigger: 'axis',
    axisPointer: { type: 'shadow' },
    backgroundColor: 'rgba(15, 17, 23, 0.9)',
    borderColor: '#e2e8f0',
    textStyle: { color: '#1e293b' },
  },
  grid: { left: '3%', right: '4%', bottom: '3%', top: '10%', containLabel: true },
  xAxis: {
    type: 'value',
    axisLine: { show: false },
    splitLine: { lineStyle: { color: '#f1f5f9' } },
    axisLabel: { color: '#334155', formatter: (v: number) => formatAmount(v) },
  },
  yAxis: {
    type: 'category',
    data: merchants.value.slice(0, 10).map(m => m.name).reverse(),
    axisLine: { lineStyle: { color: '#e2e8f0' } },
    axisLabel: { color: '#334155' },
    axisTick: { show: false },
  },
  series: [{
    type: 'bar',
    data: merchants.value.slice(0, 10).map(m => m.successAmount).reverse(),
    itemStyle: {
      color: { type: 'linear', x: 0, y: 0, x2: 1, y2: 0, colorStops: [{ offset: 0, color: '#10b98180' }, { offset: 1, color: '#10b981' }] },
      borderRadius: [0, 4, 4, 0],
    },
    barMaxWidth: 20,
  }],
}))

const channelRateOption = computed(() => ({
  ...chartTheme,
  tooltip: {
    trigger: 'item',
    backgroundColor: 'rgba(15, 17, 23, 0.9)',
    borderColor: '#e2e8f0',
    textStyle: { color: '#1e293b' },
    formatter: (p: { name: string; value: number }) => `${p.name}<br/>成功率: ${p.value.toFixed(1)}%`,
  },
  radar: {
    indicator: channels.value.slice(0, 6).map(c => ({ name: c.name, max: 100 })),
    axisLine: { lineStyle: { color: '#e2e8f0' } },
    splitLine: { lineStyle: { color: '#f1f5f9' } },
    splitArea: { areaStyle: { color: ['#f8fafc', '#f1f5f9'] } },
    name: { textStyle: { color: '#334155', fontSize: 11 } },
  },
  series: [{
    type: 'radar',
    data: [{
      value: channels.value.slice(0, 6).map(c => c.totalCount > 0 ? (c.successCount / c.totalCount * 100) : 0),
      name: '成功率',
      lineStyle: { color: '#60a5fa', width: 2 },
      areaStyle: { color: 'rgba(96, 165, 250, 0.15)' },
      symbol: 'circle',
      symbolSize: 6,
      itemStyle: { color: '#60a5fa' },
    }],
  }],
}))

function formatAmount(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}K`
  return formatCalcCny(v)
}

async function loadAnalytics() {
  const params = dateRange.value
    ? { startAt: normalizeRangeStart(dateRange.value[0]), endAt: normalizeRangeEnd(dateRange.value[1]) }
    : undefined

  const [p, m, s, c] = await Promise.allSettled([
    analyticsApi.byProducts(params),
    analyticsApi.byMerchants(params),
    analyticsApi.bySuppliers(params),
    analyticsApi.byChannels(params),
  ])

  if (p.status === 'fulfilled') products.value = p.value || []
  if (m.status === 'fulfilled') merchants.value = m.value || []
  if (s.status === 'fulfilled') suppliers.value = s.value || []
  if (c.status === 'fulfilled') channels.value = c.value || []
}

onMounted(loadAnalytics)
</script>

<style scoped>
.dashboard {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.page-header h2 {
  font-size: 20px;
  font-weight: 600;
  color: #1e293b;
  margin: 0;
}

.stat-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

.stat-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 20px;
  display: flex;
  align-items: center;
  gap: 16px;
  transition: border-color 0.2s, transform 0.2s;
}

.stat-card:hover {
  border-color: rgba(96, 165, 250, 0.2);
  transform: translateY(-2px);
}

.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-body {
  flex: 1;
}

.stat-value {
  font-size: 22px;
  font-weight: 700;
  color: #1e293b;
  line-height: 1.2;
}

.stat-title {
  font-size: 12px;
  color: #334155;
  margin-top: 4px;
}

.stat-trend {
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  font-weight: 600;
}

.stat-trend.up { color: #10b981; }
.stat-trend.down { color: #ef4444; }

.charts-grid {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 16px;
}

.chart-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 20px;
}

.chart-card.wide {
  grid-column: span 2;
}

.chart-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.chart-title {
  font-size: 14px;
  font-weight: 600;
  color: #1e293b;
}

.chart {
  height: 260px;
}

@media (max-width: 768px) {
  .stat-cards {
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  .stat-card {
    padding: 12px;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  .charts-grid {
    grid-template-columns: 1fr;
  }
  .chart-card.wide {
    grid-column: auto;
  }
}
</style>
