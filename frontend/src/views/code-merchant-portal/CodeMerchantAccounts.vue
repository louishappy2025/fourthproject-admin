<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>收款号</h2>
      <el-button type="primary" :icon="Plus" @click="openForm(null)">新增收款号</el-button>
    </div>

    <div class="table-card">
      <el-table :data="list" v-loading="loading">
        <el-table-column label="方式" prop="paymentMethodName" min-width="90" />
        <el-table-column label="收款人" prop="accountName" min-width="110" />
        <el-table-column label="账号" prop="accountNo" min-width="160" show-overflow-tooltip />
        <el-table-column label="银行" min-width="110" show-overflow-tooltip>
          <template #default="{ row }">{{ row.bankName || '-' }}</template>
        </el-table-column>
        <el-table-column label="单笔范围" min-width="140">
          <template #default="{ row }">{{ limitAmount(row.minAmount) }} ~ {{ limitAmount(row.maxAmount) }}</template>
        </el-table-column>
        <el-table-column label="日限额" min-width="150">
          <template #default="{ row }">
            <div>{{ limitAmount(row.dailyAmountLimit) }}</div>
            <div class="sub">{{ limitCount(row.dailyCountLimit) }} 笔</div>
          </template>
        </el-table-column>
        <el-table-column label="今日成功" min-width="120">
          <template #default="{ row }">{{ row.todaySuccessCount ?? 0 }} / {{ formatCnyYuan(row.todaySuccessAmount) }}</template>
        </el-table-column>
        <el-table-column label="昨日成功" min-width="120">
          <template #default="{ row }">{{ row.yesterdaySuccessCount ?? 0 }} / {{ formatCnyYuan(row.yesterdaySuccessAmount) }}</template>
        </el-table-column>
        <el-table-column label="连续失败" min-width="100" align="center">
          <template #default="{ row }">{{ row.failStreak ?? 0 }} / {{ row.maxFailStreak || '不限' }}</template>
        </el-table-column>
        <el-table-column label="接单" width="88" align="center">
          <template #default="{ row }">
            <el-switch
              :model-value="row.acceptStatus"
              :active-value="1"
              :inactive-value="0"
              :loading="togglingId === row.id"
              @change="(v: number) => toggleAccept(row, v)"
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button text type="warning" size="small" @click="openForm(row)">编辑</el-button>
            <el-button text type="danger" size="small" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <el-dialog v-model="visible" :title="editing ? '编辑收款号' : '新增收款号'" width="520px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="120px">
        <el-form-item label="收款方式" prop="paymentMethod">
          <el-select v-model="form.paymentMethod" style="width: 100%">
            <el-option label="支付宝" value="alipay" />
            <el-option label="银行卡" value="bank_card" />
          </el-select>
        </el-form-item>
        <el-form-item label="收款人" prop="accountName">
          <el-input v-model="form.accountName" maxlength="64" />
        </el-form-item>
        <el-form-item label="收款账号" prop="accountNo">
          <el-input v-model="form.accountNo" maxlength="64" />
        </el-form-item>
        <el-form-item v-if="form.paymentMethod === 'bank_card'" label="银行名称" prop="bankName">
          <el-input v-model="form.bankName" maxlength="64" />
        </el-form-item>
        <el-form-item label="单笔最小">
          <el-input-number v-model="form.minAmount" :min="0" :precision="2" style="width: 100%" />
        </el-form-item>
        <el-form-item label="单笔最大">
          <el-input-number v-model="form.maxAmount" :min="0" :precision="2" style="width: 100%" />
        </el-form-item>
        <el-form-item label="日收金额">
          <el-input-number v-model="form.dailyAmountLimit" :min="0" :precision="2" style="width: 100%" />
        </el-form-item>
        <el-form-item label="日收笔数">
          <el-input-number v-model="form.dailyCountLimit" :min="0" :precision="0" style="width: 100%" />
        </el-form-item>
        <el-form-item label="连续失败上限">
          <el-input-number v-model="form.maxFailStreak" :min="0" :precision="0" style="width: 100%" />
        </el-form-item>
        <el-form-item label="接单">
          <el-switch v-model="form.acceptStatus" :active-value="1" :inactive-value="0" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" maxlength="200" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="visible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'CodeMerchantAccounts' })
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { codeMerchantPortalApi } from '@/api/codeMerchantPortal'
import type { CodeMerchantAccount, CodeMerchantAccountForm } from '@/types'
import { formatCnyYuan } from '@/utils/amountFormat'

