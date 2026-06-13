<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>预付记录</h2>
      <el-button v-if="activeTab === 'ledger' && canExport" :loading="exporting" @click="onExport">导出 Excel</el-button>
    </div>

    <el-tabs v-model="activeTab" class="prepay-tabs">
      <el-tab-pane v-if="canPrepayView" label="借款申请" name="orders">
        <PrepayOrderPanel />
      </el-tab-pane>
      <el-tab-pane v-if="canLedgerView" label="流水明细" name="ledger">
        <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
          <el-form-item label="账户类型">
            <el-select v-model="query.ownerType" placeholder="全部" clearable style="width: 140px">
              <el-option v-for="e in enumsStore.getOptions('ledger_owner_type')" :key="e.code" :label="e.name" :value="e.code" />
            </el-select>
          </el-form-item>
          <el-form-item label="所有者ID">
            <el-input v-model.number="query.ownerId" placeholder="精确匹配" clearable style="width: 120px" />
          </el-form-item>
          <el-form-item label="业务参考">
            <el-input v-model="query.bizRef" placeholder="模糊搜索" clearable style="width: 160px" />
          </el-form-item>
          <el-form-item label="时间范围">
            <el-date-picker v-model="dateRange" type="daterange" :shortcuts="dateRangeShortcuts" range-separator="至" start-placeholder="开始" end-placeholder="结束" value-format="YYYY-MM-DDTHH:mm:ss" style="width: 300px" />
          </el-form-item>
        </SearchBar>

        <div class="table-card">
          <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
            <el-table-column label="ID" prop="id" width="80" />
            <el-table-column label="账户类型" min-width="110" align="center">
              <template #default="{ row }">
                <el-tag size="small" type="info">{{ row.ownerTypeName || row.ownerType }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="业务类型" min-width="100" align="center">
              <template #default="{ row }">{{ row.bizTypeName || row.bizType || '-' }}</template>
            </el-table-column>
            <el-table-column label="流向" min-width="90" align="center">
              <template #default="{ row }">
                <el-tag :type="flowTypeTagType(row.flowType)" size="small">
                  {{ flowTypeLabel(row.flowType, row.flowTypeName) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="变动维度" min-width="110" align="center">
              <template #default="{ row }">{{ row.changeScopeName || row.changeScope || '-' }}</template>
            </el-table-column>
            <el-table-column label="CNY 变动" min-width="110" align="right">
              <template #default="{ row }">
                <span v-if="showsCnyChange(row.changeScope, row.amountChange)" :class="cnyChangeClass(row.flowType)">
                  {{ formatCnyChange(row.flowType, row.amountChange ?? row.amount) }}
                </span>
                <span v-else class="text-muted">-</span>
              </template>
            </el-table-column>
            <el-table-column label="USDT 欠款方向" min-width="110" align="center">
              <template #default="{ row }">{{ row.prepayFlowTypeName || row.prepayFlowType || '-' }}</template>
            </el-table-column>
            <el-table-column label="USDT 欠款变动" min-width="120" align="right">
              <template #default="{ row }">
                <span
                  v-if="row.prepayUsdtChange != null"
                  :class="prepayUsdtChangeClass(row.prepayFlowType, row.prepayUsdtChange)"
                >{{ formatPrepayUsdtChange(row.prepayUsdtChange) }}</span>
                <span v-else>-</span>
              </template>
            </el-table-column>
            <el-table-column label="USDT 欠款后" min-width="110" align="right">
              <template #default="{ row }">
                <span v-if="row.prepayUsdtAfter != null">{{ row.prepayUsdtAfter.toFixed(6) }}</span>
                <span v-else>-</span>
              </template>
            </el-table-column>
            <el-table-column label="业务参考" prop="bizRef" min-width="160" show-overflow-tooltip />
            <el-table-column label="操作时间" min-width="160">
              <template #default="{ row }">{{ row.operatedAt || row.createdAt }}</template>
            </el-table-column>
          </PageTable>
        </div>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, watch, onMounted, computed } from 'vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import PrepayOrderPanel from '@/components/finance/PrepayOrderPanel.vue'
import { billApi } from '@/api/bill'
import { useEnumsStore } from '@/stores/enums'
import { useAuthStore } from '@/stores/auth'
import type { LedgerPrepay, LedgerQuery } from '@/types'
import { toEndOfDay, dateRangeShortcuts } from '@/utils/date'
import {
  flowTypeTagType,
  flowTypeLabel,
  cnyChangeClass,
  formatCnyChange,
  showsCnyChange,
  prepayUsdtChangeClass,
  formatPrepayUsdtChange,
} from '@/utils/ledgerDisplay'

const enumsStore = useEnumsStore()
const authStore = useAuthStore()
const canPrepayView = computed(() => authStore.hasPermission('finance.prepay.view'))
const canLedgerView = computed(() => authStore.hasPermission('ledger.view'))
const canExport = computed(() => authStore.hasPermission('ledger.export'))

const activeTab = ref(canPrepayView.value ? 'orders' : 'ledger')

const list = ref<LedgerPrepay[]>([])
const total = ref(0)
const loading = ref(false)
const exporting = ref(false)
const dateRange = ref<[string, string] | null>(null)
const query = reactive<LedgerQuery>({ pageNumber: 1, pageSize: 20 })

watch(dateRange, (v) => {
  query.startAt = v?.[0] || undefined
  query.endAt = toEndOfDay(v?.[1])
})

watch(activeTab, (tab) => {
  if (tab === 'ledger' && canLedgerView.value && list.value.length === 0) loadLedger()
})

async function loadLedger() {
  loading.value = true
  try {
    const res = await billApi.getLedgerPrepay(query)
    list.value = res.records
    total.value = res.totalRow
  } finally { loading.value = false }
}

function onSearch() { query.pageNumber = 1; loadLedger() }
function onReset() {
  Object.assign(query, { pageNumber: 1, pageSize: 20, ownerType: undefined, ownerId: undefined, bizRef: '', startAt: undefined, endAt: undefined })
  dateRange.value = null
  loadLedger()
}
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadLedger() }

async function onExport() {
  exporting.value = true
  try {
    await billApi.exportLedgerPrepay(query)
  } finally {
    exporting.value = false
  }
}

onMounted(() => {
  if (canLedgerView.value && activeTab.value === 'ledger') loadLedger()
})
</script>

<style scoped>
.prepay-tabs :deep(.el-tabs__content) { padding-top: 12px; }
.amount-green { color: #10b981; font-weight: 600; }
.amount-warn { color: #d97706; font-weight: 600; }
.amount-neutral { color: #64748b; font-weight: 600; }
.text-muted { color: #94a3b8; }
</style>
