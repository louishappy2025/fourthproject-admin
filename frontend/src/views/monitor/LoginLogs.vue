<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>登录日志</h2>
      <el-button type="primary" :icon="Refresh" @click="loadData">刷新</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="用户名">
        <el-input v-model="query.username" placeholder="请输入" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="IP">
        <el-input v-model="query.ip" placeholder="请输入" clearable style="width: 140px" />
      </el-form-item>
      <el-form-item label="登录结果">
        <el-select v-model="query.loginType" placeholder="全部" clearable style="width: 110px">
          <el-option label="成功" value="success" />
          <el-option label="失败" value="fail" />
        </el-select>
      </el-form-item>
      <el-form-item label="用户类型">
        <el-input v-model="query.userType" placeholder="如 admin" clearable style="width: 120px" />
      </el-form-item>
      <el-form-item label="时间范围">
        <el-date-picker v-model="dateRange" type="daterange" :shortcuts="dateRangeShortcuts" range-separator="至" start-placeholder="开始" end-placeholder="结束" :value-format="dateTimeValueFormat" style="width: 300px" />
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="ID" prop="id" width="80" />
        <el-table-column label="用户名" prop="username" min-width="130" />
        <el-table-column label="IP" prop="ip" min-width="140">
          <template #default="{ row }"><span class="mono-text">{{ row.ip }}</span></template>
        </el-table-column>
        <el-table-column label="登录结果" prop="loginType" min-width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.loginType === 'success' ? 'success' : 'danger'" size="small">
              {{ row.loginType === 'success' ? '成功' : '失败' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="归属地" prop="location" min-width="140" show-overflow-tooltip />
        <el-table-column label="操作系统" prop="osName" min-width="120" show-overflow-tooltip />
        <el-table-column label="用户类型" prop="userType" min-width="100" />
        <el-table-column label="备注" prop="remark" min-width="160" show-overflow-tooltip />
        <el-table-column label="时间" prop="loginAt" min-width="160" />
      </PageTable>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, watch, onMounted } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { monitorApi } from '@/api/monitor'
import type { LoginLog, LoginLogQuery } from '@/types'
import { dateTimeValueFormat, normalizeRangeStart, normalizeRangeEnd, dateRangeShortcuts } from '@/utils/date'

const list = ref<LoginLog[]>([])
const total = ref(0)
const loading = ref(false)
const dateRange = ref<[string, string] | null>(null)
const query = reactive<LoginLogQuery>({ pageNumber: 1, pageSize: 20 })

watch(dateRange, (v) => {
  query.startAt = normalizeRangeStart(v?.[0])
  query.endAt = normalizeRangeEnd(v?.[1])
})

async function loadData() {
  loading.value = true
  try {
    const res = await monitorApi.getLoginLogs(query)
    list.value = res.records
    total.value = res.totalRow
  } finally { loading.value = false }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() { Object.assign(query, { pageNumber: 1, pageSize: 20, username: '', ip: '', loginType: '', userType: '', startAt: undefined, endAt: undefined }); dateRange.value = null; loadData() }
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

onMounted(loadData)
</script>

<style scoped>
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }
</style>
