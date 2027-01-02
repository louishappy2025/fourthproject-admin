<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>付款方黑名单</h2>
      <div class="title-actions">
        <el-button @click="goScamProfiles">骗子画像</el-button>
        <el-button v-if="canManage" type="primary" :icon="Plus" @click="openForm">新增黑名单</el-button>
      </div>
    </div>

    <p class="page-desc">拉黑后，该付款方在收银台点开始支付时会被拒绝，并提示联系客服。连续多笔超时或取消后再发起支付时，系统会按「连续未付款自动拉黑」自动加入。删除后，连续未付款从删除时重新计算，该会员的骗单标记会清除，骗子画像也会一并删除。</p>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="商户">
        <el-select v-model="query.merchantId" placeholder="全部" clearable filterable style="width: 200px">
          <el-option v-for="m in merchantOptions" :key="m.id" :label="m.merchantName" :value="m.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="付款方">
        <el-input v-model="query.userName" placeholder="付款方标识" clearable style="width: 200px" />
      </el-form-item>
      <el-form-item label="姓名">
        <el-input v-model="query.realName" placeholder="付款人姓名" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="原因">
        <el-input v-model="query.reason" placeholder="拉黑原因" clearable style="width: 200px" />
      </el-form-item>
      <el-form-item label="来源">
        <el-select v-model="query.source" placeholder="全部" clearable style="width: 160px">
          <el-option v-for="item in SOURCE_OPTIONS" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="范围" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ scopeLabel(row) }}</template>
        </el-table-column>
        <el-table-column label="付款方标识" prop="userName" min-width="180" show-overflow-tooltip>
          <template #default="{ row }"><span class="mono-text">{{ row.userName }}</span></template>
        </el-table-column>
        <el-table-column label="付款人姓名" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ row.realName || '-' }}</template>
        </el-table-column>
        <el-table-column label="原因" prop="reason" min-width="180" show-overflow-tooltip>
          <template #default="{ row }"><span class="text-muted">{{ row.reason || '-' }}</span></template>
        </el-table-column>
        <el-table-column label="来源" min-width="110">
          <template #default="{ row }">{{ sourceLabel(row.source) }}</template>
        </el-table-column>
        <el-table-column label="操作人" min-width="110">
          <template #default="{ row }">{{ operatorLabel(row.createdBy) }}</template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column v-if="canManage" label="操作" width="120" fixed="right" align="center">
          <template #default="{ row }">
            <el-button text type="warning" size="small" @click="openReason(row)">编辑</el-button>
            <el-button text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="dialogVisible" title="新增黑名单" width="460px" :close-on-click-modal="false">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="96px">
        <el-form-item label="商户">
          <el-select v-model="form.merchantId" placeholder="全部商户" clearable filterable style="width: 100%">
            <el-option v-for="m in merchantOptions" :key="m.id" :label="m.merchantName" :value="m.id" />
          </el-select>
          <p class="form-hint">不选则对全部商户生效</p>
        </el-form-item>
        <el-form-item label="付款方标识" prop="userName">
          <el-input v-model="form.userName" placeholder="商户传入的付款方标识" />
        </el-form-item>
        <el-form-item label="原因">
          <el-input v-model="form.reason" type="textarea" :rows="2" maxlength="200" placeholder="拉黑原因（可选）" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="reasonVisible" title="修改原因" width="460px" :close-on-click-modal="false">
      <el-form label-width="96px">
        <el-form-item label="付款方标识">
          <span class="mono-text">{{ reasonUserName }}</span>
        </el-form-item>
        <el-form-item label="原因">
          <el-input v-model="reasonText" type="textarea" :rows="3" maxlength="200" placeholder="留空则清空原因" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="reasonVisible = false">取消</el-button>
        <el-button type="primary" :loading="reasonSaving" @click="handleReasonSave">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { cashierBlacklistApi } from '@/api/cashierBlacklist'
import { payMerchantApi } from '@/api/merchant'
import { useAuthStore } from '@/stores/auth'
import type { CashierUserBlacklist, CashierUserBlacklistQuery, MerchantOption } from '@/types'

const authStore = useAuthStore()
const router = useRouter()
const canManage = computed(() => authStore.hasPermission('cashier.blacklist.manage'))

const list = ref<CashierUserBlacklist[]>([])
const total = ref(0)
const loading = ref(false)
const merchantOptions = ref<MerchantOption[]>([])
const query = reactive<CashierUserBlacklistQuery>({ pageNumber: 1, pageSize: 20, userName: '', realName: '', reason: '', source: undefined })

