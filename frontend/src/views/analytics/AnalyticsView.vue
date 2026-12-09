<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>实时统计</h2>
      <div class="header-actions">
        <el-date-picker
          v-model="dateRange"
          type="datetimerange"
          :shortcuts="dateRangeShortcuts"
          :default-time="defaultDateRangeTime"
          :format="dateTimeDisplayFormat"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          :value-format="dateTimeValueFormat"
          size="small"
          @change="loadAll"
        />
        <el-button type="primary" size="small" :icon="Refresh" @click="loadAll">刷新</el-button>
      </div>
    </div>

    <el-tabs v-model="orderType" class="analytics-tabs order-type-tabs">
      <el-tab-pane label="代收（支付）" name="pay" />
      <el-tab-pane label="代付（提现）" name="withdraw" />
    </el-tabs>

    <el-tabs v-model="activeTab" class="analytics-tabs">
      <el-tab-pane label="按产品" name="products">
        <AnalyticsTable :data="currentData.products" name-label="产品名称" :loading="loadingMap[orderType].products" />
      </el-tab-pane>
      <el-tab-pane label="按商户" name="merchants">
        <AnalyticsTable :data="currentData.merchants" name-label="商户名称" :loading="loadingMap[orderType].merchants" />
      </el-tab-pane>
      <el-tab-pane label="按供应商" name="suppliers">
        <AnalyticsTable :data="currentData.suppliers" name-label="供应商名称" :loading="loadingMap[orderType].suppliers" />
      </el-tab-pane>
      <el-tab-pane label="按通道" name="channels">
        <AnalyticsTable :data="currentData.channels" name-label="通道名称" :loading="loadingMap[orderType].channels" />
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, defineComponent, h } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { analyticsApi } from '@/api/analytics'
import type { AnalyticsItem } from '@/types'
import { dateTimeValueFormat, dateTimeDisplayFormat, normalizeRangeStart, normalizeRangeEnd, dateRangeShortcuts, defaultDateRangeTime } from '@/utils/date'
import { formatCnyYuan } from '@/utils/amountFormat'

const dateRange = ref<[string, string] | null>(null)
const orderType = ref<'pay' | 'withdraw'>('pay')
const activeTab = ref('products')

type DataGroup = { products: AnalyticsItem[]; merchants: AnalyticsItem[]; suppliers: AnalyticsItem[]; channels: AnalyticsItem[] }
type LoadingGroup = { products: boolean; merchants: boolean; suppliers: boolean; channels: boolean }

const payData = reactive<DataGroup>({ products: [], merchants: [], suppliers: [], channels: [] })
const withdrawData = reactive<DataGroup>({ products: [], merchants: [], suppliers: [], channels: [] })
const loadingMap = reactive<{ pay: LoadingGroup; withdraw: LoadingGroup }>({
  pay: { products: false, merchants: false, suppliers: false, channels: false },
  withdraw: { products: false, merchants: false, suppliers: false, channels: false },
})

const currentData = computed(() => orderType.value === 'pay' ? payData : withdrawData)

const fmtAmt = (v: number | undefined) => formatCnyYuan(v)

