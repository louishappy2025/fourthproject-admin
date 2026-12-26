<template>
  <div class="accuracy-panel">
    <div class="tab-toolbar">
      <p class="page-desc">按 AI 分析时间统计。一致率、漏判率、误报率只计入 AI 给出明确结论且已人工审核的订单。漏判是 AI 认为可通过、人工否定，开启自动审单时最需要关注。默认按最终结论统计；切到初审或复审，可看出复审纠正了多少初审误报。</p>
      <div class="tab-actions">
        <el-date-picker
          v-model="dateRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          :clearable="false"
          style="width: 280px"
        />
        <el-radio-group v-model="stage" @change="reload">
          <el-radio-button value="">最终结论</el-radio-button>
          <el-radio-button value="primary">初审</el-radio-button>
          <el-radio-button value="review">复审</el-radio-button>
        </el-radio-group>
        <el-button type="primary" :loading="statsLoading" @click="reload">查询</el-button>
      </div>
    </div>

    <div v-loading="statsLoading" class="stat-cards">
      <div class="stat-card">
        <span>一致率</span>
        <strong>{{ cashierAiRateText(stats?.total.agreeRate) }}</strong>
        <em>{{ stats?.total.agree ?? 0 }} 笔</em>
      </div>
      <div class="stat-card is-danger">
        <span>漏判率</span>
        <strong>{{ cashierAiRateText(stats?.total.missedRate) }}</strong>
        <em>{{ stats?.total.missed ?? 0 }} 笔</em>
      </div>
      <div class="stat-card is-warning">
        <span>误报率</span>
        <strong>{{ cashierAiRateText(stats?.total.falseAlarmRate) }}</strong>
        <em>{{ stats?.total.falseAlarm ?? 0 }} 笔</em>
      </div>
      <div class="stat-card">
        <span>需复核占比</span>
        <strong>{{ cashierAiRateText(stats?.total.neutralRate) }}</strong>
        <em>{{ stats?.total.neutral ?? 0 }} 笔</em>
      </div>
    </div>

    <p class="stat-summary">
      完成分析 {{ stats?.total.analyzed ?? 0 }} 笔，自动通过 {{ stats?.total.autoApproved ?? 0 }} 笔，已人工审核 {{ stats?.total.reviewed ?? 0 }} 笔。
    </p>

    <div class="table-card chart-card">
      <div class="block-title">按天趋势</div>
      <VChart v-if="(stats?.daily || []).length" class="trend-chart" :option="dailyChart" autoresize />
      <p v-else class="text-muted">这段时间还没有完成的 AI 分析</p>
    </div>

    <div v-if="(stats?.byModel || []).length > 1" class="table-card">
      <div class="block-title">按模型对比</div>
      <el-table :data="stats?.byModel || []" stripe style="width: 100%">
        <el-table-column label="模型" min-width="140">
          <template #default="{ row }">{{ row.key || '-' }}</template>
        </el-table-column>
        <el-table-column label="分析" prop="analyzed" width="80" align="right" />
        <el-table-column label="已审" prop="reviewed" width="80" align="right" />
        <el-table-column label="一致率" width="90" align="right">
          <template #default="{ row }">{{ cashierAiRateText(row.agreeRate) }}</template>
        </el-table-column>
        <el-table-column label="漏判率" width="90" align="right">
          <template #default="{ row }">{{ cashierAiRateText(row.missedRate) }}</template>
        </el-table-column>
        <el-table-column label="误报率" width="90" align="right">
          <template #default="{ row }">{{ cashierAiRateText(row.falseAlarmRate) }}</template>
        </el-table-column>
        <el-table-column label="需复核" width="90" align="right">
          <template #default="{ row }">{{ cashierAiRateText(row.neutralRate) }}</template>
        </el-table-column>
      </el-table>
    </div>

    <div class="table-card">
      <div class="block-title">误报里最常判错的核对项</div>
      <el-table :data="stats?.falseAlarmChecks || []" stripe style="width: 100%">
        <el-table-column label="核对项" min-width="160">
          <template #default="{ row }">{{ row.label || row.code }}</template>
        </el-table-column>
        <el-table-column label="次数" prop="count" width="100" align="right" />
      </el-table>
    </div>

    <div class="table-card">
      <div class="block-title-row">
        <div class="block-title">误判订单</div>
        <div class="tab-actions">
          <el-select v-model="verdict" placeholder="全部" clearable style="width: 120px" @change="onDisagreeFilter">
            <el-option label="漏判" value="missed" />
            <el-option label="误报" value="false_alarm" />
          </el-select>
          <el-select v-model="model" placeholder="全部模型" clearable filterable style="width: 160px" @change="onDisagreeFilter">
            <el-option v-for="item in modelOptions" :key="item" :label="item" :value="item" />
          </el-select>
        </div>
      </div>
      <PageTable
        :data="disagreements"
        :total="disagreeTotal"
        :loading="disagreeLoading"
        :page="pageNumber"
        :size="pageSize"
        @page-change="onDisagreePage"
      >
        <el-table-column label="订单号" min-width="200">
          <template #default="{ row }">
            <el-button text type="primary" @click="openOrder(row.payOrderNo)">{{ row.payOrderNo }}</el-button>
          </template>
        </el-table-column>
        <el-table-column label="金额" width="110" align="right">
          <template #default="{ row }">{{ formatCnyYuan(row.amount) }}</template>
        </el-table-column>
        <el-table-column label="类型" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.verdict === 'missed' ? 'danger' : 'warning'" size="small">{{ cashierAiVerdictLabel(row.verdict) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="口径" width="70" align="center">
          <template #default="{ row }">{{ cashierAiStageLabel(row.stage) }}</template>
        </el-table-column>
        <el-table-column label="AI 建议" width="110">
          <template #default="{ row }">{{ cashierAiSuggestionLabel(row.suggestion) }}</template>
        </el-table-column>
        <el-table-column label="可信度" width="80" align="right">
          <template #default="{ row }">{{ row.confidence ?? '-' }}</template>
        </el-table-column>
        <el-table-column label="人工结论" width="90">
          <template #default="{ row }">{{ cashierAiHumanResultLabel(row.humanResult) }}</template>
        </el-table-column>
        <el-table-column label="审核人" min-width="110">
          <template #default="{ row }">{{ row.humanByName || '-' }}</template>
        </el-table-column>
        <el-table-column label="模型" min-width="110" show-overflow-tooltip>
          <template #default="{ row }">{{ row.model || '-' }}</template>
        </el-table-column>
        <el-table-column label="分析时间" min-width="160">
          <template #default="{ row }">{{ row.createdAt }}</template>
        </el-table-column>
        <el-table-column label="操作" width="140" fixed="right" align="center">
          <template #default="{ row }">
            <el-button text type="primary" size="small" @click="openAnalysis(row)">分析</el-button>
            <el-button text type="primary" size="small" @click="openProofs(row)">凭证</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="analysisVisible" title="当时的 AI 分析" width="640px">
      <CashierAiAnalysisText
        :text="analysisText || '无分析内容'"
        @compare="openSimilarCompare"
      />
    </el-dialog>
    <ProofImageViewer ref="proofViewerRef" />
    <PayOrderDetail ref="detailDialogRef" />
    <CashierSimilarProofDialog ref="similarProofRef" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { LineChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import VChart from 'vue-echarts'
import PageTable from '@/components/common/PageTable.vue'
import ProofImageViewer from '@/components/order/ProofImageViewer.vue'
import CashierAiAnalysisText from '@/components/order/CashierAiAnalysisText.vue'
import CashierSimilarProofDialog from '@/components/order/CashierSimilarProofDialog.vue'
import PayOrderDetail from '@/views/pay/PayOrderDetail.vue'
import { cashierAiApi } from '@/api/cashierAi'
import { payApi } from '@/api/pay'
import { revokeProofUrls } from '@/utils/proofDisplay'
import { addCalendarDays, businessToday } from '@/utils/settlement'
import { formatCnyYuan } from '@/utils/amountFormat'
import {
  cashierAiHumanResultLabel,
  cashierAiRateText,
  cashierAiStageLabel,
  cashierAiSuggestionLabel,
  cashierAiVerdictLabel,
} from '@/utils/cashierAi'
import type { CashierAiReviewDisagreement, CashierAiReviewStats } from '@/types'

use([CanvasRenderer, LineChart, GridComponent, LegendComponent, TooltipComponent])

function ymd(date: { year: number; month: number; day: number }) {
  return `${date.year}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`
}

function defaultRange(): [string, string] {
  const end = businessToday()
  return [ymd(addCalendarDays(end, -6)), ymd(end)]
}

function daysBetween(from: string, to: string) {
  const start = Date.parse(`${from}T00:00:00`)
  const end = Date.parse(`${to}T00:00:00`)
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0
  return Math.round((end - start) / 86400000) + 1
}

const dateRange = ref<[string, string]>(defaultRange())
const stats = ref<CashierAiReviewStats | null>(null)
const statsLoading = ref(false)
const disagreements = ref<CashierAiReviewDisagreement[]>([])
const disagreeTotal = ref(0)
const disagreeLoading = ref(false)
const pageNumber = ref(1)
const pageSize = ref(20)
const verdict = ref('')
const model = ref('')
const stage = ref('')
const analysisVisible = ref(false)
const analysisText = ref('')
const analysisOrderNo = ref('')
const proofViewerRef = ref<InstanceType<typeof ProofImageViewer> | null>(null)
const detailDialogRef = ref<InstanceType<typeof PayOrderDetail> | null>(null)
const similarProofRef = ref<InstanceType<typeof CashierSimilarProofDialog> | null>(null)
const proofUrls = ref<string[]>([])

const modelOptions = computed(() =>
  (stats.value?.byModel || []).map(item => item.key).filter((item): item is string => !!item),
)

const dailyChart = computed(() => {
  const rows = stats.value?.daily || []
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['一致率', '漏判率', '误报率', '需复核占比'] },
    grid: { left: 8, right: 12, top: 36, bottom: 4, containLabel: true },
    xAxis: {
      type: 'category',
      data: rows.map(row => row.key || ''),
      axisTick: { show: false },
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisLabel: { color: '#334155', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: 100,
      axisLabel: { color: '#334155', fontSize: 11, formatter: '{value}%' },
      splitLine: { lineStyle: { color: '#f1f5f9' } },
    },
    series: [
      { name: '一致率', type: 'line', data: rows.map(row => row.agreeRate ?? null), smooth: true },
      { name: '漏判率', type: 'line', data: rows.map(row => row.missedRate ?? null), smooth: true },
      { name: '误报率', type: 'line', data: rows.map(row => row.falseAlarmRate ?? null), smooth: true },
      { name: '需复核占比', type: 'line', data: rows.map(row => row.neutralRate ?? null), smooth: true },
    ],
  }
})

