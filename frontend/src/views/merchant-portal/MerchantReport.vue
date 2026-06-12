<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>商户报表</h2>
      <div v-if="canExport" class="page-title-bar-actions">
        <el-button :loading="exporting" @click="onExport">导出 Excel</el-button>
      </div>
    </div>

    <SearchBar :model="searchModel" @search="onSearch" @reset="onReset">
      <el-form-item label="统计时间">
        <el-date-picker
          v-model="dateRange"
          type="datetimerange"
          :shortcuts="dateRangeShortcuts"
          range-separator="至"
          start-placeholder="开始时间"
          end-placeholder="结束时间"
          style="width: 360px"
          value-format="YYYY-MM-DDTHH:mm:ss"
        />
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <FinanceReportTable :data="list" :loading="loading" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import SearchBar from '@/components/common/SearchBar.vue'
import FinanceReportTable from '@/components/finance/FinanceReportTable.vue'
import { merchantPortalApi } from '@/api/merchantPortal'
import { useAuthStore } from '@/stores/auth'
import { dateRangeShortcuts, toEndOfDay } from '@/utils/date'
import type { FinanceReportQuery, FinanceReportRow } from '@/types'

const authStore = useAuthStore()
const canExport = computed(() => authStore.hasPermission('merchant.report.export'))

const loading = ref(false)
const exporting = ref(false)
const list = ref<FinanceReportRow[]>([])
const dateRange = ref<[string, string] | null>(null)
const searchModel = {} as Record<string, unknown>

function buildParams(): FinanceReportQuery | undefined {
  if (!dateRange.value) return undefined
  return {
    startAt: dateRange.value[0],
    endAt: toEndOfDay(dateRange.value[1]),
  }
}

async function loadData() {
  loading.value = true
  try {
    list.value = await merchantPortalApi.getReports(buildParams())
  } catch {
    ElMessage.error('加载失败')
    list.value = []
  } finally {
    loading.value = false
  }
}

async function onExport() {
  exporting.value = true
  try {
    await merchantPortalApi.exportReports(buildParams())
  } finally {
    exporting.value = false
  }
}

function onSearch() {
  loadData()
}

function onReset() {
  dateRange.value = null
  loadData()
}

onMounted(loadData)
</script>