const AnalyticsTable = defineComponent({
  props: { data: Array, nameLabel: String, loading: Boolean },
  setup(props) {
    return () => h('div', { class: 'analytics-table-wrap' }, [
      h('el-table', {
        data: props.data,
        stripe: true,
        style: 'width: 100%',
        'v-loading': props.loading,
      }, [
        h('el-table-column', { label: props.nameLabel, prop: 'name', minWidth: '160', showOverflowTooltip: true }),
        h('el-table-column', { label: '总金额', prop: 'totalAmount', minWidth: '120', align: 'right',
          formatter: (_: unknown, __: unknown, v: number) => fmtAmt(v) }),
        h('el-table-column', { label: '成功金额', prop: 'successAmount', minWidth: '120', align: 'right',
          formatter: (_: unknown, __: unknown, v: number) => fmtAmt(v) }),
        h('el-table-column', { label: '总笔数', prop: 'totalCount', minWidth: '80', align: 'center' }),
        h('el-table-column', { label: '成功笔数', prop: 'successCount', minWidth: '80', align: 'center' }),
        h('el-table-column', { label: '成功率', minWidth: '90', align: 'center',
          formatter: (row: AnalyticsItem) =>
            row.successRate != null
              ? `${(row.successRate as number).toFixed(1)}%`
              : row.totalCount > 0 ? `${(row.successCount / row.totalCount * 100).toFixed(1)}%` : '-' }),
        h('el-table-column', { label: '商户手续费', prop: 'fee', minWidth: '120', align: 'right',
          formatter: (_: unknown, __: unknown, v: number) => fmtAmt(v) }),
        h('el-table-column', { label: '通道成本', prop: 'channelCost', minWidth: '120', align: 'right',
          formatter: (_: unknown, __: unknown, v: number) => fmtAmt(v) }),
        h('el-table-column', { label: '代理佣金', prop: 'agentIncome', minWidth: '110', align: 'right',
          formatter: (_: unknown, __: unknown, v: number) => fmtAmt(v) }),
        h('el-table-column', { label: '平台净收益', prop: 'platformIncome', minWidth: '120', align: 'right',
          formatter: (_: unknown, __: unknown, v: number) => fmtAmt(v) }),
        h('el-table-column', { label: '商户实收', prop: 'merchantIncome', minWidth: '120', align: 'right',
          formatter: (_: unknown, __: unknown, v: number) => fmtAmt(v) }),
      ])
    ])
  }
})

const getParams = () => dateRange.value ? { startAt: normalizeRangeStart(dateRange.value[0]), endAt: normalizeRangeEnd(dateRange.value[1]) } : undefined

async function loadPay() {
  const g = loadingMap.pay
  g.products = g.merchants = g.suppliers = g.channels = true
  const params = getParams()
  const [p, m, s, c] = await Promise.allSettled([
    analyticsApi.byProducts(params),
    analyticsApi.byMerchants(params),
    analyticsApi.bySuppliers(params),
    analyticsApi.byChannels(params),
  ])
  if (p.status === 'fulfilled') payData.products = p.value || []
  if (m.status === 'fulfilled') payData.merchants = m.value || []
  if (s.status === 'fulfilled') payData.suppliers = s.value || []
  if (c.status === 'fulfilled') payData.channels = c.value || []
  g.products = g.merchants = g.suppliers = g.channels = false
}

async function loadWithdraw() {
  const g = loadingMap.withdraw
  g.products = g.merchants = g.suppliers = g.channels = true
  const params = getParams()
  const [p, m, s, c] = await Promise.allSettled([
    analyticsApi.withdrawByProducts(params),
    analyticsApi.withdrawByMerchants(params),
    analyticsApi.withdrawBySuppliers(params),
    analyticsApi.withdrawByChannels(params),
  ])
  if (p.status === 'fulfilled') withdrawData.products = p.value || []
  if (m.status === 'fulfilled') withdrawData.merchants = m.value || []
  if (s.status === 'fulfilled') withdrawData.suppliers = s.value || []
  if (c.status === 'fulfilled') withdrawData.channels = c.value || []
  g.products = g.merchants = g.suppliers = g.channels = false
}

function loadAll() {
  loadPay()
  loadWithdraw()
}

onMounted(loadAll)
</script>

<style scoped>
.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.analytics-tabs {
  margin-top: 4px;
}

.order-type-tabs {
  margin-bottom: 0;
}

:deep(.el-tabs__header) {
  margin-bottom: 16px;
}

:deep(.el-tabs__nav-wrap::after) {
  background: #e2e8f0;
}

:deep(.el-tabs__item) {
  color: #334155;
  font-size: 14px;
}

:deep(.el-tabs__item.is-active) {
  color: #3b82f6;
}

:deep(.el-tabs__active-bar) {
  background: #3b82f6;
}
</style>
