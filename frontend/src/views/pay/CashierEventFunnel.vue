<template>
  <div class="page-container">
    <div class="page-title-bar">
      <div class="page-title-text">
        <h2>会员行为</h2>
        <span class="page-title-hint">按收银台链接的下发时间统计。同一链接里同一种操作只算一次</span>
      </div>
      <div class="page-title-bar-actions">
        <el-button type="primary" :icon="Refresh" @click="loadData">刷新</el-button>
      </div>
    </div>

    <SearchBar :model="filters as Record<string, unknown>" @search="loadData" @reset="onReset">
      <el-form-item label="下发时间">
        <el-date-picker
          v-model="dateRange"
          type="datetimerange"
          :shortcuts="dateRangeShortcuts"
          :default-time="defaultDateRangeTime"
          :format="dateTimeDisplayFormat"
          range-separator="至"
          start-placeholder="开始"
          end-placeholder="结束"
          :value-format="dateTimeValueFormat"
          style="width: 420px"
        />
      </el-form-item>
      <el-form-item label="商户">
        <el-select v-model="filters.merchantId" placeholder="全部" clearable filterable style="width: 180px">
          <el-option v-for="item in merchants" :key="item.id" :label="item.merchantName" :value="item.id" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="lines.length" label="收银台线路">
        <el-select v-model="filters.lineId" placeholder="全部" clearable filterable style="width: 180px">
          <el-option v-for="item in lines" :key="item.id" :label="item.lineName" :value="item.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="平台订单号">
        <el-input v-model="orderNo" placeholder="查看这一单的行为" clearable style="width: 220px" @keyup.enter="openTimeline" />
      </el-form-item>
      <el-form-item>
        <el-button @click="openTimeline">查看时间线</el-button>
      </el-form-item>
    </SearchBar>

    <p v-if="windowText" class="hint">{{ windowText }}。行为明细保留 30 天，这里的次数不受清理影响。一次最多查 31 天。</p>

    <div class="table-card">
      <el-table v-loading="loading" :data="tableRows" stripe border style="width: 100%">
        <el-table-column label="最终状态" min-width="140" fixed>
          <template #default="{ row }">{{ row.finalStatusLabel || '—' }}</template>
        </el-table-column>
        <el-table-column label="下发" width="90" align="right">
          <template #default="{ row }">{{ row.sessionCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="打开页面" width="110" align="right">
          <template #default="{ row }">
            <div>{{ row.openedCount ?? 0 }}</div>
            <div class="sub">{{ rate(row.openedCount, row.sessionCount) }}</div>
          </template>
        </el-table-column>
        <el-table-column
          v-for="item in eventColumns"
          :key="item.type"
          :label="item.label"
          min-width="120"
          align="right"
        >
          <template #default="{ row }">
            <div>{{ eventCount(row, item.type) }}</div>
            <div class="sub">{{ rate(eventCount(row, item.type), row.sessionCount) }}</div>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <el-dialog v-model="timelineVisible" title="会员行为" width="760px" append-to-body>
      <CashierEventTimeline v-if="timelineNo" :platform-order-no="timelineNo" :show-title="false" />
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import CashierEventTimeline from '@/views/pay/components/CashierEventTimeline.vue'
import { payApi } from '@/api/pay'
import { payMerchantApi } from '@/api/merchant'
import { cashierLineApi } from '@/api/cashierLine'
import { useAuthStore } from '@/stores/auth'
import type { CashierEventFunnel, CashierEventFunnelRow, CashierLine, MerchantOption } from '@/types'
import { dateRangeShortcuts, dateTimeDisplayFormat, dateTimeValueFormat, defaultDateRangeTime, todayDateRange } from '@/utils/date'
import { formatCashierStatsTime } from '@/utils/order'

const authStore = useAuthStore()
const loading = ref(false)
const funnel = ref<CashierEventFunnel | null>(null)
const merchants = ref<MerchantOption[]>([])
const lines = ref<CashierLine[]>([])
const dateRange = ref<[string, string] | null>(todayDateRange())
const filters = reactive<{ merchantId?: number; lineId?: number }>({})
const orderNo = ref('')
const timelineVisible = ref(false)
const timelineNo = ref('')

const eventColumns = computed(() => {
  const labels = funnel.value?.eventLabels ?? {}
  return Object.entries(labels).map(([type, label]) => ({ type, label }))
})

const tableRows = computed(() => {
  const rows = funnel.value?.rows ?? []
  const total = funnel.value?.total
  return total ? [...rows, total] : rows
})

const windowText = computed(() => {
  const start = formatCashierStatsTime(funnel.value?.startAt)
  const end = formatCashierStatsTime(funnel.value?.endAt)
  if (!start && !end) return ''
  return `统计 ${start || '—'} 至 ${end || '—'}`
})

function eventCount(row: CashierEventFunnelRow, type: string) {
  const value = row.events?.[type]
  return value == null ? 0 : Number(value)
}

function rate(count: number, total: number) {
  if (!total) return '—'
  return `${Math.round((Number(count) / Number(total)) * 100)}%`
}

function buildParams() {
  const [startAt, endAt] = dateRange.value ?? []
  return {
    ...(startAt ? { startAt } : {}),
    ...(endAt ? { endAt } : {}),
    ...(filters.merchantId ? { merchantId: filters.merchantId } : {}),
    ...(filters.lineId ? { lineId: filters.lineId } : {}),
  }
}

async function loadData() {
  loading.value = true
  try {
    funnel.value = await payApi.getCashierEventFunnel(buildParams())
  } finally {
    loading.value = false
  }
}

function onReset() {
  dateRange.value = todayDateRange()
  filters.merchantId = undefined
  filters.lineId = undefined
  orderNo.value = ''
  void loadData()
}

function openTimeline() {
  const no = orderNo.value.trim()
  if (!no) return
  timelineNo.value = no
  timelineVisible.value = true
}

onMounted(async () => {
  const tasks: Promise<unknown>[] = [
    payMerchantApi.getOptions({ includeDisabled: true }).then(list => {
      merchants.value = list ?? []
    }).catch(() => {}),
  ]
  if (authStore.hasPermission('pay.cashier_line.view')) {
    tasks.push(cashierLineApi.options().then(list => {
      lines.value = list ?? []
    }).catch(() => {}))
  }
  await Promise.all(tasks)
  await loadData()
})
</script>

<script lang="ts">
export default { name: 'PayCashierEvents' }
</script>

<style scoped>
.hint { margin: 0 0 12px; color: #334155; font-size: 13px; line-height: 1.5; }
.sub { color: #64748b; font-size: 12px; line-height: 1.2; }
</style>
