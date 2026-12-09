<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>收款订单</h2>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="订单号">
        <el-input v-model="query.payOrderNo" clearable placeholder="精确匹配" style="width: 180px" />
      </el-form-item>
      <el-form-item label="金额">
        <el-input-number v-model="query.amount" :min="0" :precision="2" :controls="false" placeholder="精确匹配" style="width: 140px" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" clearable placeholder="全部" style="width: 120px">
          <el-option label="等待支付" value="waiting" />
          <el-option label="支付成功" value="success" />
          <el-option label="支付失败" value="failed" />
        </el-select>
      </el-form-item>
      <el-form-item label="收款号">
        <el-select v-model="query.codeAccountId" clearable placeholder="全部" style="width: 180px">
          <el-option v-for="a in accounts" :key="a.id" :label="`${a.accountName} ${a.accountNo}`" :value="a.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="分配时间">
        <el-date-picker
          v-model="dateRange"
          type="datetimerange"
          :shortcuts="dateRangeShortcuts"
          :default-time="defaultDateRangeTime"
          :format="dateTimeDisplayFormat"
          range-separator="至"
          start-placeholder="开始"
          end-placeholder="结束"
          :value-format="dateTimeValueFormat"
          style="width: 360px"
        />
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="订单号" prop="payOrderNo" min-width="180" />
        <el-table-column label="金额" min-width="100" align="right">
          <template #default="{ row }">{{ formatCnyYuan(row.amount) }}</template>
        </el-table-column>
        <el-table-column label="付款人" prop="payerRealName" min-width="100">
          <template #default="{ row }">{{ row.payerRealName || '-' }}</template>
        </el-table-column>
        <el-table-column label="收款号" min-width="180">
          <template #default="{ row }">
            <div>{{ row.codeTypeName || row.paymentMethodName || row.paymentMethod || '-' }}</div>
            <div class="sub">{{ row.accountName || '-' }} {{ row.accountNo || '' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="100">
          <template #default="{ row }">
            <el-tag :type="row.status === 'success' ? 'success' : row.status === 'failed' ? 'danger' : 'warning'" size="small">
              {{ row.statusName || row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="佣金" min-width="90" align="right">
          <template #default="{ row }">{{ formatCnyYuan(row.commission) }}</template>
        </el-table-column>
        <el-table-column label="分配时间" prop="createdAt" min-width="160" />
        <el-table-column label="截止时间" prop="expireAt" min-width="160">
          <template #default="{ row }">{{ row.expireAt || '-' }}</template>
        </el-table-column>
        <el-table-column label="完成时间" prop="finishedAt" min-width="160">
          <template #default="{ row }">{{ row.finishedAt || '-' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="110" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.actions?.includes('confirm')"
              text
              type="primary"
              size="small"
              :loading="confirming === row.payOrderNo"
              @click="confirm(row)"
            >确认收款</el-button>
            <span v-else class="sub">—</span>
          </template>
        </el-table-column>
      </PageTable>
    </div>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'CodeMerchantOrders' })
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { codeMerchantPortalApi } from '@/api/codeMerchantPortal'
import type { CodeMerchantAccount, CodeMerchantOrder, CodeMerchantOrderQuery } from '@/types'
import { formatCnyYuan } from '@/utils/amountFormat'
import { dateRangeShortcuts, dateTimeDisplayFormat, dateTimeValueFormat, defaultDateRangeTime, normalizeRangeEnd, normalizeRangeStart } from '@/utils/date'

const loading = ref(false)
const list = ref<CodeMerchantOrder[]>([])
const total = ref(0)
const accounts = ref<CodeMerchantAccount[]>([])
const dateRange = ref<[string, string] | null>(null)
const confirming = ref('')
const query = reactive<CodeMerchantOrderQuery>({
  pageNumber: 1,
  pageSize: 20,
  payOrderNo: '',
  amount: undefined,
  status: '',
  codeAccountId: undefined,
})

watch(dateRange, (v) => {
  query.startAt = normalizeRangeStart(v?.[0])
  query.endAt = normalizeRangeEnd(v?.[1])
})

async function load() {
  loading.value = true
  try {
    const params = { ...query }
    if (params.amount == null) delete params.amount
    if (!params.payOrderNo) delete params.payOrderNo
    if (!params.status) delete params.status
    const res = await codeMerchantPortalApi.listOrders(params)
    list.value = res.records
    total.value = res.totalRow
  } finally {
    loading.value = false
  }
}

function onSearch() {
  query.pageNumber = 1
  load()
}
function onReset() {
  query.payOrderNo = ''
  query.amount = undefined
  query.status = ''
  query.codeAccountId = undefined
  dateRange.value = null
  query.startAt = undefined
  query.endAt = undefined
  onSearch()
}
function onPageChange(page: number, size: number) {
  query.pageNumber = page
  query.pageSize = size
  load()
}

async function confirm(row: CodeMerchantOrder) {
  try {
    await ElMessageBox.confirm(
      `确认已收到 ${formatCnyYuan(row.amount)}（付款人 ${row.payerRealName || '-'}）？确认后押金将扣减订单金额，并按费率返还佣金。`,
      '确认收款',
      { type: 'warning', confirmButtonText: '确认收款', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  confirming.value = row.payOrderNo
  try {
    await codeMerchantPortalApi.confirmOrder(row.payOrderNo)
    ElMessage.success('已确认收款')
    load()
  } finally {
    confirming.value = ''
  }
}

onMounted(async () => {
  accounts.value = await codeMerchantPortalApi.listAccounts().catch(() => [])
  load()
})
</script>

<style scoped>
.sub { color: #334155; font-size: 12px; }
</style>