function currentRange(): { from: string; to: string } | null {
  const [from, to] = dateRange.value || []
  if (!from || !to) {
    ElMessage.warning('请选择统计日期')
    return null
  }
  if (from > to) {
    ElMessage.warning('开始日期不能晚于结束日期')
    return null
  }
  if (daysBetween(from, to) > 92) {
    ElMessage.warning('统计时间范围最多 92 天')
    return null
  }
  return { from, to }
}

async function loadStats() {
  const range = currentRange()
  if (!range) return
  statsLoading.value = true
  try {
    stats.value = await cashierAiApi.getStats({
      ...range,
      stage: stage.value || undefined,
    })
  } finally {
    statsLoading.value = false
  }
}

async function loadDisagreements() {
  const range = currentRange()
  if (!range) return
  disagreeLoading.value = true
  try {
    const resp = await cashierAiApi.getDisagreements({
      ...range,
      verdict: verdict.value || undefined,
      model: model.value || undefined,
      stage: stage.value || undefined,
      pageNumber: pageNumber.value,
      pageSize: pageSize.value,
    })
    disagreements.value = resp.records || []
    disagreeTotal.value = resp.totalRow || 0
  } finally {
    disagreeLoading.value = false
  }
}

async function reload() {
  pageNumber.value = 1
  await Promise.all([loadStats(), loadDisagreements()])
}

