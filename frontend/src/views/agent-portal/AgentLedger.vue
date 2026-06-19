<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>佣金流水</h2>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="流向">
        <el-select v-model="query.flowType" placeholder="全部" clearable style="width: 110px">
          <el-option label="入账" value="credit" />
          <el-option label="出账" value="debit" />
        </el-select>
      </el-form-item>
      <el-form-item label="业务类型">
        <el-select v-model="query.bizType" placeholder="全部" clearable style="width: 160px">
          <el-option label="代理佣金" value="agent_commission" />
        </el-select>
      </el-form-item>
      <el-form-item label="业务单号">
        <el-input v-model="query.bizRef" placeholder="请输入" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="时间">
        <el-date-picker
          v-model="dateRange"
          type="datetimerange"
          :shortcuts="dateRangeShortcuts"
          :default-time="defaultDateRangeTime"
          range-separator="至"
          start-placeholder="开始时间"
          end-placeholder="结束时间"
          style="width: 360px"
          :value-format="dateTimeValueFormat"
        />
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable
        :data="list"
        :total="total"
        :loading="loading"
        :page="query.pageNumber"
        :size="query.pageSize"
        @page-change="onPageChange"
      >
        <el-table-column label="ID" prop="id" width="80" />
        <el-table-column label="流向" prop="flowType" min-width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="isCredit(row.flowType) ? 'success' : 'danger'" size="small">
              {{ isCredit(row.flowType) ? '入账' : '出账' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="变动金额" min-width="120" align="right">
          <template #default="{ row }">
            <span :class="isCredit(row.flowType) ? 'amount-green' : 'amount-red'">
              {{ isCredit(row.flowType) ? '+' : '-' }}{{ Math.abs(toNum(row.amountChange)).toFixed(2) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="变动前余额" min-width="120" align="right">
          <template #default="{ row }">{{ toNum(row.amountBefore).toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="变动后余额" min-width="120" align="right">
          <template #default="{ row }">{{ toNum(row.amountAfter).toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="业务类型" prop="bizType" min-width="120">
          <template #default="{ row }">{{ bizTypeLabel(row.bizType) }}</template>
        </el-table-column>
        <el-table-column label="业务单号" prop="bizRef" min-width="160" show-overflow-tooltip />
        <el-table-column label="操作时间" prop="operatedAt" min-width="160" />
      </PageTable>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { agentPortalApi } from '@/api/agentPortal'
import { dateTimeValueFormat, dateRangeShortcuts, defaultDateRangeTime, normalizeRangeStart, normalizeRangeEnd } from '@/utils/date'
import type { AgentPortalLedgerEntry, AgentPortalLedgerQuery } from '@/types'

const loading = ref(false)
const list = ref<AgentPortalLedgerEntry[]>([])
const total = ref(0)
const dateRange = ref<[string, string] | null>(null)

const query = reactive<AgentPortalLedgerQuery>({
  pageNumber: 1,
  pageSize: 20,
  flowType: '',
  bizType: '',
  bizRef: '',
})

const bizTypeMap: Record<string, string> = {
  agent_commission: '代理佣金',
}

function bizTypeLabel(t: string) { return bizTypeMap[t] ?? t }
function isCredit(flowType: string) { return flowType === 'credit' || flowType === 'in' }
function toNum(v: number | string | undefined) {
  if (v == null) return 0
  return typeof v === 'number' ? v : parseFloat(v)
}

function buildListParams(): AgentPortalLedgerQuery {
  const params: AgentPortalLedgerQuery = {
    ...query,
    startAt: normalizeRangeStart(dateRange.value?.[0]),
    endAt: normalizeRangeEnd(dateRange.value?.[1]),
  }
  if (!params.flowType) delete params.flowType
  if (!params.bizType) delete params.bizType
  if (!params.bizRef) delete params.bizRef
  return params
}

async function loadData() {
  loading.value = true
  try {
    const res = await agentPortalApi.getLedger(buildListParams())
    list.value = res.records ?? []
    total.value = res.totalRow ?? 0
  } catch {
    ElMessage.error('加载失败')
  } finally {
    loading.value = false
  }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() {
  query.flowType = ''
  query.bizType = ''
  query.bizRef = ''
  dateRange.value = null
  query.pageNumber = 1
  loadData()
}
function onPageChange(page: number, size: number) {
  query.pageNumber = page
  query.pageSize = size
  loadData()
}

onMounted(loadData)
</script>

<style scoped>
.amount-green { color: #059669; font-weight: 600; }
.amount-red { color: #dc2626; font-weight: 600; }
</style>
