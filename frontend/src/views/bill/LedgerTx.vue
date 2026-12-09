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
      <el-form-item label="所有者">
        <LedgerOwnerSelect v-model="query.ownerId" :owner-type="query.ownerType" />
      </el-form-item>
      <el-form-item label="流向">
        <el-select v-model="query.flowType" placeholder="全部" clearable style="width: 110px">
          <el-option v-for="e in enumsStore.getOptions('ledger_flow_type')" :key="e.code" :label="e.name" :value="e.code" />
        </el-select>
      </el-form-item>
      <el-form-item label="业务类型">
        <el-select v-model="query.bizTypes" multiple collapse-tags collapse-tags-tooltip clearable placeholder="全部" style="width: 220px">
          <el-option v-for="e in enumsStore.getOptions('ledger_biz_type')" :key="e.code" :label="e.name" :value="e.code" />
        </el-select>
      </el-form-item>
      <el-form-item label="平台单号">
        <el-input v-model="query.bizRef" placeholder="模糊搜索" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="商户单号">
        <el-input v-model="query.merchantOrderNo" placeholder="模糊搜索" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="操作人">
        <el-input v-model="query.operatorUsername" placeholder="用户名模糊搜索" clearable style="width: 150px" />
      </el-form-item>
      <el-form-item label="时间范围">
        <el-date-picker v-model="dateRange" type="datetimerange" :shortcuts="dateRangeShortcuts" :default-time="defaultDateRangeTime" :format="dateTimeDisplayFormat" range-separator="至" start-placeholder="开始" end-placeholder="结束" :value-format="dateTimeValueFormat" style="width: 420px" />
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="ID" prop="id" width="72" />
        <el-table-column label="账户" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">{{ formatLedgerOwnerLabel(row) }}</template>
        </el-table-column>
        <el-table-column label="业务类型" min-width="140">
          <template #default="{ row }">{{ row.bizTypeName || row.bizType }}</template>
        </el-table-column>
        <el-table-column label="关联单号" min-width="200">
          <template #default="{ row }">
            <div v-if="row.bizRef || shouldShowLedgerMerchantLine(row)" class="order-nos">
              <span v-if="row.bizRef" class="order-no-platform">{{ row.bizRef }}</span>
              <span v-if="shouldShowLedgerMerchantLine(row)" class="order-no-sub">商户：{{ row.merchantOrderNo || '-' }}</span>
            </div>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="流向" width="72" align="center">
          <template #default="{ row }">
            <el-tag :type="flowTypeTagType(row.flowType)" size="small">
              {{ flowTypeLabel(row.flowType, row.flowTypeName) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="变动金额" min-width="120" align="right">
          <template #default="{ row }">
            <span :class="displayAmountChangeClass(row)">{{ formatDisplayChange(row) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="变前余额" min-width="115" align="right">
          <template #default="{ row }">{{ formatDisplayBefore(row) }}</template>
        </el-table-column>
        <el-table-column label="变后余额" min-width="115" align="right">
          <template #default="{ row }">{{ formatDisplayAfter(row) }}</template>
        </el-table-column>
        <el-table-column label="备注" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ formatLedgerBizPayload(row) }}</template>
        </el-table-column>
        <el-table-column label="操作人" min-width="100" show-overflow-tooltip>
          <template #default="{ row }">{{ row.operatorUsername || '—' }}</template>
        </el-table-column>
        <el-table-column label="操作时间" prop="operatedAt" width="160" />
      </PageTable>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, watch, onMounted, computed } from 'vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import LedgerOwnerSelect from '@/components/finance/LedgerOwnerSelect.vue'
import { billApi } from '@/api/bill'
import { useEnumsStore } from '@/stores/enums'
import { useAuthStore } from '@/stores/auth'
import type { LedgerTransaction, LedgerQuery } from '@/types'
import { dateTimeValueFormat, dateTimeDisplayFormat, normalizeRangeStart, normalizeRangeEnd, dateRangeShortcuts, defaultDateRangeTime } from '@/utils/date'
import {
  flowTypeTagType,
  flowTypeLabel,
  displayAmountChangeClass,
  formatDisplayChange,
  formatDisplayBefore,
  formatDisplayAfter,
  shouldShowLedgerMerchantLine,
  formatLedgerOwnerLabel,
  formatLedgerBizPayload,
} from '@/utils/ledgerDisplay'

const enumsStore = useEnumsStore()
const authStore = useAuthStore()
const canExport = computed(() => authStore.hasPermission('ledger.export'))

const list = ref<LedgerTransaction[]>([])
const total = ref(0)
const loading = ref(false)
const exporting = ref(false)
const dateRange = ref<[string, string] | null>(null)
const query = reactive<LedgerQuery>({ pageNumber: 1, pageSize: 20, bizTypes: [] })

watch(dateRange, (v) => {
  query.startAt = normalizeRangeStart(v?.[0])
  query.endAt = normalizeRangeEnd(v?.[1])
})

/** 列表/导出参数：空多选不传；bizTypes 用逗号分隔（与 api-finance 约定一致） */
function buildParams(): LedgerQuery {
  const { bizTypes, ...rest } = query
  const params: LedgerQuery = { ...rest }
  if (Array.isArray(bizTypes) && bizTypes.length) params.bizTypes = bizTypes.join(',')
  return params
}

async function loadData() {
  loading.value = true
  try {
    const res = await billApi.getLedgerTransactions(buildParams())
    list.value = res.records
    total.value = res.totalRow
  } finally { loading.value = false }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() {
  Object.assign(query, {
    pageNumber: 1,
    pageSize: 20,
    ownerType: undefined,
    ownerId: undefined,
    flowType: undefined,
    bizTypes: [],
    bizRef: '',
    merchantOrderNo: '',
    operatorUsername: '',
    startAt: undefined,
    endAt: undefined,
  })
  dateRange.value = null
  loadData()
}
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

async function onExport() {
  exporting.value = true
  try {
    await billApi.exportLedgerTransactions(buildParams())
  } finally {
    exporting.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.amount-green { color: #10b981; font-weight: 600; }
.amount-red { color: #ef4444; font-weight: 600; }
.amount-neutral { color: #334155; font-weight: 600; }
.sub-amount { font-size: 12px; margin-top: 2px; color: #334155; }
.amount-warn { color: #d97706; font-weight: 600; }
</style>
