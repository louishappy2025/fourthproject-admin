<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>预付借款</h2>
      <el-button v-if="canSubmit" type="primary" :icon="Plus" @click="openApply">提交借款</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="平台单号">
        <el-input v-model="query.platformOrderNo" placeholder="模糊搜索" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="商户类型">
        <el-select v-model="query.merchantType" placeholder="全部" clearable style="width: 110px">
          <el-option label="代收" value="pay" />
          <el-option label="代付" value="withdraw" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 140px">
          <el-option v-for="(label, code) in STATUS_MAP" :key="code" :label="label" :value="code" />
        </el-select>
      </el-form-item>
      <el-form-item label="创建时间">
        <el-date-picker
          v-model="dateRange"
          type="datetimerange"
          :shortcuts="dateRangeShortcuts"
          range-separator="至"
          start-placeholder="开始"
          end-placeholder="结束"
          style="width: 360px"
          value-format="YYYY-MM-DDTHH:mm:ss"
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
        <el-table-column label="类型" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.merchantType === 'pay' ? 'primary' : 'success'" size="small">
              {{ row.merchantType === 'pay' ? '代收' : '代付' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="USDT" min-width="100" align="right">
          <template #default="{ row }">{{ formatBackendUsdt(row.usdtAmount) }}</template>
        </el-table-column>
        <el-table-column min-width="100" align="right">
          <template #header>
            <span>实际汇率</span>
            <el-tooltip content="已含所有上浮，为商户实际成交汇率" placement="top">
              <el-icon style="margin-left: 4px; vertical-align: middle; color: #94a3b8"><QuestionFilled /></el-icon>
            </el-tooltip>
          </template>
          <template #default="{ row }">{{ row.effectiveRate?.toFixed(4) ?? '-' }}</template>
        </el-table-column>
        <el-table-column label="到账 CNY" min-width="100" align="right">
          <template #default="{ row }">
            <span v-if="row.cnyAmount != null" class="amount-green">¥{{ row.cnyAmount.toFixed(2) }}</span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="120" align="center">
          <template #default="{ row }">
            <el-tag :type="statusTagType(row.status)" size="small">{{ statusLabel(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
      </PageTable>
    </div>

    <el-dialog v-model="applyVisible" title="提交借款申请" width="460px" destroy-on-close>
      <el-form ref="applyFormRef" :model="applyForm" :rules="applyRules" label-width="110px">
        <el-form-item label="借款账户" prop="merchantType">
          <el-select v-model="applyForm.merchantType" style="width: 100%">
            <el-option v-if="self?.payMerchantId" label="代收" value="pay" />
            <el-option v-if="self?.withdrawMerchantId" label="代付" value="withdraw" />
          </el-select>
        </el-form-item>
        <el-form-item label="填写方式">
          <el-radio-group v-model="applyMode">
            <el-radio value="usdt">USDT 数量</el-radio>
            <el-radio value="cny">期望到账 CNY</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="applyMode === 'usdt'" label="USDT 数量" prop="usdtAmount">
          <el-input v-model="applyForm.usdtAmount" placeholder="如 100" />
        </el-form-item>
        <el-form-item v-else label="期望 CNY" prop="cnyAmount">
          <el-input v-model="applyForm.cnyAmount" placeholder="如 710" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="applyForm.note" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="applyVisible = false">取消</el-button>
        <el-button type="primary" :loading="applySaving" @click="submitApply">提交</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed, watch } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { Plus, QuestionFilled } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { merchantPortalApi } from '@/api/merchantPortal'
import { useAuthStore } from '@/stores/auth'
import { dateRangeShortcuts, toEndOfDay } from '@/utils/date'
import { parsePositiveDecimal, isMerchantType } from '@/utils/financeValidation'
import { formatBackendUsdt } from '@/utils/amountFormat'
import type { MerchantPrepayQuery, MerchantSelf, PrepayOrder } from '@/types'

const authStore = useAuthStore()
const canView = computed(() => authStore.hasPermission('merchant.prepay.view'))
const canSubmit = computed(() => authStore.hasPermission('merchant.prepay.submit'))

const STATUS_MAP: Record<string, string> = {
  pending_rate: '待设置汇率',
  pending_confirm: '待确认放款',
  completed: '已完成',
  cancelled: '已取消',
}

function statusLabel(s: string) { return STATUS_MAP[s] ?? s }
function statusTagType(s: string) {
  if (s === 'completed') return 'success'
  if (s === 'cancelled') return 'info'
  if (s === 'pending_confirm') return 'warning'
  return ''
}

const self = ref<MerchantSelf | null>(null)
const loading = ref(false)
const list = ref<PrepayOrder[]>([])
const total = ref(0)
const dateRange = ref<[string, string] | null>(null)
const query = reactive<MerchantPrepayQuery>({ pageNumber: 1, pageSize: 20 })

function buildParams(): MerchantPrepayQuery {
  const p: MerchantPrepayQuery = { ...query }
  if (!p.platformOrderNo) delete p.platformOrderNo
  if (!p.merchantType) delete p.merchantType
  if (!p.status) delete p.status
  if (dateRange.value?.[0] && dateRange.value?.[1]) {
    p.startAt = dateRange.value[0]
    p.endAt = toEndOfDay(dateRange.value[1])
  }
  return p
}

async function loadData() {
  if (!canView.value) return
  loading.value = true
  try {
    const res = await merchantPortalApi.getPrepayList(buildParams())
    list.value = res.records ?? []
    total.value = res.totalRow ?? 0
  } finally {
    loading.value = false
  }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() {
  Object.assign(query, { pageNumber: 1, pageSize: 20, platformOrderNo: '', merchantType: '', status: '' })
  dateRange.value = null
  loadData()
}
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

const applyVisible = ref(false)
const applySaving = ref(false)
const applyMode = ref<'usdt' | 'cny'>('usdt')
const applyFormRef = ref<FormInstance>()
const applyForm = reactive({ merchantType: 'pay' as 'pay' | 'withdraw', usdtAmount: '', cnyAmount: '', note: '' })

watch(applyMode, (mode) => {
  if (mode === 'usdt') applyForm.cnyAmount = ''
  else applyForm.usdtAmount = ''
  applyFormRef.value?.clearValidate(['usdtAmount', 'cnyAmount'])
})

const applyRules = computed<FormRules>(() => ({
  merchantType: [{
    required: true,
    validator: (_r, v: string, cb) => {
      if (!isMerchantType(v)) { cb(new Error('请选择借款账户')); return }
      if (v === 'pay' && !self.value?.payMerchantId) { cb(new Error('当前商户未绑定代收账户')); return }
      if (v === 'withdraw' && !self.value?.withdrawMerchantId) { cb(new Error('当前商户未绑定代付账户')); return }
      cb()
    },
    trigger: 'change',
  }],
  usdtAmount: applyMode.value === 'usdt' ? [{
    validator: (_r, v: string, cb) => {
      if (applyForm.cnyAmount.trim()) { cb(new Error('USDT 与 CNY 金额只能填写一项')); return }
      const r = parsePositiveDecimal(v ?? '', 'USDT 数量')
      cb(r.ok ? undefined : new Error(r.message))
    },
    trigger: 'blur',
  }] : [],
  cnyAmount: applyMode.value === 'cny' ? [{
    validator: (_r, v: string, cb) => {
      if (applyForm.usdtAmount.trim()) { cb(new Error('USDT 与 CNY 金额只能填写一项')); return }
      const r = parsePositiveDecimal(v ?? '', '期望 CNY 金额')
      cb(r.ok ? undefined : new Error(r.message))
    },
    trigger: 'blur',
  }] : [],
}))

function openApply() {
  if (!self.value?.payMerchantId && !self.value?.withdrawMerchantId) {
    ElMessage.warning('当前账号未绑定代收或代付商户')
    return
  }
  applyMode.value = 'usdt'
  const defaultType = self.value?.payMerchantId ? 'pay' : 'withdraw'
  Object.assign(applyForm, { merchantType: defaultType, usdtAmount: '', cnyAmount: '', note: '' })
  applyVisible.value = true
}

async function submitApply() {
  const valid = await applyFormRef.value?.validate().catch(() => false)
  if (!valid) return
  const amountField = applyMode.value === 'usdt' ? 'usdtAmount' : 'cnyAmount'
  const amountLabel = applyMode.value === 'usdt' ? 'USDT 数量' : '期望 CNY 金额'
  const parsed = parsePositiveDecimal(applyForm[amountField], amountLabel)
  if (!parsed.ok) {
    ElMessage.warning(parsed.message)
    return
  }
  applySaving.value = true
  try {
    const payload = {
      merchantType: applyForm.merchantType,
      note: applyForm.note.trim() || undefined,
      ...(applyMode.value === 'usdt'
        ? { usdtAmount: parsed.value }
        : { cnyAmount: parsed.value }),
    }
    await merchantPortalApi.createPrepay(payload)
    ElMessage.success('借款申请已提交，等待租户设置汇率')
    applyVisible.value = false
    loadData()
  } finally {
    applySaving.value = false
  }
}

onMounted(async () => {
  try {
    self.value = await merchantPortalApi.getSelf()
  } catch { /* ignore */ }
  loadData()
})
</script>

<style scoped>
.amount-green { color: #059669; font-weight: 600; }
</style>
