<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>码商管理</h2>
      <el-button v-if="canCreate" type="primary" :icon="Plus" @click="openForm(null)">新增码商</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="账号">
        <el-input v-model="query.account" clearable placeholder="模糊搜索" style="width: 160px" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" clearable placeholder="全部" style="width: 100px">
          <el-option label="启用" :value="1" />
          <el-option label="禁用" :value="0" />
        </el-select>
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="账号" prop="account" min-width="120" />
        <el-table-column label="押金余额" min-width="110" align="right">
          <template #default="{ row }">{{ formatCnyYuan(row.balance) }}</template>
        </el-table-column>
        <el-table-column label="冻结" min-width="100" align="right">
          <template #default="{ row }">{{ formatCnyYuan(row.frozenAmount) }}</template>
        </el-table-column>
        <el-table-column label="可用" min-width="100" align="right">
          <template #default="{ row }">{{ formatCnyYuan(row.availableBalance) }}</template>
        </el-table-column>
        <el-table-column label="费率" min-width="80" align="right">
          <template #default="{ row }">{{ formatRate(row.rate) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-switch
              v-if="canToggle"
              :model-value="row.status"
              :active-value="1"
              :inactive-value="0"
              @change="(v: number | string | boolean) => toggleStatus(row, Number(v))"
            />
            <el-tag v-else :type="row.status ? 'success' : 'danger'" size="small">{{ row.statusName || (row.status ? '启用' : '禁用') }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="备注" prop="remark" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ row.remark || '-' }}</template>
        </el-table-column>
        <el-table-column label="收银台线路" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ lineLabel(row) }}</template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="360" fixed="right">
          <template #default="{ row }">
            <el-button v-if="canSetLine" text type="primary" size="small" @click="openLine(row)">设置线路</el-button>
            <el-button v-if="canLoginWhitelist" text type="primary" size="small" @click="openLoginWhitelist(row)">登录白名单</el-button>
            <el-button text type="primary" size="small" @click="openAccounts(row)">收款号</el-button>
            <el-button v-if="canUpdate" text type="warning" size="small" @click="openForm(row)">编辑</el-button>
            <el-button v-if="canAdjust" text type="success" size="small" @click="openAdjust(row)">加减款</el-button>
            <el-button v-if="canDelete" text type="danger" size="small" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="formVisible" :title="editing ? '编辑码商' : '新增码商'" width="480px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="账号" prop="account">
          <el-input v-model="form.account" :disabled="!!editing" maxlength="64" />
        </el-form-item>
        <el-form-item :label="editing ? '新密码' : '密码'" prop="password">
          <el-input v-model="form.password" type="password" show-password :placeholder="editing ? '不修改请留空' : '登录密码'" />
        </el-form-item>
        <el-form-item label="费率" prop="ratePct">
          <el-input-number v-model="form.ratePct" :min="0" :max="99.999" :precision="3" :value-on-clear="null" style="width: 180px" />
          <span class="hint">%</span>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" maxlength="200" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="adjustVisible" title="加减款" width="420px">
      <el-form label-width="90px">
        <el-form-item label="账号"><span>{{ adjustTarget?.account }}</span></el-form-item>
        <el-form-item label="可用余额"><span>{{ formatCnyYuan(adjustTarget?.availableBalance) }}</span></el-form-item>
        <el-form-item label="金额">
          <el-input-number v-model="adjustAmount" :precision="2" style="width: 180px" />
          <div class="hint">正数加款，负数减款。减款不能超过可用余额。</div>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="adjustRemark" maxlength="200" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="adjustVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitAdjust">确认</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="accountsVisible" :title="`${accountsOwner} 的收款号`" size="760px">
      <el-table :data="accounts" v-loading="accountsLoading">
        <el-table-column label="类型" min-width="100">
          <template #default="{ row }">{{ row.codeTypeName || row.paymentMethodName || '-' }}</template>
        </el-table-column>
        <el-table-column label="收款人" prop="accountName" min-width="100" />
        <el-table-column label="账号" min-width="140">
          <template #default="{ row }">{{ row.accountNo || '-' }}</template>
        </el-table-column>
        <el-table-column label="收款码" width="90">
          <template #default="{ row }">
            <el-button v-if="row.qrImageId" text type="primary" size="small" @click="previewQr(row.qrImageId)">查看</el-button>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="接单" width="90">
          <template #default="{ row }">{{ row.acceptStatusName || (row.acceptStatus ? '接单中' : '关闭') }}</template>
        </el-table-column>
        <el-table-column label="今日成功" min-width="120">
          <template #default="{ row }">{{ row.todaySuccessCount ?? 0 }} / {{ formatCnyYuan(row.todaySuccessAmount) }}</template>
        </el-table-column>
        <el-table-column v-if="canTestOrder" label="操作" width="100" fixed="right">
          <template #default="{ row }">
            <el-button text type="primary" size="small" @click="openTestOrder(row)">拉单测试</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-drawer>

    <el-dialog
      v-model="testVisible"
      :title="`拉单测试 — ${testAccount?.accountName || ''}`"
      width="520px"
      :close-on-click-modal="false"
    >
      <p class="test-hint">向名称为「测试商户」的代收商户下一笔测试单，并返回收银台链接。链接域名优先用该码商的收银台线路，没有则用系统收银台域名。不扣码商押金、不发佣金。打开链接即可看到收款信息，付款后由码商确认收款。</p>
      <el-form label-width="88px">
        <el-form-item label="测试金额">
          <el-input-number v-model="testAmount" :min="0.01" :precision="2" :step="1" style="width: 180px" />
          <p v-if="testAccount?.codeType === 'alipay_aa'" class="test-hint">这是 AA 收款号，测试金额须等于匹配金额{{ testAccount.aaMatchAmount != null ? ` ${formatCnyYuan(testAccount.aaMatchAmount)}` : '' }}。</p>
          <p v-else class="test-hint">默认 1 元，可修改。须大于 0，最多两位小数。</p>
        </el-form-item>
      </el-form>
      <div v-if="testResult" class="test-result">
        <div class="result-row"><span>平台单号</span><strong>{{ testResult.platformOrderNo }}</strong></div>
        <div class="result-row"><span>金额</span><strong>{{ formatCnyYuan(testResult.amount) }}</strong></div>
        <div class="result-row"><span>应转金额</span><strong>{{ formatCnyYuan(testResult.transferAmount) }}</strong></div>
        <div class="result-row"><span>过期时间</span><strong>{{ testResult.expireAt || '-' }}</strong></div>
        <div class="result-row result-link">
          <span>收银台链接</span>
          <a :href="testResult.cashierUrl" target="_blank" rel="noopener">{{ testResult.cashierUrl }}</a>
          <el-button text type="primary" size="small" @click="copyText(testResult.cashierUrl)">复制</el-button>
        </div>
      </div>
      <template #footer>
        <el-button @click="testVisible = false">关闭</el-button>
        <el-button type="primary" :loading="testSaving" @click="submitTestOrder">发起测试</el-button>
      </template>
    </el-dialog>

    <CashierLineAssignDialog
      v-model="lineVisible"
      title="设置收银台线路"
      :current-line-id="lineTarget?.cashierLineId"
      :current-line-name="lineTarget?.cashierLineId != null ? (lineName(lineTarget) || '已停用线路') : ''"
      hint="未设置或线路停用时，拉单测试链接使用系统收银台域名。正式订单的链接仍按代收商户的线路生成。"
      :saving="lineSaving"
      @confirm="saveLine"
    />

    <el-dialog v-model="qrVisible" title="收款码" width="360px" @closed="revokeQr">
      <img v-if="qrUrl" class="qr-preview" :src="qrUrl" alt="收款码">
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'CodeMerchants' })
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { cashierLineApi } from '@/api/cashierLine'
import { codeMerchantApi } from '@/api/codeMerchant'
import CashierLineAssignDialog from '@/components/merchant/CashierLineAssignDialog.vue'
import { useAuthStore } from '@/stores/auth'
import type { CashierLine, CodeAccountTestOrderResult, CodeMerchant, CodeMerchantAccount, CodeMerchantQuery } from '@/types'
import { formatCnyYuan } from '@/utils/amountFormat'
import { copyText } from '@/utils/clipboard'
import { pctInputToRate, rateToPctInput } from '@/utils/payMerchantRate'
import { rejectLongPassword } from '@/utils/password'

