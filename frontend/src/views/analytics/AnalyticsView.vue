<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>数据分析</h2>
      <div class="header-actions">
        <el-date-picker
          v-model="dateRange"
          type="daterange"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          value-format="YYYY-MM-DDTHH:mm:ss"
          size="small"
          @change="loadAll"
        />
        <el-button type="primary" size="small" :icon="Refresh" @click="loadAll">刷新</el-button>
      </div>
    </div>

    <el-tabs v-model="activeTab" class="analytics-tabs">
      <el-tab-pane label="按产品" name="products">
        <AnalyticsTable :data="products" name-label="产品名称" :loading="loadingMap.products" />
      </el-tab-pane>
      <el-tab-pane label="按商户" name="merchants">
        <AnalyticsTable :data="merchants" name-label="商户名称" :loading="loadingMap.merchants" />
      </el-tab-pane>
      <el-tab-pane label="按供应商" name="suppliers">
        <AnalyticsTable :data="suppliers" name-label="供应商名称" :loading="loadingMap.suppliers" />
      </el-tab-pane>
      <el-tab-pane label="按通道" name="channels">
        <AnalyticsTable :data="channels" name-label="通道名称" :loading="loadingMap.channels" />
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, defineComponent, h } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { analyticsApi } from '@/api/analytics'
import type { AnalyticsItem } from '@/types'

const dateRange = ref<[string, string] | null>(null)
const activeTab = ref('products')

const products = ref<AnalyticsItem[]>([])
const merchants = ref<AnalyticsItem[]>([])
const suppliers = ref<AnalyticsItem[]>([])
const channels = ref<AnalyticsItem[]>([])

const loadingMap = reactive({ products: false, merchants: false, suppliers: false, channels: false })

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
          formatter: (_: unknown, __: unknown, v: number) => v != null ? `¥${v.toFixed(2)}` : '-' }),
        h('el-table-column', { label: '成功金额', prop: 'successAmount', minWidth: '120', align: 'right',
          formatter: (_: unknown, __: unknown, v: number) => v != null ? `¥${v.toFixed(2)}` : '-' }),
        h('el-table-column', { label: '总笔数', prop: 'totalCount', minWidth: '90', align: 'center' }),
        h('el-table-column', { label: '成功笔数', prop: 'successCount', minWidth: '90', align: 'center' }),
        h('el-table-column', { label: '失败笔数', prop: 'failCount', minWidth: '90', align: 'center' }),
        h('el-table-column', { label: '成功率', minWidth: '100', align: 'center',
          formatter: (row: AnalyticsItem) => row.totalCount > 0 ? `${(row.successCount / row.totalCount * 100).toFixed(1)}%` : '-' }),
      ])
    ])
  }
})

const getParams = () => dateRange.value ? { startAt: dateRange.value[0], endAt: dateRange.value[1] } : undefined

async function loadAll() {
  loadingMap.products = true
  loadingMap.merchants = true
  loadingMap.suppliers = true
  loadingMap.channels = true

  const params = getParams()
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

  loadingMap.products = false
  loadingMap.merchants = false
  loadingMap.suppliers = false
  loadingMap.channels = false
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

:deep(.el-tabs__header) {
  margin-bottom: 16px;
}

:deep(.el-tabs__nav-wrap::after) {
  background: rgba(255, 255, 255, 0.06);
}

:deep(.el-tabs__item) {
  color: #6b7280;
  font-size: 14px;
}

:deep(.el-tabs__item.is-active) {
  color: #60a5fa;
}

:deep(.el-tabs__active-bar) {
  background: #3b82f6;
}
</style>