const SOURCE_OPTIONS = [
  { value: 'scam_button', label: '骗子按钮' },
  { value: 'manual', label: '手动添加' },
  { value: 'member', label: '会员管理' },
  { value: 'auto_unpaid', label: '连续未付款' },
  { value: 'auto_fake_proof', label: '假凭证' },
] as const

const dialogVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{ merchantId?: number; userName: string; reason: string }>({
  merchantId: undefined,
  userName: '',
  reason: '',
})
const rules: FormRules = {
  userName: [{ required: true, message: '请输入付款方标识', trigger: 'blur' }],
}

const reasonVisible = ref(false)
const reasonSaving = ref(false)
const reasonId = ref<number | null>(null)
const reasonUserName = ref('')
const reasonText = ref('')

function scopeLabel(row: CashierUserBlacklist) {
  if (row.merchantId == null) return '全部商户'
  const merchant = merchantOptions.value.find(item => item.id === row.merchantId)
  return merchant?.merchantName || String(row.merchantId)
}

function operatorLabel(createdBy?: string | null) {
  if (!createdBy) return '-'
  if (createdBy === 'tenant') return '后台'
  if (createdBy === 'system') return '系统'
  return createdBy
}

function sourceLabel(source?: string | null) {
  if (!source) return '-'
  return SOURCE_OPTIONS.find(item => item.value === source)?.label || source
}

async function loadMerchants() {
  try {
    merchantOptions.value = await payMerchantApi.getOptions() || []
  } catch {
    merchantOptions.value = []
  }
}

async function loadData() {
  loading.value = true
  try {
    const userName = query.userName?.trim()
    const realName = query.realName?.trim()
    const reason = query.reason?.trim()
    const res = await cashierBlacklistApi.getList({
      pageNumber: query.pageNumber,
      pageSize: query.pageSize,
      merchantId: query.merchantId || undefined,
      userName: userName || undefined,
      realName: realName || undefined,
      reason: reason || undefined,
      source: query.source || undefined,
    })
    list.value = res.records ?? []
    total.value = res.totalRow ?? res.total ?? 0
  } finally {
    loading.value = false
  }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() {
  query.pageNumber = 1
  query.pageSize = 20
  query.merchantId = undefined
  query.userName = ''
  query.realName = ''
  query.reason = ''
  query.source = undefined
  loadData()
}
function onPageChange(page: number, size: number) { query.pageNumber = page; query.pageSize = size; loadData() }

function goScamProfiles() {
  void router.push('/pay/cashier-scam-profiles')
}

function openForm() {
  form.merchantId = undefined
  form.userName = ''
  form.reason = ''
  dialogVisible.value = true
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    await cashierBlacklistApi.create({
      merchantId: form.merchantId || undefined,
      userName: form.userName.trim(),
      reason: form.reason.trim() || undefined,
    })
    ElMessage.success('已加入黑名单')
    dialogVisible.value = false
    loadData()
  } finally {
    saving.value = false
  }
}

function openReason(row: CashierUserBlacklist) {
  reasonId.value = row.id
  reasonUserName.value = row.userName
  reasonText.value = row.reason ?? ''
  reasonVisible.value = true
}

async function handleReasonSave() {
  if (reasonId.value == null) return
  reasonSaving.value = true
  try {
    const updated = await cashierBlacklistApi.updateReason(reasonId.value, reasonText.value.trim())
    const index = list.value.findIndex(item => item.id === reasonId.value)
    if (index >= 0) list.value[index] = updated
    ElMessage.success('原因已更新')
    reasonVisible.value = false
  } finally {
    reasonSaving.value = false
  }
}

async function handleDelete(row: CashierUserBlacklist) {
  await ElMessageBox.confirm(
    `确认将付款方「${row.userName}」移出黑名单？删除后连续未付款从现在重新计算，该会员的骗单标记会清除，骗子画像也会一并删除。`,
    '删除确认',
    { type: 'warning' },
  )
  await cashierBlacklistApi.delete(row.id)
  ElMessage.success('已删除')
  loadData()
}

onMounted(() => {
  void loadMerchants()
  void loadData()
})
</script>

<style scoped>
.page-desc { margin: 0 0 12px; font-size: 13px; color: #334155; line-height: 1.5; }
.title-actions { display: flex; gap: 8px; }
.form-hint { margin: 4px 0 0; font-size: 12px; color: #334155; line-height: 1.4; }
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }
.text-muted { color: #334155; }
</style>
