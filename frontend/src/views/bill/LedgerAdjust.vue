<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>调账记录</h2>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="所有者类型">
        <el-select v-model="query.ownerType" placeholder="全部" clearable style="width: 130px">
          <el-option label="商户" value="merchant" />
          <el-option label="供应商" value="supplier" />
          <el-option label="代理" value="agent" />
        </el-select>
      </el-form-item>
      <el-form-item label="所有者名称">
        <el-input v-model="query.ownerName" placeholder="模糊搜索" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="业务参考">
        <el-input v-model="query.bizRef" placeholder="模糊搜索" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="时间范围">
        <el-date-picker v-model="dateRange" type="daterange" range-separator="至" start-placeholder="开始" end-placeholder="结束" value-format="YYYY-MM-DDTHH:mm:ss" style="width: 300px" />
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="ID" prop="id" width="80" />
        <el-table-column label="类型" prop="ownerType" min-width="80" align="center">
          <template #default="{ row }"><el-tag size="small" type="info">{{ row.ownerType }}</el-tag></template>
        </el-table-column>
        <el-table-column label="所有者" prop="ownerName" min-width="120" show-overflow-tooltip />
        <el-table-column label="业务参考" prop="bizRef" min-width="160" show-overflow-tooltip />
        <el-table-column label="调账金额" prop="amount" min-width="110" align="right">
          <template #default="{ row }">
            <span :class="row.amount >= 0 ? 'amount-green' : 'amount-red'">
              {{ row.amount >= 0 ? '+' : '' }}¥{{ row.amount?.toFixed(2) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="操作人" prop="operatorName" min-width="100" />
        <el-table-column label="备注" prop="remark" min-width="160" show-overflow-tooltip />
        <el-table-column label="时间" prop="createdAt" min-width="160" />
      </PageTable>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, watch, onMounted } from 'vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { billApi } from '@/api/bill'
import type { LedgerAdjustment, LedgerQuery } from '@/types'

const list = ref<LedgerAdjustment[]>([])
const total = ref(0)
const loading = ref(false)
const dateRange = ref<[string, string] | null>(null)
const query = reactive<LedgerQuery>({ pageNumber: 1, pageSize: 20 })

watch(dateRange, (v) => { query.startAt = v?.[0] || undefined; query.endAt = v?.[1] || undefined })

async function loadData() {
  loading.value = true
  try {
    const res = await billApi.getLedgerAdjustments(query)
    list.value = res.records
    total.value = res.totalRow
  } finally { loading.value = false }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() { Object.assign(query, { pageNumber: 1, pageSize: 20, ownerType: '', ownerName: '', bizRef: '', startAt: undefined, endAt: undefined }); dateRange.value = null; loadData() }
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

onMounted(loadData)
</script>

<style scoped>
.amount-green { color: #10b981; font-weight: 600; }
.amount-red { color: #ef4444; font-weight: 600; }
</style>
