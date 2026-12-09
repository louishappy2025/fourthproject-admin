<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>资金流水</h2>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="流向">
        <el-select v-model="query.flowType" clearable placeholder="全部" style="width: 110px">
          <el-option label="入账" value="credit" />
          <el-option label="出账" value="debit" />
        </el-select>
      </el-form-item>
      <el-form-item label="业务类型">
        <el-select v-model="query.bizType" clearable placeholder="全部" style="width: 160px">
          <el-option label="码商收款扣款" value="code_merchant_collect" />
          <el-option label="码商佣金" value="code_merchant_commission" />
          <el-option label="码商加减款" value="code_merchant_adjust" />
        </el-select>
      </el-form-item>
      <el-form-item label="关联单号">
        <el-input v-model="query.bizRef" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="时间">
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
          style="width: 360px"
        />
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="时间" prop="operatedAt" min-width="160" />
        <el-table-column label="流向" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="flowTypeTagType(row.flowType)" size="small">{{ flowTypeLabel(row.flowType, row.flowTypeName) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="业务类型" min-width="140">
          <template #default="{ row }">{{ row.bizTypeName || row.bizType }}</template>
        </el-table-column>
        <el-table-column label="关联单号" prop="bizRef" min-width="180">
          <template #default="{ row }">{{ row.bizRef || '-' }}</template>
        </el-table-column>
        <el-table-column label="变动" min-width="110" align="right">
          <template #default="{ row }">
            <span :class="displayAmountChangeClass(row)">{{ formatDisplayChange(row) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="变前" min-width="110" align="right">
          <template #default="{ row }">{{ formatDisplayBefore(row) }}</template>
        </el-table-column>
        <el-table-column label="变后" min-width="110" align="right">
          <template #default="{ row }">{{ formatDisplayAfter(row) }}</template>
        </el-table-column>
        <el-table-column label="备注" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">{{ row.remark || '-' }}</template>
        </el-table-column>
      </PageTable>
    </div>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'CodeMerchantLedger' })
import { onMounted, reactive, ref, watch } from 'vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { codeMerchantPortalApi } from '@/api/codeMerchantPortal'
import type { CodeMerchantLedgerEntry, CodeMerchantLedgerQuery } from '@/types'
import { dateRangeShortcuts, dateTimeDisplayFormat, dateTimeValueFormat, defaultDateRangeTime, normalizeRangeEnd, normalizeRangeStart } from '@/utils/date'
import { displayAmountChangeClass, flowTypeLabel, flowTypeTagType, formatDisplayAfter, formatDisplayBefore, formatDisplayChange } from '@/utils/ledgerDisplay'

const loading = ref(false)
const list = ref<CodeMerchantLedgerEntry[]>([])
const total = ref(0)
const dateRange = ref<[string, string] | null>(null)
const query = reactive<CodeMerchantLedgerQuery>({
  pageNumber: 1,
  pageSize: 20,
  flowType: '',
  bizType: '',
  bizRef: '',
})

watch(dateRange, (v) => {
  query.startAt = normalizeRangeStart(v?.[0])
  query.endAt = normalizeRangeEnd(v?.[1])
})

async function load() {
  loading.value = true
  try {
    const params = { ...query }
    if (!params.flowType) delete params.flowType
    if (!params.bizType) delete params.bizType
    if (!params.bizRef) delete params.bizRef
    const res = await codeMerchantPortalApi.listLedger(params)
    list.value = res.records
    total.value = res.totalRow
  } finally {
    loading.value = false
  }
}

function onSearch() {
  query.pageNumber = 1
  load()
}
function onReset() {
  query.flowType = ''
  query.bizType = ''
  query.bizRef = ''
  dateRange.value = null
  query.startAt = undefined
  query.endAt = undefined
  onSearch()
}
function onPageChange(page: number, size: number) {
  query.pageNumber = page
  query.pageSize = size
  load()
}

onMounted(load)
</script>
