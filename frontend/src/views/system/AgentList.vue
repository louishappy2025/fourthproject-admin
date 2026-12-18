<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>代理管理</h2>
      <el-button v-if="canCreate" type="primary" :icon="Plus" @click="openForm(null)">新增代理</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="账号">
        <el-input v-model="query.account" placeholder="请输入" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 100px">
          <el-option label="启用" :value="1" />
          <el-option label="禁用" :value="0" />
        </el-select>
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="账号" prop="account" min-width="140" />
        <el-table-column label="余额" prop="balance" min-width="110" align="right">
          <template #default="{ row }"><span class="amount-blue">{{ formatCnyYuan(row.balance) }}</span></template>
        </el-table-column>
        <el-table-column label="佣金方式" min-width="90">
          <template #default="{ row }">{{ commissionModeLabel(row) }}</template>
        </el-table-column>
        <el-table-column label="代收佣金" min-width="140" align="right">
          <template #default="{ row }">{{ formatCommission(row.payRate, row.paySingleFee, row.commissionMode) }}</template>
        </el-table-column>
        <el-table-column label="代付佣金" min-width="140" align="right">
          <template #default="{ row }">{{ formatCommission(row.withdrawRate, row.withdrawSingleFee, row.commissionMode) }}</template>
        </el-table-column>
        <el-table-column label="U充值上浮" min-width="100" align="right">
          <template #default="{ row }">{{ row.usdtMarkup != null ? row.usdtMarkup : '-' }}</template>
        </el-table-column>
        <el-table-column label="状态" min-width="80" align="center">
          <template #default="{ row }">
            <el-switch v-if="canToggleStatus" v-model="row.status" :active-value="1" :inactive-value="0" @change="toggleStatus(row)" />
            <el-tag v-else :type="row.status ? 'success' : 'danger'" size="small">{{ row.status ? '启用' : '禁用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="备注" prop="remark" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="text-muted">{{ row.remark || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="200" fixed="right">
          <template #default="{ row }">
            <el-button v-if="canLoginWhitelist" text type="primary" size="small" @click="openLoginWhitelist(row)">登录白名单</el-button>
            <el-button v-if="canUpdate" text type="warning" size="small" @click="openForm(row)">编辑</el-button>
            <el-button v-if="canUpdate" text type="info" size="small" @click="openRemarkDialog(row)">备注</el-button>
            <el-button v-if="canDelete" text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
            <span v-if="!canLoginWhitelist && !canUpdate && !canDelete" class="text-muted">—</span>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑代理' : '新增代理'" width="560px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="120px">
        <el-form-item label="账号" prop="account">
          <el-input v-model="form.account" placeholder="请输入账号" :disabled="isEdit" />
        </el-form-item>
        <el-form-item :label="isEdit ? '新密码' : '密码'" :prop="isEdit ? undefined : 'password'">
          <el-input
            v-model="form.password"
            type="password"
            :placeholder="isEdit ? '不修改请留空' : '请输入初始密码'"
            show-password
            clearable
          />
        </el-form-item>
        <el-form-item label="余额">
          <el-input-number v-model="form.balance" :min="0" :precision="2" style="width: 100%" />
        </el-form-item>
        <el-form-item label="佣金方式">
          <el-radio-group v-model="form.commissionMode" @change="onCommissionModeChange">
            <el-radio value="point">按点数</el-radio>
            <el-radio value="percent">按比例</el-radio>
          </el-radio-group>
          <p class="form-hint">按点数：佣金 = 订单金额 × 费率。按比例：佣金 = 商户手续费 × 比例 + 代理单笔费。切换方式后请重新填写下面的数值，商户实际扣费不变。</p>
        </el-form-item>
        <el-form-item :label="percentMode ? '代收比例' : '代收费率'">
          <div class="rate-input">
            <el-input-number
              v-model="payRatePct"
              :min="0"
              :max="99.99"
              :step="0.01"
              :precision="2"
              :placeholder="percentMode ? '如 20 表示 20%' : '如 0.3 表示 0.3%'"
              style="width: 100%"
            />
            <span class="rate-suffix">%</span>
          </div>
          <p v-if="percentMode" class="form-hint">抽取商户代收手续费的比例，如 20 表示 20%，须小于 100%。不校验名下商户费率。</p>
          <p v-else class="form-hint">按百分比填写，如 0.3 表示 0.3%，须小于 100%。新费率不能高于名下商户的最低产品费率。</p>
        </el-form-item>
        <el-form-item v-if="percentMode" label="代收单笔费">
          <el-input-number v-model="form.paySingleFee" :min="0" :precision="2" style="width: 100%" />
          <p class="form-hint">须大于等于 0，且小于名下每个商户的代收单笔费。名下有商户单笔费为 0 时只能填 0。</p>
        </el-form-item>
        <el-form-item :label="percentMode ? '代付比例' : '代付费率'">
          <div class="rate-input">
            <el-input-number
              v-model="withdrawRatePct"
              :min="0"
              :max="99.99"
              :step="0.01"
              :precision="2"
              :placeholder="percentMode ? '如 20 表示 20%' : '如 0.4 表示 0.4%'"
              style="width: 100%"
            />
            <span class="rate-suffix">%</span>
          </div>
          <p v-if="percentMode" class="form-hint">抽取商户代付手续费的比例，如 20 表示 20%，须小于 100%。不校验名下商户费率。</p>
          <p v-else class="form-hint">按百分比填写，如 0.4 表示 0.4%，须小于 100%。新费率不能高于名下商户的最低产品费率。</p>
        </el-form-item>
        <el-form-item v-if="percentMode" label="代付单笔费">
          <el-input-number v-model="form.withdrawSingleFee" :min="0" :precision="2" style="width: 100%" />
          <p class="form-hint">须大于等于 0，且小于名下每个商户的代付单笔费。名下有商户单笔费为 0 时只能填 0。</p>
        </el-form-item>
        <el-form-item label="U充值上浮">
          <el-input-number v-model="form.usdtMarkup" :min="0" :step="0.01" :precision="2" style="width: 100%" :placeholder="`如 0.20 ${moneyUnit()}/USDT`" />
          <div class="form-hint">在商户 U 充值上浮之上的代理加价，差值即代理利润</div>
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="form.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="禁用" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="选填" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>

    <!-- 备注弹窗 -->
    <el-dialog v-model="remarkDialogVisible" title="修改备注" width="400px" :close-on-click-modal="false">
      <el-form label-width="60px">
        <el-form-item label="备注">
          <el-input v-model="remarkText" type="textarea" :rows="3" placeholder="留空则清空备注" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="remarkDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="remarkSaving" @click="handleSaveRemark">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { agentApi } from '@/api/system'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import { moneyUnit } from '@/utils/settlement'
import type { Agent, AgentForm, AgentQuery } from '@/types'
import { formatCnyYuan } from '@/utils/amountFormat'
import { pctInputToRate, rateToPctInput } from '@/utils/payMerchantRate'
import { rejectLongPassword } from '@/utils/password'

const authStore = useAuthStore()
const router = useRouter()
const { canWrite } = useTenantBusinessWrite()

const canCreate = computed(() => canWrite.value && authStore.hasPermission('system.agent.create'))
const canUpdate = computed(() => canWrite.value && authStore.hasPermission('system.agent.update'))
const canDelete = computed(() => canWrite.value && authStore.hasPermission('system.agent.delete'))
const canToggleStatus = computed(() => canWrite.value && authStore.hasPermission('system.agent.toggle_status'))
const canLoginWhitelist = computed(() =>
  authStore.hasPermission('system.login_whitelist.view') || authStore.hasPermission('system.login_whitelist.manage'),
)

function openLoginWhitelist(row: Agent) {
  router.push({
    path: '/security/login-whitelists',
    query: { scopeType: 'agent', scopeKey: String(row.id) },
  })
}

const list = ref<Agent[]>([])
const total = ref(0)
const loading = ref(false)
const dialogVisible = ref(false)
const saving = ref(false)
const remarkDialogVisible = ref(false)
const remarkSaving = ref(false)
const remarkTargetId = ref(0)
const remarkText = ref('')
const isEdit = ref(false)
const editId = ref(0)
const formRef = ref<FormInstance>()
const query = reactive<AgentQuery>({ pageNumber: 1, pageSize: 20 })
const form = reactive({
  account: '',
  password: '',
  balance: 0,
  commissionMode: 'point' as 'point' | 'percent',
  payRate: undefined as number | undefined,
  withdrawRate: undefined as number | undefined,
  paySingleFee: 0,
  withdrawSingleFee: 0,
  usdtMarkup: undefined as number | undefined,
  status: 1,
  remark: '',
})
const modeTouched = ref(false)
const percentMode = computed(() => form.commissionMode === 'percent')
const rules: FormRules = {
  account: [{ required: true, message: '请输入账号' }],
  password: [
    { required: true, message: '请输入密码' },
    { validator: (_rule, value, callback) => { if (!rejectLongPassword(value, callback)) callback() } },
  ],
}

const payRatePct = computed({
  get: () => rateToPctInput(form.payRate),
  set: (v: number | undefined | null) => {
    form.payRate = pctInputToRate(v) ?? undefined
  },
})
const withdrawRatePct = computed({
  get: () => rateToPctInput(form.withdrawRate),
  set: (v: number | undefined | null) => {
    form.withdrawRate = pctInputToRate(v) ?? undefined
  },
})

function formatRate(rate?: number | null) {
  if (rate == null) return '-'
  return `${(rate * 100).toFixed(2)}%`
}

function commissionModeLabel(row: Agent) {
  if (row.commissionModeName) return row.commissionModeName
  return row.commissionMode === 'percent' ? '按比例' : '按点数'
}

function formatCommission(rate?: number | null, singleFee?: number | null, mode?: string | null) {
  const rateText = formatRate(rate)
  if (mode !== 'percent' || singleFee == null || singleFee <= 0) return rateText
  return `${rateText} + ${formatCnyYuan(singleFee)}`
}

function shareError(rate?: number) {
  if (rate == null) return null
  if (rate < 0 || rate >= 1) {
    return percentMode.value
      ? '代理比例须大于等于 0 且小于 100%（如 20 表示 20%）'
      : '费率须大于等于 0 且小于 100%（如 0.3 表示 0.3%）'
  }
  return null
}

function onCommissionModeChange() {
  modeTouched.value = true
  form.payRate = undefined
  form.withdrawRate = undefined
}

async function loadData() {
  loading.value = true
  try {
    const res = await agentApi.getList(query)
    list.value = res.records
    total.value = res.totalRow
  } finally { loading.value = false }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() { Object.assign(query, { pageNumber: 1, pageSize: 20, account: '', status: undefined }); loadData() }
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

function openForm(row: Agent | null) {
  isEdit.value = !!row
  if (row) {
    editId.value = row.id
    modeTouched.value = false
    Object.assign(form, {
      account: row.account,
      password: '',
      balance: row.balance,
      commissionMode: row.commissionMode === 'percent' ? 'percent' : 'point',
      payRate: row.payRate ?? undefined,
      withdrawRate: row.withdrawRate ?? undefined,
      paySingleFee: row.paySingleFee ?? 0,
      withdrawSingleFee: row.withdrawSingleFee ?? 0,
      usdtMarkup: row.usdtMarkup ?? undefined,
      status: row.status,
      remark: row.remark ?? '',
    })
  } else {
    editId.value = 0
    modeTouched.value = false
    Object.assign(form, {
      account: '',
      password: '',
      balance: 0,
      commissionMode: 'point',
      payRate: undefined,
      withdrawRate: undefined,
      paySingleFee: 0,
      withdrawSingleFee: 0,
      usdtMarkup: undefined,
      status: 1,
      remark: '',
    })
  }
  dialogVisible.value = true
}

function buildPayload(): AgentForm {
  const payload: AgentForm = {
    account: form.account,
    balance: form.balance,
    status: form.status,
  }
  payload.commissionMode = form.commissionMode
  if (form.password) payload.password = form.password
  if (form.payRate != null) payload.payRate = form.payRate
  if (form.withdrawRate != null) payload.withdrawRate = form.withdrawRate
  if (form.commissionMode === 'percent') {
    payload.paySingleFee = form.paySingleFee ?? 0
    payload.withdrawSingleFee = form.withdrawSingleFee ?? 0
  }
  if (form.usdtMarkup != null) payload.usdtMarkup = form.usdtMarkup
  if (form.remark != null) payload.remark = form.remark || null
  return payload
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  if (modeTouched.value && (form.payRate == null || form.withdrawRate == null)) {
    ElMessage.warning(percentMode.value ? '切换佣金方式后请重新填写代收比例和代付比例' : '切换佣金方式后请重新填写代收费率和代付费率')
    return
  }
  const rateError = shareError(form.payRate) || shareError(form.withdrawRate)
  if ((form.payRate != null || form.withdrawRate != null) && rateError) {
    ElMessage.warning(rateError)
    return
  }
  if (percentMode.value && ((form.paySingleFee ?? 0) < 0 || (form.withdrawSingleFee ?? 0) < 0)) {
    ElMessage.warning('代理单笔费不能为负数')
    return
  }
  saving.value = true
  try {
    const payload = buildPayload()
    if (isEdit.value && editId.value) {
      await agentApi.update(editId.value, payload)
    } else {
      await agentApi.create(payload)
    }
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } finally { saving.value = false }
}

async function toggleStatus(row: Agent) {
  await agentApi.updateStatus(row.id, { status: row.status })
  ElMessage.success('状态已更新')
}

async function handleDelete(row: Agent) {
  await ElMessageBox.confirm(`确认删除代理「${row.account}」？`, '删除确认', { type: 'warning' })
  await agentApi.delete(row.id)
  ElMessage.success('删除成功')
  loadData()
}

function openRemarkDialog(row: Agent) {
  remarkTargetId.value = row.id
  remarkText.value = row.remark ?? ''
  remarkDialogVisible.value = true
}

async function handleSaveRemark() {
  remarkSaving.value = true
  try {
    await agentApi.updateRemark(remarkTargetId.value, remarkText.value || null)
    ElMessage.success('备注已更新')
    remarkDialogVisible.value = false
    loadData()
  } finally {
    remarkSaving.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.amount-blue { color: #60a5fa; font-weight: 600; }
.text-muted { color: #334155; font-size: 13px; }
.form-hint { font-size: 12px; color: #334155; margin-top: 6px; line-height: 1.4; }
.rate-input { display: flex; align-items: center; gap: 8px; width: 100%; }
.rate-suffix { color: #334155; font-size: 13px; flex-shrink: 0; }
</style>