const authStore = useAuthStore()
const router = useRouter()
const canCreate = computed(() => authStore.hasPermission('system.code_merchant.create'))
const canUpdate = computed(() => authStore.hasPermission('system.code_merchant.update'))
const canToggle = computed(() => authStore.hasPermission('system.code_merchant.toggle_status'))
const canDelete = computed(() => authStore.hasPermission('system.code_merchant.delete'))
const canLoginWhitelist = computed(() =>
  authStore.hasPermission('system.login_whitelist.view') || authStore.hasPermission('system.login_whitelist.manage'),
)

function openLoginWhitelist(row: CodeMerchant) {
  router.push({
    path: '/security/login-whitelists',
    query: { scopeType: 'code_merchant', scopeKey: String(row.id) },
  })
}
const canAdjust = computed(() => authStore.hasPermission('system.code_merchant.adjust_balance'))
const canTestOrder = computed(() => authStore.hasPermission('system.code_merchant.test_order'))
const canSetLine = computed(() => authStore.hasPermission('pay.cashier_line.manage'))
const lineOptions = ref<CashierLine[]>([])
const lineVisible = ref(false)
const lineSaving = ref(false)
const lineTarget = ref<CodeMerchant | null>(null)

function lineName(row: CodeMerchant) {
  if (row.cashierLineId == null) return ''
  return lineOptions.value.find(line => line.id === row.cashierLineId)?.lineName || ''
}

