<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>代付商户</h2>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="账号">
        <el-input v-model="query.account" placeholder="模糊搜索" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 110px">
          <el-option label="启用" :value="1" />
          <el-option label="禁用" :value="0" />
        </el-select>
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
        <el-table-column label="账号" prop="account" min-width="140" show-overflow-tooltip />
        <el-table-column label="商户名称" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.merchantName || '-' }}</template>
        </el-table-column>
        <el-table-column label="余额" min-width="120" align="right">
          <template #default="{ row }">{{ formatBackendCny(row.balance) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">
              {{ row.status === 1 ? '启用' : '禁用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" min-width="160">
          <template #default="{ row }">{{ row.createdAt || '-' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="90" fixed="right">
          <template #default="{ row }">
            <el-button text type="primary" size="small" @click="openRates(row)">费率</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <AgentMerchantRatesDialog
      v-model="ratesVisible"
      :merchant-id="ratesMerchantId"
      :title="ratesTitle"
      kind="withdraw"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import AgentMerchantRatesDialog from '@/components/agent/AgentMerchantRatesDialog.vue'
import { agentPortalApi } from '@/api/agentPortal'
import type { AgentPortalMerchant, AgentPortalMerchantQuery } from '@/types'
import { formatBackendCny } from '@/utils/amountFormat'

const loading = ref(false)
const list = ref<AgentPortalMerchant[]>([])
const total = ref(0)
const query = reactive<AgentPortalMerchantQuery>({ pageNumber: 1, pageSize: 20 })
const ratesVisible = ref(false)
const ratesMerchantId = ref<number | null>(null)
const ratesTitle = ref('产品费率')

function openRates(row: AgentPortalMerchant) {
  ratesMerchantId.value = row.id
  ratesTitle.value = `${row.merchantName || row.account} — 产品费率`
  ratesVisible.value = true
}

async function loadData() {
  loading.value = true
  try {
    const res = await agentPortalApi.getWithdrawMerchants(query)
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
  Object.assign(query, { pageNumber: 1, pageSize: 20, account: '', status: undefined })
  loadData()
}
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

onMounted(loadData)
</script>
