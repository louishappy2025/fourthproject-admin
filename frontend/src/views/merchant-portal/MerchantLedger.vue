<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>资金流水</h2>
    </div>

    <div class="toolbar-card">
      <el-form :model="query" inline>
        <el-form-item label="方向">
          <el-select v-model="query.side" placeholder="全部" clearable style="width: 110px">
            <el-option label="代收" value="pay" />
            <el-option label="代付" value="withdraw" />
          </el-select>
        </el-form-item>
        <el-form-item label="业务类型">
          <el-select v-model="query.bizType" placeholder="全部" clearable style="width: 160px">
            <el-option label="代收入账" value="pay_credit" />
            <el-option label="代付扣款" value="withdraw_deduct" />
            <el-option label="代付退款" value="withdraw_refund" />
            <el-option label="人工调账" value="manual_adjust" />
            <el-option label="充值" value="prepay" />
          </el-select>
        </el-form-item>
        <el-form-item label="业务单号">
          <el-input v-model="query.bizRef" placeholder="请输入" clearable style="width: 180px" />
        </el-form-item>
        <el-form-item label="时间">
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
        <el-table-column label="ID" prop="id" width="80" />
        <el-table-column label="账户类型" prop="ownerType" min-width="120" align="center">
          <template #default="{ row }">
            <el-tag :type="row.ownerType === 'pay_merchant' ? 'primary' : 'success'" size="small">
              {{ row.ownerType === 'pay_merchant' ? '代收' : '代付' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="流向" prop="flowType" min-width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="isCredit(row.flowType) ? 'success' : 'danger'" size="small">
              {{ isCredit(row.flowType) ? '入账' : '出账' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="变动金额" min-width="120" align="right">
          <template #default="{ row }">
            <span :class="isCredit(row.flowType) ? 'amount-green' : 'amount-red'">
              {{ isCredit(row.flowType) ? '+' : '-' }}{{ Math.abs(row.amountChange).toFixed(2) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="变动前余额" prop="amountBefore" min-width="120" align="right">
          <template #default="{ row }">{{ row.amountBefore?.toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="变动后余额" prop="amountAfter" min-width="120" align="right">
          <template #default="{ row }">{{ row.amountAfter?.toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="业务类型" prop="bizType" min-width="120">
          <template #default="{ row }">{{ bizTypeLabel(row.bizType) }}</template>
        </el-table-column>
        <el-table-column label="业务单号" prop="bizRef" min-width="160" show-overflow-tooltip />
        <el-table-column label="操作时间" prop="operatedAt" min-width="160" />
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
import type { MerchantLedgerEntry, MerchantLedgerQuery } from '@/types'

const loading = ref(false)
const list = ref<MerchantLedgerEntry[]>([])
const total = ref(0)
const dateRange = ref<[string, string] | null>(null)

const query = reactive<MerchantLedgerQuery>({
  pageNumber: 1,
  pageSize: 20,
  side: '',
  bizType: '',
  bizRef: '',
})

const bizTypeMap: Record<string, string> = {
  pay_credit: '代收入账',
  withdraw_deduct: '代付扣款',
  withdraw_refund: '代付退款',
  manual_adjust: '人工调账',
  prepay: '充值',
}

function bizTypeLabel(t: string) { return bizTypeMap[t] ?? t }

function isCredit(flowType: string) {
  // 兼容历史数据：manual_adjust 可能出现 in/out（等同 credit/debit）
  return flowType === 'credit' || flowType === 'in'
}

async function loadData() {
  loading.value = true
  try {
    const params: MerchantLedgerQuery = {
      ...query,
      startAt: dateRange.value?.[0],
      endAt: dateRange.value?.[1],
    }
    if (!params.side) delete params.side
    if (!params.bizType) delete params.bizType
    if (!params.bizRef) delete params.bizRef
    const res = await merchantPortalApi.getLedger(params)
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
  query.side = ''
  query.bizType = ''
  query.bizRef = ''
  dateRange.value = null
  query.pageNumber = 1
  loadData()
}

onMounted(loadData)
</script>

<style scoped>
.pagination-wrap {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.amount-green { color: #34d399; font-weight: 600; }
.amount-red { color: #f87171; font-weight: 600; }
</style>