function lineLabel(row: CodeMerchant) {
  if (row.cashierLineId == null) return '系统收银台域名'
  return lineName(row) || '已停用'
}

async function loadLineOptions() {
  try {
    lineOptions.value = await cashierLineApi.options() ?? []
  } catch {
    lineOptions.value = []
  }
}

function openLine(row: CodeMerchant) {
  lineTarget.value = row
  lineVisible.value = true
}

async function saveLine(lineId: number | null) {
  const row = lineTarget.value
  if (!row) return
  lineSaving.value = true
  try {
    await cashierLineApi.assignCodeMerchants(lineId, [row.id])
    row.cashierLineId = lineId
    ElMessage.success('线路已保存')
    lineVisible.value = false
    await loadLineOptions()
  } finally {
    lineSaving.value = false
  }
}

const loading = ref(false)
const saving = ref(false)
const list = ref<CodeMerchant[]>([])
const total = ref(0)
const query = reactive<CodeMerchantQuery>({ pageNumber: 1, pageSize: 20, account: '', status: undefined })

const formVisible = ref(false)
const editing = ref<CodeMerchant | null>(null)
const formRef = ref<FormInstance>()
const form = reactive({ account: '', password: '', ratePct: null as number | null, remark: '' })
const rules: FormRules = {
  account: [{ required: true, message: '请填写账号', trigger: 'blur' }],
  password: [{
    validator: (_r, v, cb) => {
      if (!editing.value && !String(v || '').trim()) cb(new Error('请填写登录密码'))
      else if (rejectLongPassword(v, cb)) return
      else cb()
    },
    trigger: 'blur',
  }],
}

const adjustVisible = ref(false)
const adjustTarget = ref<CodeMerchant | null>(null)
const adjustAmount = ref<number | undefined>(undefined)
const adjustRemark = ref('')

const accountsVisible = ref(false)
const accountsLoading = ref(false)
const accounts = ref<CodeMerchantAccount[]>([])
const accountsOwner = ref('')
const accountsMerchantId = ref<number | null>(null)
const qrVisible = ref(false)
const qrUrl = ref('')
const testVisible = ref(false)
const testSaving = ref(false)
const testAccount = ref<CodeMerchantAccount | null>(null)
const testAmount = ref<number | undefined>(1)
const testResult = ref<CodeAccountTestOrderResult | null>(null)

function formatRate(rate?: number | null) {
  if (rate == null) return '-'
  return `${(Number(rate) * 100).toFixed(2)}%`
}

async function load() {
  loading.value = true
  try {
    const res = await codeMerchantApi.getList(query)
    list.value = res.records
    total.value = res.totalRow
  } finally {
    loading.value = false
  }
}
function onSearch() { query.pageNumber = 1; load() }
function onReset() {
  query.account = ''
  query.status = undefined
  onSearch()
}
function onPageChange(page: number, size: number) {
  query.pageNumber = page
  query.pageSize = size
  load()
}

function openForm(row: CodeMerchant | null) {
  editing.value = row
  form.account = row?.account || ''
  form.password = ''
  form.ratePct = row ? rateToPctInput(row.rate) ?? null : null
  form.remark = row?.remark || ''
  formVisible.value = true
}

