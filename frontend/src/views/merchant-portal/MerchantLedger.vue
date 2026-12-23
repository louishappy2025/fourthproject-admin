<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>资金流水</h2>
      <div class="page-title-bar-actions">
        <el-button v-if="canExport" :loading="exporting" @click="onExport">导出 Excel</el-button>
      </div>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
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
          <el-option label="预付借款" value="prepay_borrow" />
          <el-option label="借款冲正" value="prepay_borrow_reversal" />
          <el-option label="预付还款" value="prepay_repay" />
          <el-option :label="`还${moneyUnit()}冲正`" value="prepay_repay_cny_reversal" />
          <el-option label="U充值上分" value="usdt_recharge" />
        </el-select>
      </el-form-item>
      <el-form-item label="平台单号">
        <el-input v-model="query.bizRef" placeholder="请输入" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="商户单号">
        <el-input v-model="query.merchantOrderNo" placeholder="请输入" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="时间">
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

    <div class="table-card">
      <PageTable
        :data="list"
        :total="total"
        :loading="loading"
        :page="query.pageNumber"
        :size="query.pageSize"
        @page-change="onPageChange"
      >
        <el-table-column label="ID" prop="id" width="72" />
        <el-table-column label="账户类型" min-width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.ownerType === 'pay_merchant' ? 'primary' : 'success'" size="small">
              {{ row.ownerTypeName || (row.ownerType === 'pay_merchant' ? '代收商户' : '代付商户') }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="业务类型" min-width="130">
          <template #default="{ row }">{{ row.bizTypeName || bizTypeLabel(row.bizType) }}</template>
        </el-table-column>
        <el-table-column label="关联单号" min-width="200">
          <template #default="{ row }">
            <div v-if="row.bizRef || shouldShowLedgerMerchantLine(row)" class="order-nos">
              <span v-if="row.bizRef" class="order-no-sub">平台：{{ row.bizRef }}</span>
              <span v-if="shouldShowLedgerMerchantLine(row)" class="order-no-sub">商户：{{ row.merchantOrderNo || '-' }}</span>
            </div>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="流向" width="72" align="center">
          <template #default="{ row }">
            <el-tag :type="flowTypeTagType(row.flowType)" size="small">
              {{ flowTypeLabel(row.flowType, row.flowTypeName) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="变动金额" min-width="120" align="right">
          <template #default="{ row }">
            <span :class="displayAmountChangeClass(row)">{{ formatDisplayChange(row) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="变动前余额" min-width="115" align="right">
          <template #default="{ row }">{{ formatDisplayBefore(row) }}</template>
        </el-table-column>
        <el-table-column label="变动后余额" min-width="115" align="right">
          <template #default="{ row }">{{ formatDisplayAfter(row) }}</template>
        </el-table-column>
        <el-table-column label="备注" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ formatLedgerBizPayload(row) }}</template>
        </el-table-column>
        <el-table-column label="操作时间" prop="operatedAt" width="160" />
      </PageTable>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { ElMessage } from 'element-plus'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { merchantPortalApi } from '@/api/merchantPortal'
import { useAuthStore } from '@/stores/auth'
import { dateTimeValueFormat, dateTimeDisplayFormat, dateRangeShortcuts, defaultDateRangeTime, normalizeRangeStart, normalizeRangeEnd } from '@/utils/date'
import {
  flowTypeTagType,
  flowTypeLabel,
  displayAmountChangeClass,
  formatDisplayChange,
  formatDisplayBefore,
  formatDisplayAfter,
  shouldShowLedgerMerchantLine,
  formatLedgerBizPayload,
} from '@/utils/ledgerDisplay'
import { moneyUnit } from '@/utils/settlement'
import type { MerchantLedgerEntry, MerchantLedgerQuery } from '@/types'

const authStore = useAuthStore()
const canExport = computed(() => authStore.hasPermission('merchant.ledger.export'))

const loading = ref(false)
const exporting = ref(false)
const list = ref<MerchantLedgerEntry[]>([])
const total = ref(0)
const dateRange = ref<[string, string] | null>(null)

const query = reactive<MerchantLedgerQuery>({
  pageNumber: 1,
  pageSize: 20,
  side: '',
  bizType: '',
  bizRef: '',
  merchantOrderNo: '',
})

const bizTypeMap: Record<string, string> = {
  pay_credit: '代收入账',
  pay_income: '代收入账',
  withdraw_deduct: '代付扣款',
  withdraw_refund: '代付退款',
  manual_adjust: '人工调账',
  prepay_borrow: '预付借款',
  prepay_borrow_reversal: '借款冲正',
  prepay_repay: '预付还款',
  prepay_repay_cny_reversal: `还${moneyUnit()}冲正`,
  usdt_recharge: 'U充值上分',
  usdt_recharge_reverse: 'U充值取消冲正',
}

function bizTypeLabel(t: string) { return bizTypeMap[t] ?? t }

function buildListParams(): MerchantLedgerQuery {
  const params: MerchantLedgerQuery = {
    ...query,
    startAt: normalizeRangeStart(dateRange.value?.[0]),
    endAt: normalizeRangeEnd(dateRange.value?.[1]),
  }
  if (!params.side) delete params.side
  if (!params.bizType) delete params.bizType
  if (!params.bizRef) delete params.bizRef
  if (!params.merchantOrderNo) delete params.merchantOrderNo
  return params
}

async function onExport() {
  exporting.value = true
  try {
    await merchantPortalApi.exportLedger(buildListParams())
  } finally {
    exporting.value = false
  }
}

async function loadData() {
  loading.value = true
  try {
    const res = await merchantPortalApi.getLedger(buildListParams())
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
  query.merchantOrderNo = ''
  dateRange.value = null
  query.pageNumber = 1
  loadData()
}

function onPageChange(page: number, size: number) {
  query.pageNumber = page
  query.pageSize = size
  loadData()
}

onMounted(loadData)
</script>

<style scoped>
.amount-green { color: #059669; font-weight: 600; }
.amount-red { color: #dc2626; font-weight: 600; }
.amount-warn { color: #d97706; font-weight: 600; }
.amount-neutral { color: #334155; font-weight: 600; }
.sub-amount { font-size: 12px; margin-top: 2px; color: #334155; }
</style>
