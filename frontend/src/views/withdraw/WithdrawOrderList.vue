<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>代付订单</h2>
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
          <el-option label="已过期" value="expired" />
          <el-option label="已撤销" value="cancelled" />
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
        <el-date-picker v-model="dateRange" type="daterange" range-separator="至" start-placeholder="开始" end-placeholder="结束" value-format="YYYY-MM-DDTHH:mm:ss" style="width: 300px" />
      </el-form-item>
      <el-form-item label="商户">
        <el-select v-model="query.merchantId" placeholder="全部" clearable filterable style="width: 160px">
          <el-option v-for="m in merchantOptions" :key="m.id" :label="m.merchantName" :value="m.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="产品">
        <el-select v-model="query.productId" placeholder="全部" clearable filterable style="width: 140px">
          <el-option v-for="p in productOptions" :key="p.id" :label="p.productName" :value="p.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="供应商">
        <el-select v-model="query.supplierId" placeholder="全部" clearable filterable style="width: 140px">
          <el-option v-for="s in supplierOptions" :key="s.id" :label="s.supplierName" :value="s.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="通道">
        <el-select v-model="query.channelId" placeholder="全部" clearable filterable style="width: 140px">
          <el-option v-for="c in channelOptions" :key="c.id" :label="c.channelName" :value="c.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="代理">
        <el-select v-model="query.agentId" placeholder="全部" clearable filterable style="width: 140px">
          <el-option v-for="a in agentOptions" :key="a.id" :label="a.account" :value="a.id" />
        </el-select>
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="平台订单号" prop="platformOrderNo" min-width="180" show-overflow-tooltip />
        <el-table-column label="商户订单号" prop="merchantOrderNo" min-width="160" show-overflow-tooltip />
        <el-table-column label="商户" prop="merchantName" min-width="120" show-overflow-tooltip />
        <el-table-column label="收款账户" prop="accountName" min-width="100" />
        <el-table-column label="银行" prop="bankName" min-width="120" show-overflow-tooltip />
        <el-table-column label="卡号/账号" prop="accountNo" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="mono-text">{{ row.accountNo }}</span>
          </template>
        </el-table-column>
        <el-table-column label="金额" prop="amount" min-width="100" align="right">
          <template #default="{ row }">
            <span class="amount-text">¥{{ row.amount?.toFixed(2) }}</span>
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
            <el-tag :type="row.isTest ? 'warning' : 'success'" size="small">{{ row.isTest ? '测试' : '正式' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="140" fixed="right">
          <template #default="{ row }">
            <el-button text type="primary" size="small" @click="viewDetail(row.platformOrderNo)">详情</el-button>
            <el-button
              v-if="canNotifyRetry && row.notifyStatus !== 'success'"
              text
              type="warning"
              size="small"
              :loading="retryingId === row.platformOrderNo"
              @click="handleNotifyRetry(row.platformOrderNo)"
            >重推</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, watch, onMounted, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import StatusTag from '@/views/pay/components/StatusTag.vue'
import { withdrawApi } from '@/api/withdraw'
import { withdrawMerchantApi } from '@/api/merchant'
import { withdrawProductApi } from '@/api/product'
import { withdrawSupplierApi } from '@/api/supplier'
import { withdrawChannelApi } from '@/api/channel'
import { agentApi } from '@/api/system'
import { useAuthStore } from '@/stores/auth'
import type { WithdrawOrder, WithdrawOrderQuery, MerchantOption, ProductOption, SupplierOption, ChannelOption, AgentOption } from '@/types'
import { toEndOfDay } from '@/utils/date'

const authStore = useAuthStore()
const canNotifyRetry = computed(() => authStore.hasPermission('withdraw.order.notify_retry'))
const retryingId = ref<string | null>(null)


const list = ref<WithdrawOrder[]>([])
const total = ref(0)
const loading = ref(false)
const dateRange = ref<[string, string] | null>(null)
const merchantOptions = ref<MerchantOption[]>([])
const productOptions = ref<ProductOption[]>([])
const supplierOptions = ref<SupplierOption[]>([])
const channelOptions = ref<ChannelOption[]>([])
const agentOptions = ref<AgentOption[]>([])

const query = reactive<WithdrawOrderQuery>({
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
  query.endAt = toEndOfDay(v?.[1])
})

async function loadData() {
  loading.value = true
  try {
    const res = await withdrawApi.getOrders(query)
    list.value = res.records
    total.value = res.totalRow
  } finally {
    loading.value = false
  }
}

function onSearch() { query.pageNumber = 1; loadData() }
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
function onPageChange(page: number, size: number) { query.pageNumber = page; query.pageSize = size; loadData() }

function viewDetail(platformOrderNo: string) {
  // 代付订单详情暂用路由跳转（后续可添加详情页）
}

async function handleNotifyRetry(platformOrderNo: string) {
  retryingId.value = platformOrderNo
  try {
    await withdrawApi.notifyRetry(platformOrderNo)
    ElMessage.success('回调重推已触发，请稍后查看结果')
  } catch {
    ElMessage.error('重推失败，请稍后重试')
  } finally {
    retryingId.value = null
  }
}

async function loadOptions() {
  const results = await Promise.allSettled([
    withdrawMerchantApi.getOptions(),
    withdrawProductApi.getOptions(),
    withdrawSupplierApi.getOptions(),
    withdrawChannelApi.getOptions(),
    agentApi.getOptions(),
  ])
  if (results[0].status === 'fulfilled') merchantOptions.value = results[0].value || []
  if (results[1].status === 'fulfilled') productOptions.value = results[1].value || []
  if (results[2].status === 'fulfilled') supplierOptions.value = results[2].value || []
  if (results[3].status === 'fulfilled') channelOptions.value = results[3].value || []
  if (results[4].status === 'fulfilled') agentOptions.value = results[4].value || []
}

onMounted(() => { loadData(); loadOptions() })
</script>

<style scoped>
.range-sep { padding: 0 6px; color: #6b7280; }
.amount-text { color: #60a5fa; font-weight: 600; }
.fee-text { color: #f59e0b; font-weight: 600; }
.income-text { color: #10b981; font-weight: 600; }
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #94a3b8; }
.text-muted { color: #6b7280; font-size: 13px; }
</style>
