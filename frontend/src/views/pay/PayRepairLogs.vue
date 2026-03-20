<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>支付补单记录</h2>
      <el-button type="primary" :icon="Refresh" @click="loadData">刷新</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="平台订单号">
        <el-input v-model="query.platformOrderNo" placeholder="请输入" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="商户订单号">
        <el-input v-model="query.merchantOrderNo" placeholder="请输入" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 120px">
          <el-option label="成功" value="success" />
          <el-option label="失败" value="failed" />
        </el-select>
      </el-form-item>
      <el-form-item label="时间范围">
        <el-date-picker
          v-model="dateRange"
          type="daterange"
          range-separator="至"
          start-placeholder="开始"
          end-placeholder="结束"
          value-format="YYYY-MM-DDTHH:mm:ss"
          style="width: 300px"
        />
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="ID" prop="id" width="80" />
        <el-table-column label="平台订单号" prop="platformOrderNo" min-width="180" show-overflow-tooltip />
        <el-table-column label="商户订单号" prop="merchantOrderNo" min-width="160" show-overflow-tooltip />
        <el-table-column label="类型" prop="orderType" min-width="80" align="center">
          <template #default="{ row }">
            <el-tag size="small">{{ row.orderType }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" prop="status" min-width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 'success' ? 'success' : 'danger'" size="small">{{ row.status === 'success' ? '成功' : '失败' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作人" prop="operatorName" min-width="100" />
        <el-table-column label="备注" prop="remark" min-width="160" show-overflow-tooltip />
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
      </PageTable>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, watch, onMounted } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { payApi } from '@/api/pay'
import type { RepairLog, RepairLogQuery } from '@/types'

const list = ref<RepairLog[]>([])
const total = ref(0)
const loading = ref(false)
const dateRange = ref<[string, string] | null>(null)

const query = reactive<RepairLogQuery>({
  pageNumber: 1,
  pageSize: 20,
  platformOrderNo: '',
  merchantOrderNo: '',
  status: '',
})

watch(dateRange, (v) => {
  query.startAt = v?.[0] || undefined
  query.endAt = v?.[1] || undefined
})

async function loadData() {
  loading.value = true
  try {
    const res = await payApi.getRepairLogs(query)
    list.value = res.records
    total.value = res.totalRow
  } finally {
    loading.value = false
  }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() { Object.assign(query, { pageNumber: 1, pageSize: 20, platformOrderNo: '', merchantOrderNo: '', status: '', startAt: undefined, endAt: undefined }); dateRange.value = null; loadData() }
function onPageChange(page: number, size: number) { query.pageNumber = page; query.pageSize = size; loadData() }

onMounted(loadData)
</script>
