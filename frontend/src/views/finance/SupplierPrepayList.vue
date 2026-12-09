<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>供应商预付</h2>
      <el-button v-if="canManage" type="primary" :icon="Plus" @click="openCreate">手动录入</el-button>
    </div>
    <p class="page-hint">
      记录平台向代收/代付供应商的预付款与还款。Bot 群命令会自动写入；后台也可手动录入。取消仅改状态，不回滚余额。
    </p>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="平台单号">
        <el-input v-model="query.platformOrderNo" placeholder="模糊搜索 SP*" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="供应商">
        <el-input v-model="query.supplierName" placeholder="模糊搜索" clearable style="width: 140px" />
      </el-form-item>
      <el-form-item label="供应商类型">
        <el-select v-model="query.supplierType" placeholder="全部" clearable style="width: 110px">
          <el-option label="代收" value="pay" />
          <el-option label="代付" value="withdraw" />
        </el-select>
      </el-form-item>
      <el-form-item label="类型">
        <el-select v-model="query.orderType" placeholder="全部" clearable style="width: 110px">
          <el-option label="借预付" value="borrow" />
          <el-option label="还预付" value="repay" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 110px">
          <el-option v-for="s in SUPPLIER_PREPAY_STATUSES" :key="s" :label="prepayStatusLabel(s)" :value="s" />
        </el-select>
      </el-form-item>
      <el-form-item label="创建时间">
        <el-date-picker
          v-model="dateRange"
          type="datetimerange"
          :shortcuts="dateRangeShortcuts"
          :default-time="defaultDateRangeTime"
          :format="dateTimeDisplayFormat"
          range-separator="至"
          start-placeholder="开始"
          end-placeholder="结束"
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
        <el-table-column label="平台单号" prop="platformOrderNo" min-width="180" show-overflow-tooltip />
        <el-table-column label="供应商" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">
            <el-tag :type="row.supplierType === 'pay' ? 'primary' : 'success'" size="small">
              {{ row.supplierType === 'pay' ? '代收' : '代付' }}
            </el-tag>
            {{ row.supplierName }}
          </template>
        </el-table-column>
        <el-table-column label="类型" width="88" align="center">
          <template #default="{ row }">{{ supplierPrepayOrderTypeLabel(row.orderType) }}</template>
        </el-table-column>
        <el-table-column label="USDT" min-width="100" align="right">
          <template #default="{ row }">{{ displayPrepayUsdt(row.usdtAmount) }}</template>
        </el-table-column>
        <el-table-column label="汇率" min-width="90" align="right">
          <template #default="{ row }">{{ displayPrepayRate(row.effectiveRate) }}</template>
        </el-table-column>
        <el-table-column :label="moneyUnit()" min-width="110" align="right">
          <template #default="{ row }">
            <span :class="row.orderType === 'repay' ? 'amount-warn' : 'amount-green'">
              {{ displayPrepayCny(row.cnyAmount) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="88" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 'completed' ? 'success' : 'info'" size="small">
              {{ prepayStatusLabel(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="来源" width="88" align="center">
          <template #default="{ row }">{{ supplierPrepayCreatedByLabel(row.createdBy) }}</template>
        </el-table-column>
        <el-table-column label="操作人" min-width="110" show-overflow-tooltip>
          <template #default="{ row }">{{ row.operatorUsername || '—' }}</template>
        </el-table-column>
        <el-table-column label="备注" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.note || '—' }}</template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column v-if="canManage" label="操作" width="88" fixed="right" align="center">
          <template #default="{ row }">
            <el-button
              v-if="canCancelSupplierPrepay(row.status)"
              text
              type="danger"
              size="small"
              @click="handleCancel(row)"
            >
              取消
            </el-button>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="createVisible" title="手动录入供应商预付" width="480px" destroy-on-close>
      <el-form ref="createFormRef" :model="createForm" :rules="createRules" label-width="108px">
        <el-form-item label="供应商类型" prop="supplierType">
          <el-select v-model="createForm.supplierType" style="width: 100%" @change="onSupplierTypeChange">
            <el-option label="代收供应商" value="pay" />
            <el-option label="代付供应商" value="withdraw" />
          </el-select>
        </el-form-item>
        <el-form-item label="供应商" prop="supplierName">
          <el-select
            v-model="createForm.supplierName"
            filterable
            allow-create
            default-first-option
            placeholder="请选择（须与系统名称完全一致）"
            style="width: 100%"
            :loading="supplierLoading"
          >
            <el-option
              v-for="s in supplierOptions"
              :key="s.id"
              :label="s.supplierName"
              :value="s.supplierName"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="类型" prop="orderType">
          <el-select v-model="createForm.orderType" style="width: 100%">
            <el-option label="借预付（下发）" value="borrow" />
            <el-option label="还预付（回款）" value="repay" />
          </el-select>
        </el-form-item>
        <el-form-item label="人民币金额" prop="cnyAmount">
          <el-input v-model="createForm.cnyAmount" placeholder="必填，须大于 0">
            <template #prefix>{{ moneyAdornment() }}</template>
          </el-input>
        </el-form-item>
        <el-form-item label="USDT 数量">
          <el-input v-model="createForm.usdtAmount" placeholder="可选" @input="onUsdtOrRateInput" />
        </el-form-item>
        <el-form-item label="汇率">
          <el-input v-model="createForm.effectiveRate" placeholder="可选" @input="onUsdtOrRateInput" />
        </el-form-item>
        <p class="calc-hint">填写 USDT 与汇率后，将按乘积预填人民币金额（可再改）</p>
        <el-form-item label="备注">
          <el-input v-model="createForm.note" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="createSaving" @click="submitCreate">创建</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { prepayApi } from '@/api/prepay'
import { paySupplierApi, withdrawSupplierApi } from '@/api/supplier'
import { useAuthStore } from '@/stores/auth'
import {
  dateTimeValueFormat,
  dateTimeDisplayFormat,
  normalizeRangeStart,
  normalizeRangeEnd,
  dateRangeShortcuts,
  defaultDateRangeTime,
} from '@/utils/date'
import {
  parsePositiveDecimal,
  prepayStatusLabel,
  displayPrepayCny,
  displayPrepayUsdt,
  displayPrepayRate,
  SUPPLIER_PREPAY_STATUSES,
  supplierPrepayOrderTypeLabel,
  supplierPrepayCreatedByLabel,
  canCancelSupplierPrepay,
} from '@/utils/financeValidation'
import { moneyAdornment, moneyUnit } from '@/utils/settlement'
import { calcCnyFromUsdt } from '@/utils/usdtAmountCalc'
import type { SupplierOption, SupplierPrepayOrder, SupplierPrepayQuery, SupplierPrepayCreateReq } from '@/types'

const authStore = useAuthStore()
const canManage = computed(() => !authStore.isSuperAdmin && authStore.hasPermission('finance.supplier_prepay.manage'))

const loading = ref(false)
const list = ref<SupplierPrepayOrder[]>([])
const total = ref(0)
const dateRange = ref<[string, string] | null>(null)
const query = reactive<SupplierPrepayQuery>({ pageNumber: 1, pageSize: 20 })

function buildParams(): SupplierPrepayQuery {
  const p: SupplierPrepayQuery = { ...query }
  if (!p.platformOrderNo) delete p.platformOrderNo
  if (!p.supplierName) delete p.supplierName
  if (!p.supplierType) delete p.supplierType
  if (!p.orderType) delete p.orderType
  if (!p.status) delete p.status
  if (dateRange.value?.[0] && dateRange.value?.[1]) {
    p.startAt = normalizeRangeStart(dateRange.value[0])
    p.endAt = normalizeRangeEnd(dateRange.value[1])
  }
  return p
}

function validateListDateRange(): boolean {
  if (!dateRange.value) return true
  if (!dateRange.value[0] || !dateRange.value[1]) {
    ElMessage.warning('请同时选择开始与结束时间')
    return false
  }
  const startAt = normalizeRangeStart(dateRange.value[0])!
  const endAt = normalizeRangeEnd(dateRange.value[1])!
  if (startAt > endAt) {
    ElMessage.warning('开始时间不能晚于结束时间')
    return false
  }
  return true
}

async function loadData() {
  if (!validateListDateRange()) return
  loading.value = true
  try {
    const res = await prepayApi.getSupplierList(buildParams())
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
    platformOrderNo: undefined,
    supplierName: undefined,
    supplierType: undefined,
    orderType: undefined,
    status: undefined,
    startAt: undefined,
    endAt: undefined,
  })
  dateRange.value = null
  loadData()
}

function onPageChange(p: number, s: number) {
  query.pageNumber = p
  query.pageSize = s
  loadData()
}

async function handleCancel(row: SupplierPrepayOrder) {
  if (!canCancelSupplierPrepay(row.status)) return
  const { value } = await ElMessageBox.prompt(
    '取消不回滚余额，仅将记录标为已取消。可填写原因。',
    `取消 ${row.platformOrderNo}`,
    {
      inputPlaceholder: '取消原因（可选）',
      confirmButtonText: '确认取消',
      cancelButtonText: '返回',
    },
  ).catch(() => ({ value: null }))
  if (value === null) return
  await prepayApi.cancelSupplier(row.platformOrderNo, value ? { note: String(value) } : undefined)
  ElMessage.success('已取消')
  loadData()
}

const createVisible = ref(false)
const createSaving = ref(false)
const createFormRef = ref<FormInstance>()
const supplierLoading = ref(false)
const supplierOptions = ref<SupplierOption[]>([])
const createForm = reactive({
  supplierType: 'pay' as 'pay' | 'withdraw',
  supplierName: '',
  orderType: 'borrow' as 'borrow' | 'repay',
  cnyAmount: '',
  usdtAmount: '',
  effectiveRate: '',
  note: '',
})

function positiveDecimalRule(label: string) {
  return (_rule: unknown, value: string, callback: (err?: Error) => void) => {
    const r = parsePositiveDecimal(value ?? '', label)
    if (!r.ok) callback(new Error(r.message))
    else callback()
  }
}

const createRules: FormRules = {
  supplierType: [{ required: true, message: '请选择供应商类型', trigger: 'change' }],
  supplierName: [{ required: true, message: '请选择供应商', trigger: 'change' }],
  orderType: [{ required: true, message: '请选择类型', trigger: 'change' }],
  cnyAmount: [{ required: true, validator: positiveDecimalRule('人民币金额'), trigger: 'blur' }],
}

async function loadSupplierOptions() {
  supplierLoading.value = true
  try {
    const api = createForm.supplierType === 'pay' ? paySupplierApi : withdrawSupplierApi
    supplierOptions.value = await api.getOptions({ includeDisabled: true }) || []
  } finally {
    supplierLoading.value = false
  }
}

function onSupplierTypeChange() {
  createForm.supplierName = ''
  loadSupplierOptions()
}

function onUsdtOrRateInput() {
  const cny = calcCnyFromUsdt(createForm.usdtAmount, createForm.effectiveRate)
  if (cny) createForm.cnyAmount = cny
}

function openCreate() {
  Object.assign(createForm, {
    supplierType: 'pay',
    supplierName: '',
    orderType: 'borrow',
    cnyAmount: '',
    usdtAmount: '',
    effectiveRate: '',
    note: '',
  })
  createVisible.value = true
  loadSupplierOptions()
}

async function submitCreate() {
  await createFormRef.value?.validate()
  const cny = parsePositiveDecimal(createForm.cnyAmount, '人民币金额')
  if (!cny.ok) {
    ElMessage.warning(cny.message)
    return
  }
  const payload: SupplierPrepayCreateReq = {
    supplierType: createForm.supplierType,
    supplierName: createForm.supplierName,
    orderType: createForm.orderType,
    cnyAmount: Number(cny.value),
  }
  const usdtRaw = createForm.usdtAmount.trim()
  if (usdtRaw) {
    const usdt = parsePositiveDecimal(usdtRaw, 'USDT 数量')
    if (!usdt.ok) {
      ElMessage.warning(usdt.message)
      return
    }
    payload.usdtAmount = Number(usdt.value)
  }
  const rateRaw = createForm.effectiveRate.trim()
  if (rateRaw) {
    const rate = parsePositiveDecimal(rateRaw, '汇率')
    if (!rate.ok) {
      ElMessage.warning(rate.message)
      return
    }
    payload.effectiveRate = Number(rate.value)
  }
  if (createForm.note.trim()) payload.note = createForm.note.trim()

  createSaving.value = true
  try {
    await prepayApi.createSupplier(payload)
    ElMessage.success('录入成功')
    createVisible.value = false
    loadData()
  } finally {
    createSaving.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.page-hint { margin: 0 0 12px; font-size: 13px; color: #334155; line-height: 1.5; }
.calc-hint { margin: -4px 0 12px 108px; font-size: 12px; color: #334155; }
.amount-green { color: #10b981; font-weight: 600; }
.amount-warn { color: #d97706; font-weight: 600; }
.text-muted { color: #334155; font-size: 12px; }
</style>