const loading = ref(false)
const saving = ref(false)
const list = ref<CodeMerchantAccount[]>([])
const visible = ref(false)
const editing = ref<CodeMerchantAccount | null>(null)
const togglingId = ref<number | null>(null)
const formRef = ref<FormInstance>()
const form = reactive<CodeMerchantAccountForm>({
  paymentMethod: 'alipay',
  accountName: '',
  accountNo: '',
  bankName: '',
  minAmount: 0,
  maxAmount: 0,
  dailyAmountLimit: 0,
  dailyCountLimit: 0,
  maxFailStreak: 0,
  acceptStatus: 1,
  remark: '',
})

const rules: FormRules = {
  accountName: [{ required: true, message: '请填写收款人', trigger: 'blur' }],
  accountNo: [{ required: true, message: '请填写收款账号', trigger: 'blur' }],
  bankName: [{
    validator: (_r, v, cb) => {
      if (form.paymentMethod === 'bank_card' && !String(v || '').trim()) cb(new Error('请填写银行名称'))
      else cb()
    },
    trigger: 'blur',
  }],
}

function limitAmount(n?: number | null) {
  if (n == null || Number(n) === 0) return '不限'
  return formatCnyYuan(n)
}
function limitCount(n?: number | null) {
  if (n == null || Number(n) === 0) return '不限'
  return String(n)
}

async function load() {
  loading.value = true
  try {
    list.value = await codeMerchantPortalApi.listAccounts()
  } finally {
    loading.value = false
  }
}

function openForm(row: CodeMerchantAccount | null) {
  editing.value = row
  form.paymentMethod = row?.paymentMethod || 'alipay'
  form.accountName = row?.accountName || ''
  form.accountNo = row?.accountNo || ''
  form.bankName = row?.bankName || ''
  form.minAmount = row?.minAmount ?? 0
  form.maxAmount = row?.maxAmount ?? 0
  form.dailyAmountLimit = row?.dailyAmountLimit ?? 0
  form.dailyCountLimit = row?.dailyCountLimit ?? 0
  form.maxFailStreak = row?.maxFailStreak ?? 0
  form.acceptStatus = row?.acceptStatus ?? 1
  form.remark = row?.remark || ''
  visible.value = true
}

async function save() {
  const ok = await formRef.value?.validate().catch(() => false)
  if (!ok) return
  const min = Number(form.minAmount || 0)
  const max = Number(form.maxAmount || 0)
  if (min > 0 && max > 0 && min > max) {
    ElMessage.warning('单笔最小金额不能大于最大金额')
    return
  }
  saving.value = true
  try {
    const payload: CodeMerchantAccountForm = {
      ...form,
      accountName: form.accountName.trim(),
      accountNo: form.accountNo.trim(),
      bankName: form.paymentMethod === 'bank_card' ? String(form.bankName || '').trim() : null,
      remark: String(form.remark || '').trim(),
    }
    if (editing.value) await codeMerchantPortalApi.updateAccount(editing.value.id, payload)
    else await codeMerchantPortalApi.createAccount(payload)
    ElMessage.success('已保存')
    visible.value = false
    load()
  } finally {
    saving.value = false
  }
}

async function toggleAccept(row: CodeMerchantAccount, acceptStatus: number) {
  togglingId.value = row.id
  try {
    await codeMerchantPortalApi.updateAcceptStatus(row.id, acceptStatus)
    row.acceptStatus = acceptStatus
    ElMessage.success(acceptStatus === 1 ? '已开启接单' : '已关闭接单')
    load()
  } catch {
    /* 拦截器已提示 */
  } finally {
    togglingId.value = null
  }
}

async function remove(row: CodeMerchantAccount) {
  try {
    await ElMessageBox.confirm(`确认删除收款号「${row.accountNo}」？仍有等待支付的订单时无法删除。`, '删除收款号', { type: 'warning' })
  } catch {
    return
  }
  await codeMerchantPortalApi.deleteAccount(row.id)
  ElMessage.success('已删除')
  load()
}

onMounted(load)
</script>

<style scoped>
.sub { color: #334155; font-size: 12px; }
</style>
