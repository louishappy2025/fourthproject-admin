<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>代收订单</h2>
    </div>

    <!-- 搜索栏 -->
    <div class="toolbar-card">
      <el-form :model="query" inline>
        <el-form-item label="平台单号">
          <el-input v-model="query.platformOrderNo" placeholder="请输入" clearable style="width: 180px" />
        </el-form-item>
        <el-form-item label="商户单号">
          <el-input v-model="query.merchantOrderNo" placeholder="请输入" clearable style="width: 180px" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" placeholder="全部" clearable style="width: 120px">
            <el-option label="待处理" value="pending" />
            <el-option label="成功" value="success" />
            <el-option label="失败" value="failed" />
            <el-option label="已过期" value="expired" />
          </el-select>
        </el-form-item>
        <el-form-item label="创建时间">
          <el-date-picker
            v-model="dateRange"
            type="datetimerange"
            range-separator="至"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
            style="width: 360px"
            value-format="YYYY-MM-DDTHH:mm:ss"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="onSearch">搜索</el-button>
          <el-button :icon="Refresh" @click="onReset">重置</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="table-card">
      <el-table :data="list" v-loading="loading" border stripe>
        <el-table-column label="平台单号" prop="platformOrderNo" min-width="180" />
        <el-table-column label="商户单号" prop="merchantOrderNo" min-width="160" show-overflow-tooltip />
        <el-table-column label="金额" prop="amount" min-width="100" align="right">
          <template #default="{ row }">{{ row.amount?.toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="手续费" prop="fee" min-width="100" align="right">
          <template #default="{ row }">{{ row.fee?.toFixed(2) ?? '-' }}</template>
        </el-table-column>
        <el-table-column label="状态" min-width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" size="small">{{ statusLabel(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="测试单" min-width="80" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.isTest" type="warning" size="small">测试</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="回调时间" prop="callbackAt" min-width="160">
          <template #default="{ row }">{{ row.callbackAt || '-' }}</template>
        </el-table-column>
        <el-table-column label="操作" min-width="100" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.status === 'success'"
              text
              type="primary"
              size="small"
              :loading="row._retrying"
              @click="retryNotify(row)"
            >重推</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-wrap">
        <el-pagination
          v-model:current-page="query.pageNumber"
          v-model:page-size="query.pageSize"
          :total="total"
          :page-sizes="[20, 50, 100]"
          layout="total, sizes, prev, pager, next"
          @change="loadData"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, Refresh } from '@element-plus/icons-vue'
import { merchantPortalApi } from '@/api/merchantPortal'
import type { MerchantPayOrder, MerchantOrderQuery } from '@/types'

const loading = ref(false)
const list = ref<(MerchantPayOrder & { _retrying?: boolean })[]>([])
const total = ref(0)
const dateRange = ref<[string, string] | null>(null)

const query = reactive<MerchantOrderQuery>({
  pageNumber: 1,
  pageSize: 20,
  platformOrderNo: '',
  merchantOrderNo: '',
  status: '',
})

const statusMap: Record<string, { label: string; type: string }> = {
  pending: { label: '待处理', type: 'info' },
  success: { label: '成功', type: 'success' },
  failed: { label: '失败', type: 'danger' },
  expired: { label: '已过期', type: 'warning' },
  cancelled: { label: '已撤销', type: 'warning' },
}

function statusLabel(s: string) { return statusMap[s]?.label ?? s }
function statusType(s: string) { return (statusMap[s]?.type ?? 'info') as any }

async function loadData() {
  loading.value = true
  try {
    const params: MerchantOrderQuery = {
      ...query,
      startAt: dateRange.value?.[0],
      endAt: dateRange.value?.[1],
    }
    if (!params.platformOrderNo) delete params.platformOrderNo
    if (!params.merchantOrderNo) delete params.merchantOrderNo
    if (!params.status) delete params.status
    const res = await merchantPortalApi.getPayOrders(params)
    list.value = res.records ?? []
    total.value = res.totalRow ?? 0
  } catch {
    ElMessage.error('加载失败')
  } finally {
    loading.value = false
  }
}

function onSearch() {
  query.pageNumber = 1
  loadData()
}

function onReset() {
  query.platformOrderNo = ''
  query.merchantOrderNo = ''
  query.status = ''
  dateRange.value = null
  query.pageNumber = 1
  loadData()
}

async function retryNotify(row: MerchantPayOrder & { _retrying?: boolean }) {
  row._retrying = true
  try {
    await merchantPortalApi.retryPayNotify(row.platformOrderNo)
    ElMessage.success('已触发重推')
  } catch {
    ElMessage.error('重推失败')
  } finally {
    row._retrying = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.pagination-wrap {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
