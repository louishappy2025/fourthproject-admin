<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>预付记录</h2>
      <el-button v-if="activeTab === 'ledger' && canExport" :loading="exporting" @click="onExport">导出 Excel</el-button>
    </div>

    <el-tabs v-model="activeTab" class="prepay-tabs">
      <el-tab-pane v-if="canPrepayView" label="预付记录" name="orders">
        <PrepayOrderPanel />
      </el-tab-pane>
      <el-tab-pane v-if="canLedgerView" label="流水明细" name="ledger">
        <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
          <el-form-item label="账户类型">
            <el-select v-model="query.ownerType" placeholder="全部" clearable style="width: 140px">
              <el-option v-for="e in enumsStore.getOptions('ledger_owner_type')" :key="e.code" :label="e.name" :value="e.code" />
            </el-select>
          </el-form-item>
          <el-form-item label="所有者">
            <LedgerOwnerSelect v-model="query.ownerId" :owner-type="query.ownerType" />
          </el-form-item>
          <el-form-item label="业务参考">
            <el-input v-model="query.bizRef" placeholder="模糊搜索" clearable style="width: 160px" />
          </el-form-item>
          <el-form-item label="时间范围">
            <el-date-picker v-model="dateRange" type="datetimerange" :shortcuts="dateRangeShortcuts" :default-time="defaultDateRangeTime" :format="dateTimeDisplayFormat" range-separator="至" start-placeholder="开始" end-placeholder="结束" :value-format="dateTimeValueFormat" style="width: 420px" />
          </el-form-item>
        </SearchBar>

        <div class="table-card">
          <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
            <el-table-column label="ID" prop="id" width="80" />
            <el-table-column label="账户" min-width="180" show-overflow-tooltip>
              <template #default="{ row }">{{ formatLedgerOwnerLabel(row) }}</template>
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
            <el-table-column label="变动金额" min-width="130" align="right">
              <template #default="{ row }">
                <span :class="displayAmountChangeClass(row)">{{ formatDisplayChange(row) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="变前余额" min-width="130" align="right">
              <template #default="{ row }">{{ formatDisplayBefore(row) }}</template>
            </el-table-column>
            <el-table-column label="变后余额" min-width="130" align="right">
              <template #default="{ row }">{{ formatDisplayAfter(row) }}</template>
            </el-table-column>
            <el-table-column label="业务参考" prop="bizRef" min-width="160" show-overflow-tooltip />
            <el-table-column label="备注" min-width="140" show-overflow-tooltip>
              <template #default="{ row }">{{ formatLedgerBizPayload(row) }}</template>
            </el-table-column>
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
import LedgerOwnerSelect from '@/components/finance/LedgerOwnerSelect.vue'
import { billApi } from '@/api/bill'
import { useEnumsStore } from '@/stores/enums'
import { useAuthStore } from '@/stores/auth'
import type { LedgerPrepay, LedgerQuery } from '@/types'
import { dateTimeValueFormat, dateTimeDisplayFormat, normalizeRangeStart, normalizeRangeEnd, dateRangeShortcuts, defaultDateRangeTime } from '@/utils/date'
import {
  flowTypeTagType,
  flowTypeLabel,
  displayAmountChangeClass,
  formatDisplayChange,
  formatDisplayBefore,
  formatDisplayAfter,
  formatLedgerOwnerLabel,
  formatLedgerBizPayload,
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
  query.startAt = normalizeRangeStart(v?.[0])
  query.endAt = normalizeRangeEnd(v?.[1])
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
.amount-neutral { color: #334155; font-weight: 600; }
.sub-amount { font-size: 12px; margin-top: 2px; color: #334155; }
</style>