async function save() {
  const ok = await formRef.value?.validate().catch(() => false)
  if (!ok) return
  const rate = pctInputToRate(form.ratePct) ?? 0
  saving.value = true
  try {
    if (editing.value) {
      await codeMerchantApi.update(editing.value.id, {
        account: editing.value.account,
        password: form.password.trim() || undefined,
        rate,
        remark: form.remark.trim(),
      })
    } else {
      await codeMerchantApi.create({
        account: form.account.trim(),
        password: form.password.trim(),
        rate,
        remark: form.remark.trim(),
      })
    }
    ElMessage.success('已保存')
    formVisible.value = false
    load()
  } finally {
    saving.value = false
  }
}

async function toggleStatus(row: CodeMerchant, status: number) {
  try {
    await codeMerchantApi.updateStatus(row.id, status)
    row.status = status
    ElMessage.success(status === 1 ? '已启用' : '已禁用')
  } catch {
    /* 保持原状态 */
  }
}

function openAdjust(row: CodeMerchant) {
  adjustTarget.value = row
  adjustAmount.value = undefined
  adjustRemark.value = ''
  adjustVisible.value = true
}

async function submitAdjust() {
  if (!adjustTarget.value) return
  const amount = Number(adjustAmount.value)
  if (!amount) {
    ElMessage.warning('调整金额不能为 0')
    return
  }
  saving.value = true
  try {
    await codeMerchantApi.adjustBalance(adjustTarget.value.id, {
      amount,
      remark: adjustRemark.value.trim() || undefined,
    })
    ElMessage.success('余额已调整')
    adjustVisible.value = false
    load()
  } finally {
    saving.value = false
  }
}

async function remove(row: CodeMerchant) {
  try {
    await ElMessageBox.confirm(`确认删除码商「${row.account}」？仍有等待支付的订单时无法删除。`, '删除码商', { type: 'warning' })
  } catch {
    return
  }
  await codeMerchantApi.delete(row.id)
  ElMessage.success('已删除')
  load()
}

function revokeQr() {
  if (qrUrl.value) URL.revokeObjectURL(qrUrl.value)
  qrUrl.value = ''
}

async function previewQr(imageId: number) {
  if (!accountsMerchantId.value) return
  const blob = await codeMerchantApi.getQrImage(accountsMerchantId.value, imageId)
  if (!blob || blob.size === 0 || blob.type.includes('json')) {
    ElMessage.warning('收款码图片不存在')
    return
  }
  revokeQr()
  qrUrl.value = URL.createObjectURL(blob)
  qrVisible.value = true
}

async function openAccounts(row: CodeMerchant) {
  accountsOwner.value = row.account
  accountsMerchantId.value = row.id
  accountsVisible.value = true
  accountsLoading.value = true
  try {
    accounts.value = await codeMerchantApi.getAccounts(row.id)
  } finally {
    accountsLoading.value = false
  }
}

function openTestOrder(row: CodeMerchantAccount) {
  testAccount.value = row
  testAmount.value = row.codeType === 'alipay_aa' && row.aaMatchAmount != null ? Number(row.aaMatchAmount) : 1
  testResult.value = null
  testVisible.value = true
}

async function submitTestOrder() {
  if (!accountsMerchantId.value || !testAccount.value) return
  const amount = testAmount.value
  if (amount == null || amount <= 0) {
    ElMessage.warning('测试金额须大于 0，且最多两位小数')
    return
  }
  if (testAccount.value.codeType === 'alipay_aa' && testAccount.value.aaMatchAmount != null && Number(amount) !== Number(testAccount.value.aaMatchAmount)) {
    ElMessage.warning('AA 收款号的测试金额须等于匹配金额')
    return
  }
  testSaving.value = true
  try {
    testResult.value = await codeMerchantApi.testOrder(accountsMerchantId.value, testAccount.value.id, amount)
    ElMessage.success('已生成测试单')
  } catch {
    /* 400 等错误由请求拦截器提示 */
  } finally {
    testSaving.value = false
  }
}

onMounted(() => {
  load()
  loadLineOptions()
})
</script>

<style scoped>
.hint { margin-left: 8px; color: #334155; font-size: 12px; }
.qr-preview { display: block; width: 280px; margin: 0 auto; }
.test-hint { margin: 0 0 12px; color: #334155; font-size: 13px; line-height: 1.5; }
.test-result { display: flex; flex-direction: column; gap: 8px; padding: 12px; background: #f8fafc; border-radius: 8px; }
.result-row { display: flex; gap: 8px; align-items: flex-start; font-size: 13px; color: #334155; }
.result-row span { width: 72px; flex-shrink: 0; }
.result-row strong, .result-row a { word-break: break-all; }
.result-link a { color: #2563eb; }
</style>
