<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>账本流水</h2>
      <el-button v-if="canExport" :loading="exporting" @click="onExport">导出 Excel</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="账户类型">
        <el-select v-model="query.ownerType" placeholder="全部" clearable style="width: 140px">
          <el-option v-for="e in enumsStore.getOptions('ledger_owner_type')" :key="e.code" :label="e.name" :value="e.code" />
        </el-select>
      </el-form-item>
      <el-form-item label="所有者ID">
        <el-input v-model.number="query.ownerId" placeholder="精确匹配" clearable style="width: 120px" />
      </el-form-item>
      <el-form-item label="流向">
        <el-select v-model="query.flowType" placeholder="全部" clearable style="width: 110px">
          <el-option v-for="e in enumsStore.getOptions('ledger_flow_type')" :key="e.code" :label="e.name" :value="e.code" />
        </el-select>
      </el-form-item>
      <el-form-item label="业务类型">
        <el-select v-model="query.bizType" placeholder="全部" clearable style="width: 150px">
          <el-option v-for="e in enumsStore.getOptions('ledger_biz_type')" :key="e.code" :label="e.name" :value="e.code" />
        </el-select>
      </el-form-item>
      <el-form-item label="业务参考">
        <el-input v-model="query.bizRef" placeholder="模糊搜索" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="操作人">
        <el-input v-model="query.operatorUsername" placeholder="用户名模糊搜索" clearable style="width: 150px" />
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
        <el-table-column label="账户ID" prop="ownerId" width="90" align="center">
          <template #default="{ row }">{{ row.ownerId ?? '-' }}</template>
        </el-table-column>
        <el-table-column label="业务类型" min-width="100">
          <template #default="{ row }">{{ row.bizTypeName || row.bizType }}</template>
        </el-table-column>
        <el-table-column label="业务参考" prop="bizRef" min-width="160" show-overflow-tooltip>
          <template #default="{ row }"><span class="mono-text">{{ row.bizRef }}</span></template>
        </el-table-column>
        <el-table-column label="流向" min-width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="flowTypeTagType(row.flowType)" size="small">
              {{ flowTypeLabel(row.flowType, row.flowTypeName) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="变动维度" min-width="100" align="center">
          <template #default="{ row }">{{ row.changeScopeName || row.changeScope || '-' }}</template>
        </el-table-column>
        <el-table-column label="变动金额" min-width="130" align="right">
          <template #default="{ row }">
            <div>
              <span :class="displayAmountChangeClass(row)">{{ formatDisplayChange(row) }}</span>
              <div v-if="showPrepaySubRow(row)" :class="['sub-amount', prepaySubChangeClass(row)]">
                {{ formatPrepaySubChange(row) }}
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="变前余额" min-width="130" align="right">
          <template #default="{ row }">
            <div>
              <span>{{ formatDisplayBefore(row) }}</span>
              <div v-if="showPrepaySubRow(row)" class="sub-amount">{{ formatPrepaySubBefore(row) }}</div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="变后余额" min-width="130" align="right">
          <template #default="{ row }">
            <div>
              <span>{{ formatDisplayAfter(row) }}</span>
              <div v-if="showPrepaySubRow(row)" class="sub-amount">{{ formatPrepaySubAfter(row) }}</div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="操作人" prop="operatorUsername" min-width="120" />
        <el-table-column label="操作时间" prop="operatedAt" min-width="160" />
      </PageTable>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, watch, onMounted, computed } from 'vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { billApi } from '@/api/bill'
import { useEnumsStore } from '@/stores/enums'
import { useAuthStore } from '@/stores/auth'
import type { LedgerTransaction, LedgerQuery } from '@/types'
import { toEndOfDay, dateRangeShortcuts } from '@/utils/date'
import {
  flowTypeTagType,
  flowTypeLabel,
  displayAmountChangeClass,
  formatDisplayChange,
  formatDisplayBefore,
  formatDisplayAfter,
  showPrepaySubRow,
  formatPrepaySubChange,
  formatPrepaySubBefore,
  formatPrepaySubAfter,
  prepaySubChangeClass,
} from '@/utils/ledgerDisplay'

const enumsStore = useEnumsStore()
const authStore = useAuthStore()
const canExport = computed(() => authStore.hasPermission('ledger.export'))

const list = ref<LedgerTransaction[]>([])
const total = ref(0)
const loading = ref(false)
const exporting = ref(false)
const dateRange = ref<[string, string] | null>(null)
const query = reactive<LedgerQuery>({ pageNumber: 1, pageSize: 20 })

watch(dateRange, (v) => {
  query.startAt = v?.[0] || undefined
  query.endAt = toEndOfDay(v?.[1])
})

async function loadData() {
  loading.value = true
  try {
    const res = await billApi.getLedgerTransactions(query)
    list.value = res.records
    total.value = res.totalRow
  } finally { loading.value = false }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() {
  Object.assign(query, { pageNumber: 1, pageSize: 20, ownerType: undefined, ownerId: undefined, flowType: undefined, bizType: undefined, bizRef: '', operatorUsername: '', startAt: undefined, endAt: undefined })
  dateRange.value = null
  loadData()
}
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

async function onExport() {
  exporting.value = true
  try {
    await billApi.exportLedgerTransactions(query)
  } finally {
    exporting.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #94a3b8; }
.amount-green { color: #10b981; font-weight: 600; }
.amount-red { color: #ef4444; font-weight: 600; }
.amount-neutral { color: #64748b; font-weight: 600; }
.sub-amount { font-size: 12px; margin-top: 2px; color: #64748b; }
.amount-warn { color: #d97706; font-weight: 600; }
</style>
