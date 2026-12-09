<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>操作日志</h2>
      <el-button type="primary" :icon="Refresh" @click="loadData">刷新</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="用户名">
        <el-input v-model="query.username" placeholder="请输入" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="IP">
        <el-input v-model="query.ip" placeholder="请输入" clearable style="width: 140px" />
      </el-form-item>
      <el-form-item label="业务类型">
        <el-select v-model="query.bizType" placeholder="全部" clearable filterable style="width: 200px">
          <el-option
            v-for="opt in bizTypeOptions"
            :key="opt.code"
            :label="opt.name"
            :value="opt.code"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="操作结果">
        <el-select v-model="query.opStatus" placeholder="全部" clearable style="width: 110px">
          <el-option label="成功" value="success" />
          <el-option label="失败" value="fail" />
        </el-select>
      </el-form-item>
      <el-form-item label="时间范围">
        <el-date-picker v-model="dateRange" type="datetimerange" :shortcuts="dateRangeShortcuts" :default-time="defaultDateRangeTime" :format="dateTimeDisplayFormat" range-separator="至" start-placeholder="开始" end-placeholder="结束" :value-format="dateTimeValueFormat" style="width: 420px" />
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="ID" prop="id" width="80" />
        <el-table-column label="用户名" min-width="150">
          <template #default="{ row }">{{ formatOpLogUsername(row.username) }}</template>
        </el-table-column>
        <el-table-column label="用户类型" min-width="100">
          <template #default="{ row }">{{ formatOpLogUserTypeName(row) }}</template>
        </el-table-column>
        <el-table-column label="IP" prop="ip" min-width="130">
          <template #default="{ row }"><span class="mono-text">{{ row.ip }}</span></template>
        </el-table-column>
        <el-table-column label="业务操作" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ formatOpLogBizTypeName(row) }}</template>
        </el-table-column>
        <el-table-column label="关联单号" prop="businessId" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">{{ row.businessId || '-' }}</template>
        </el-table-column>
        <el-table-column label="操作结果" prop="opStatus" min-width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.opStatus === 'success' ? 'success' : 'danger'" size="small">
              {{ row.opStatus === 'success' ? '成功' : '失败' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="备注" min-width="240" show-overflow-tooltip>
          <template #default="{ row }">
            <span :class="isOpLogRemarkLegacyRaw(row) ? 'mono-text small' : ''">{{ formatOpLogRemark(row) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作时间" prop="operatedAt" min-width="160" />
      </PageTable>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, watch, onMounted, computed } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { monitorApi } from '@/api/monitor'
import { useEnumsStore } from '@/stores/enums'
import type { OpLog, OpLogQuery } from '@/types'
import { dateTimeValueFormat, dateTimeDisplayFormat, normalizeRangeStart, normalizeRangeEnd, dateRangeShortcuts, defaultDateRangeTime } from '@/utils/date'
import { formatOpLogRemark, formatOpLogUserTypeName, formatOpLogBizTypeName, formatOpLogUsername, isOpLogRemarkLegacyRaw } from '@/utils/opLog'

const enumsStore = useEnumsStore()
const bizTypeOptions = computed(() => enumsStore.getOptions('op_log_biz_type'))

const list = ref<OpLog[]>([])
const total = ref(0)
const loading = ref(false)
const dateRange = ref<[string, string] | null>(null)
const query = reactive<OpLogQuery>({ pageNumber: 1, pageSize: 20 })

watch(dateRange, (v) => {
  query.startAt = normalizeRangeStart(v?.[0])
  query.endAt = normalizeRangeEnd(v?.[1])
})

async function loadData() {
  loading.value = true
  try {
    const params = { ...query }
    if (!params.username) delete params.username
    if (!params.ip) delete params.ip
    if (!params.bizType) delete params.bizType
    if (!params.opStatus) delete params.opStatus
    const res = await monitorApi.getOpLogs(params)
    list.value = res.records
    total.value = res.totalRow
  } finally { loading.value = false }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() {
  Object.assign(query, { pageNumber: 1, pageSize: 20, username: '', ip: '', bizType: '', opStatus: '', startAt: undefined, endAt: undefined })
  dateRange.value = null
  loadData()
}
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

onMounted(async () => {
  await enumsStore.load()
  loadData()
})
</script>

<style scoped>
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }
.mono-text.small { font-size: 11px; }
</style>
