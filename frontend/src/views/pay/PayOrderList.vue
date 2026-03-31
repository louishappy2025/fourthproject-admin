<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>支付订单</h2>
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
          <el-option label="已创建" value="created" />
          <el-option label="待回调" value="waiting_callback" />
          <el-option label="成功" value="success" />
          <el-option label="失败" value="failed" />
        </el-select>
      </el-form-item>
      <el-form-item label="是否测试">
        <el-select v-model="query.isTest" placeholder="全部" clearable style="width: 100px">
          <el-option label="正式" :value="0" />
          <el-option label="测试" :value="1" />
        </el-select>
      </el-form-item>
      <el-form-item label="金额区间">
        <el-input v-model.number="query.amountMin" placeholder="最小" style="width: 100px" />
        <span class="range-sep">-</span>
        <el-input v-model.number="query.amountMax" placeholder="最大" style="width: 100px" />
      </el-form-item>
      <el-form-item label="创建时间">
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
      <el-form-item label="商户ID">
        <el-input-number v-model="query.merchantId" :min="1" clearable controls-position="right" placeholder="全部" style="width: 110px" />
      </el-form-item>
      <el-form-item label="产品ID">
        <el-input-number v-model="query.productId" :min="1" clearable controls-position="right" placeholder="全部" style="width: 110px" />
      </el-form-item>
      <el-form-item label="供应商ID">
        <el-input-number v-model="query.supplierId" :min="1" clearable controls-position="right" placeholder="全部" style="width: 110px" />
      </el-form-item>
      <el-form-item label="通道ID">
        <el-input-number v-model="query.channelId" :min="1" clearable controls-position="right" placeholder="全部" style="width: 110px" />
      </el-form-item>
      <el-form-item label="代理ID">
        <el-input-number v-model="query.agentId" :min="1" clearable controls-position="right" placeholder="全部" style="width: 110px" />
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
        <el-table-column label="平台订单号" prop="platformOrderNo" min-width="180" show-overflow-tooltip />
        <el-table-column label="商户订单号" prop="merchantOrderNo" min-width="160" show-overflow-tooltip />
        <el-table-column label="商户" prop="merchantName" min-width="120" show-overflow-tooltip />
        <el-table-column label="产品" prop="productName" min-width="100" />
        <el-table-column label="通道" prop="channelName" min-width="120" show-overflow-tooltip />
        <el-table-column label="订单金额" prop="amount" min-width="100" align="right">
          <template #default="{ row }">
            <span class="amount-text">¥{{ row.amount?.toFixed(2) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="实际金额" prop="realAmount" min-width="100" align="right">
          <template #default="{ row }">
            <span v-if="row.realAmount != null" class="amount-text">¥{{ row.realAmount?.toFixed(2) }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="手续费" prop="fee" min-width="100" align="right">
          <template #default="{ row }">
            <span v-if="row.fee != null" class="fee-text">¥{{ row.fee.toFixed(2) }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="平台收益" prop="income" min-width="100" align="right">
          <template #default="{ row }">
            <span v-if="row.income != null" class="income-text">¥{{ row.income.toFixed(2) }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" prop="status" min-width="90" align="center">
          <template #default="{ row }">
            <StatusTag :status="row.status" />
          </template>
        </el-table-column>
        <el-table-column label="类型" min-width="70" align="center">
          <template #default="{ row }">
            <el-tag :type="row.isTest ? 'warning' : 'success'" size="small">
              {{ row.isTest ? '测试' : '正式' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="120" fixed="right">
          <template #default="{ row }">
            <el-button text type="primary" size="small" @click="viewDetail(row.platformOrderNo)">详情</el-button>
            <el-button v-if="canWrite" text type="warning" size="small" @click="doRepair(row)">补单</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import StatusTag from './components/StatusTag.vue'
import { payApi } from '@/api/pay'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import type { PayOrder, PayOrderQuery } from '@/types'

const { canWrite } = useTenantBusinessWrite()
const router = useRouter()
const list = ref<PayOrder[]>([])
const total = ref(0)
const loading = ref(false)
const dateRange = ref<[string, string] | null>(null)

const query = reactive<PayOrderQuery>({
  pageNumber: 1,
  pageSize: 20,
  platformOrderNo: '',
  merchantOrderNo: '',
  status: '',
  isTest: undefined,
  amountMin: undefined,
  amountMax: undefined,
})

watch(dateRange, (v) => {
  query.startAt = v?.[0] || undefined
  query.endAt = v?.[1] || undefined
})

async function loadData() {
  loading.value = true
  try {
    const res = await payApi.getOrders(query)
    list.value = res.records
    total.value = res.totalRow
  } finally {
    loading.value = false
  }
}

function onSearch() {
  query.pageNumber = 1
  loadData()
}

function onReset() {
  Object.assign(query, {
    pageNumber: 1,
    pageSize: 20,
    platformOrderNo: '',
    merchantOrderNo: '',
    status: '',
    isTest: undefined,
    amountMin: undefined,
    amountMax: undefined,
    merchantId: undefined,
    productId: undefined,
    supplierId: undefined,
    channelId: undefined,
    agentId: undefined,
    startAt: undefined,
    endAt: undefined,
  })
  dateRange.value = null
  loadData()
}

function onPageChange(page: number, size: number) {
  query.pageNumber = page
  query.pageSize = size
  loadData()
}

function viewDetail(platformOrderNo: string) {
  router.push(`/pay/orders/${platformOrderNo}`)
}

async function doRepair(row: PayOrder) {
  await ElMessageBox.confirm(`确认对订单 ${row.platformOrderNo} 执行补单？`, '补单确认', { type: 'warning' })
  await payApi.repairOrder({ platformOrderNo: row.platformOrderNo, orderType: 'pay' })
  ElMessage.success('补单指令已发送')
}

onMounted(loadData)
</script>

<style scoped>
.range-sep {
  padding: 0 6px;
  color: #6b7280;
}

.amount-text {
  color: #60a5fa;
  font-weight: 600;
}

.fee-text {
  color: #f59e0b;
  font-weight: 600;
}

.income-text {
  color: #10b981;
  font-weight: 600;
}

.text-muted {
  color: #6b7280;
}
</style>