function onDisagreeFilter() {
  pageNumber.value = 1
  void loadDisagreements()
}

function onDisagreePage(page: number, size: number) {
  pageNumber.value = page
  pageSize.value = size
  void loadDisagreements()
}

function openOrder(payOrderNo: string) {
  detailDialogRef.value?.open(payOrderNo, { cashier: true })
}

function openAnalysis(row: CashierAiReviewDisagreement) {
  analysisText.value = row.analysis || ''
  analysisOrderNo.value = row.payOrderNo
  analysisVisible.value = true
}

function openSimilarCompare(orderNo: string) {
  if (!analysisOrderNo.value) return
  similarProofRef.value?.open(analysisOrderNo.value, orderNo)
}

function revokeProofs() {
  proofViewerRef.value?.close()
  revokeProofUrls(proofUrls.value)
  proofUrls.value = []
}

function isImageBlob(blob: unknown): blob is Blob {
  return blob instanceof Blob && blob.size > 0 && blob.type !== 'application/json'
}

async function openProofs(row: CashierAiReviewDisagreement) {
  const files = row.proofFiles || []
  if (!files.length) {
    ElMessage.warning('这次分析没有可查看的凭证')
    return
  }
  revokeProofs()
  const loaded = await Promise.all(files.map(async (file) => {
    try {
      const blob = await payApi.getProofImage(row.payOrderNo, file)
      if (isImageBlob(blob)) return URL.createObjectURL(blob)
    } catch { /* 单张失败时继续展示其余凭证 */ }
    return ''
  }))
  proofUrls.value = loaded.filter(Boolean)
  if (!proofUrls.value.length) {
    ElMessage.warning('凭证加载失败')
    return
  }
  proofViewerRef.value?.open(proofUrls.value)
}

onMounted(() => {
  void reload()
})

onBeforeUnmount(revokeProofs)
</script>

<style scoped>
.tab-toolbar,
.block-title-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 12px;
}
.page-desc {
  margin: 0;
  flex: 1;
  font-size: 13px;
  color: #475569;
  line-height: 1.6;
}
.tab-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
  flex-wrap: wrap;
}
.stat-cards {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}
.stat-card {
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.stat-card span,
.stat-card em {
  font-size: 13px;
  color: #64748b;
  font-style: normal;
}
.stat-card strong {
  font-size: 24px;
  color: #0f172a;
}
.stat-card.is-danger strong {
  color: #dc2626;
}
.stat-card.is-warning strong {
  color: #d97706;
}
.stat-summary {
  margin: 0 0 12px;
  font-size: 13px;
  color: #475569;
}
.table-card {
  margin-bottom: 12px;
}
.block-title {
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 600;
  color: #1e293b;
}
.block-title-row .block-title {
  margin-bottom: 0;
}
.trend-chart {
  height: 280px;
}
.analysis-text {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.6;
}
.text-muted {
  color: #94a3b8;
}
@media (max-width: 768px) {
  .stat-cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .tab-toolbar,
  .block-title-row {
    flex-direction: column;
  }
}
</style>
