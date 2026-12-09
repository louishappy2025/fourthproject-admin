<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>财务报表</h2>
      <div v-if="canExportActive" class="page-title-bar-actions">
        <el-button :loading="exporting" @click="onExport">导出 Excel</el-button>
      </div>
    </div>

    <SearchBar :model="searchModel" @search="onSearch" @reset="onReset">
      <el-form-item label="统计时间">
        <el-date-picker
          v-model="dateRange"
          type="datetimerange"
          :shortcuts="dateRangeShortcuts"
          :default-time="defaultDateRangeTime"
          :format="dateTimeDisplayFormat"
          range-separator="至"
          start-placeholder="开始时间"
          end-placeholder="结束时间"
          style="width: 360px"
          :value-format="dateTimeValueFormat"
        />
      </el-form-item>
    </SearchBar>
    <p class="report-hint">{{ reportHint }}</p>

    <div class="table-card">
      <el-tabs v-model="activeTab" @tab-change="onTabChange">
        <el-tab-pane v-if="canChannelView" label="通道报表" name="channels" />
        <el-tab-pane v-if="canMerchantView" label="商户报表" name="merchants" />
        <el-tab-pane v-if="canAgentView" label="代理报表" name="agents" />
      </el-tabs>
      <FinanceReportTable
        :data="list"
        :loading="loading"
        :fee-mode="activeTab === 'agents' ? 'agent' : activeTab === 'channels' ? 'channel' : 'merchant'"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import SearchBar from '@/components/common/SearchBar.vue'
import FinanceReportTable from '@/components/finance/FinanceReportTable.vue'
import { financeReportApi } from '@/api/financeReport'
import { useAuthStore } from '@/stores/auth'
import { dateTimeValueFormat, dateTimeDisplayFormat, dateRangeShortcuts, defaultDateRangeTime } from '@/utils/date'
import { buildReportDateParams } from '@/utils/financeValidation'
import type { FinanceReportQuery, FinanceReportRow } from '@/types'

type ReportTab = 'channels' | 'merchants' | 'agents'

const authStore = useAuthStore()

const canChannelView = computed(() => authStore.hasPermission('finance.channel_report.view'))
const canMerchantView = computed(() => authStore.hasPermission('finance.merchant_report.view'))
const canAgentView = computed(() => authStore.hasPermission('finance.agent_report.view'))

const canChannelExport = computed(() => authStore.hasPermission('finance.channel_report.export'))
const canMerchantExport = computed(() => authStore.hasPermission('finance.merchant_report.export'))
const canAgentExport = computed(() => authStore.hasPermission('finance.agent_report.export'))

const defaultTab = (): ReportTab => {
  if (canChannelView.value) return 'channels'
  if (canMerchantView.value) return 'merchants'
  return 'agents'
}

const activeTab = ref<ReportTab>(defaultTab())
const loading = ref(false)
const exporting = ref(false)
const list = ref<FinanceReportRow[]>([])
const dateRange = ref<[string, string] | null>(null)
const searchModel = {} as Record<string, unknown>

const reportHint = computed(() => {
  if (activeTab.value === 'merchants') {
    return '只统计代付商户的成功代付订单。拆单父单不计入，总金额即出款金额。'
  }
  if (activeTab.value === 'agents') {
    return '按代理合并代收和代付的成功订单。代付拆单父单不计入。'
  }
  return '统计成功订单。代付已拆出子单的父单不计入，只统计成功的子单和未拆单订单。'
})

const canExportActive = computed(() => {
  if (activeTab.value === 'channels') return canChannelExport.value
  if (activeTab.value === 'merchants') return canMerchantExport.value
  return canAgentExport.value
})

function buildParams(): FinanceReportQuery | undefined {
  const r = buildReportDateParams(dateRange.value)
  return r.ok ? r.params : undefined
}

function validateBeforeQuery(): boolean {
  const r = buildReportDateParams(dateRange.value)
  if (!r.ok) {
    ElMessage.warning(r.message)
    return false
  }
  return true
}

async function loadData() {
  if (!validateBeforeQuery()) return
  loading.value = true
  try {
    const params = buildParams()
    if (activeTab.value === 'channels') {
      list.value = await financeReportApi.getChannelReport(params)
    } else if (activeTab.value === 'merchants') {
      list.value = await financeReportApi.getMerchantReport(params)
    } else {
      list.value = await financeReportApi.getAgentReport(params)
    }
  } catch {
    ElMessage.error('加载失败')
    list.value = []
  } finally {
    loading.value = false
  }
}

async function onExport() {
  if (!validateBeforeQuery()) return
  exporting.value = true
  try {
    const params = buildParams()
    if (activeTab.value === 'channels') {
      await financeReportApi.exportChannelReport(params)
    } else if (activeTab.value === 'merchants') {
      await financeReportApi.exportMerchantReport(params)
    } else {
      await financeReportApi.exportAgentReport(params)
    }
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

function onTabChange() {
  loadData()
}

onMounted(() => {
  activeTab.value = defaultTab()
  loadData()
})
</script>

<style scoped>
.report-hint { margin: 0 0 12px; font-size: 12px; color: #334155; line-height: 1.4; }
</style>
