<template>
  <div class="page-container">
    <div class="page-title-bar">
      <div class="page-title-text">
        <h2>登录 IP 白名单</h2>
        <span class="page-title-hint">{{ scopeHint }}</span>
      </div>
      <el-button v-if="canManage" type="primary" :icon="Plus" @click="openCreate">新增白名单</el-button>
    </div>

    <div class="filter-row">
      <el-select v-model="query.scopeType" clearable placeholder="范围" style="width: 140px" @change="onSearch">
        <el-option v-for="item in scopeOptions" :key="item.value" :label="item.label" :value="item.value" />
      </el-select>
      <el-select
        v-if="authStore.isSuperAdmin"
        v-model="query.tenantId"
        clearable
        filterable
        placeholder="归属"
        style="width: 200px"
        @change="onSearch"
      >
        <el-option v-for="item in tenantOptions" :key="item.id" :label="item.label" :value="item.id" />
      </el-select>
      <el-input
        v-model="query.scopeKey"
        clearable
        placeholder="商户账号 / 代理 ID / 码商 ID"
        style="width: 240px"
        @keyup.enter="onSearch"
      />
      <el-button type="primary" @click="onSearch">查询</el-button>
      <el-button @click="onReset">重置</el-button>
    </div>

    <div class="table-card">
      <PageTable
        :data="list"
        :total="total"
        :loading="loading"
        :page="query.pageNumber"
        :size="query.pageSize"
        @page-change="onPageChange"
      >
        <el-table-column label="范围" min-width="110">
          <template #default="{ row }">{{ scopeLabel(row.scopeType) }}</template>
        </el-table-column>
        <el-table-column v-if="authStore.isSuperAdmin" label="归属" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ belongLabel(row.tenantId) }}</template>
        </el-table-column>
        <el-table-column label="账号" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.scopeKey || '—' }}</template>
        </el-table-column>
        <el-table-column label="IP" min-width="220">
          <template #default="{ row }"><span class="mono-text">{{ row.ipList }}</span></template>
        </el-table-column>
        <el-table-column label="备注" prop="remark" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.remark || '—' }}</template>
        </el-table-column>
        <el-table-column label="更新时间" prop="updatedAt" min-width="160" />
        <el-table-column label="操作" min-width="140" fixed="right">
          <template #default="{ row }">
            <el-button v-if="canManage" text type="primary" size="small" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="canManage" text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
            <span v-if="!canManage" class="text-muted">—</span>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑白名单' : '新增白名单'" width="520px" destroy-on-close>
      <el-form label-width="96px">
        <el-form-item v-if="editing" label="范围">
          <span>{{ scopeSummary(editing) }}</span>
        </el-form-item>
        <template v-else>
          <el-form-item label="范围">
            <el-select v-model="form.scopeType" placeholder="请选择" style="width: 100%" @change="form.scopeKey = ''">
              <el-option v-for="item in scopeOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
          </el-form-item>
          <el-form-item v-if="needsTenant" label="归属">
            <el-select v-model="form.tenantId" filterable placeholder="请选择" style="width: 100%">
              <el-option v-for="item in tenantOptions" :key="item.id" :label="item.label" :value="item.id" />
            </el-select>
          </el-form-item>
          <el-form-item v-if="needsKey" :label="scopeKeyLabel">
            <el-select
              v-if="targetOptions.length"
              v-model="form.scopeKey"
              filterable
              allow-create
              default-first-option
              clearable
              placeholder="可搜索或直接填写"
              style="width: 100%"
            >
              <el-option v-for="item in targetOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
            <el-input v-else v-model="form.scopeKey" :placeholder="scopeKeyPlaceholder" />
          </el-form-item>
        </template>
        <el-form-item label="IP 列表">
          <el-input
            v-model="form.ipList"
            type="textarea"
            :rows="5"
            placeholder="每行一个，也可用逗号或空格分隔。支持单个 IP 与 IPv4 网段，如 203.0.113.0/24"
          />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" placeholder="可选" />
        </el-form-item>
        <p v-if="formHint" class="form-hint">{{ formHint }}</p>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import PageTable from '@/components/common/PageTable.vue'
import { securityApi } from '@/api/security'
import { payMerchantApi, withdrawMerchantApi } from '@/api/merchant'
import { agentApi } from '@/api/system'
import { codeMerchantApi } from '@/api/codeMerchant'
import { platformApi } from '@/api/platform'
import { useAuthStore } from '@/stores/auth'
import type { LoginWhitelist, LoginWhitelistCreateReq, LoginWhitelistQuery } from '@/types'

const SCOPE_LABELS: Record<string, string> = {
  platform: '总台',
  tenant: '系统后台',
  merchant: '商户',
  agent: '代理',
  code_merchant: '码商',
}

const authStore = useAuthStore()
const route = useRoute()
const canManage = computed(() => authStore.hasPermission('system.login_whitelist.manage'))
const scopeHint = computed(() =>
  authStore.isSuperAdmin
    ? '总台和系统后台未配置时无法登录；商户、代理、码商未配置时不限制。各系统白名单互不影响。改动下一次请求即生效。'
    : '可维护本系统后台，以及本系统的商户、代理和码商。本系统后台未配置时无法登录；商户、代理、码商未配置时不限制。',
)
const scopeOptions = computed(() => {
  const all = Object.entries(SCOPE_LABELS).map(([value, label]) => ({ value, label }))
  if (authStore.isSuperAdmin) return all
  return all.filter(item => item.value !== 'platform')
})

const list = ref<LoginWhitelist[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({
  pageNumber: 1,
  pageSize: 20,
  scopeType: typeof route.query.scopeType === 'string' ? route.query.scopeType : '',
  tenantId: Number(route.query.tenantId) > 0 ? Number(route.query.tenantId) : undefined as number | undefined,
  scopeKey: typeof route.query.scopeKey === 'string' ? route.query.scopeKey : '',
})

const tenantOptions = ref<{ id: number; label: string }[]>([])
const merchantOptions = ref<{ value: string; label: string }[]>([])
const agentOptions = ref<{ value: string; label: string }[]>([])
const codeMerchantOptions = ref<{ value: string; label: string }[]>([])

function scopeLabel(scopeType?: string) {
  return (scopeType && SCOPE_LABELS[scopeType]) || scopeType || '—'
}

function belongLabel(tenantId: number | null) {
  if (tenantId == null) return '—'
  return tenantOptions.value.find(item => item.id === tenantId)?.label || String(tenantId)
}

function scopeSummary(row: LoginWhitelist) {
  const parts = [scopeLabel(row.scopeType)]
  if (authStore.isSuperAdmin && row.tenantId != null) parts.push(belongLabel(row.tenantId))
  if (row.scopeKey) parts.push(row.scopeKey)
  return parts.join(' · ')
}

async function loadData() {
  loading.value = true
  try {
    const params: LoginWhitelistQuery = {
      pageNumber: query.pageNumber,
      pageSize: query.pageSize,
    }
    if (query.scopeType) params.scopeType = query.scopeType
    if (authStore.isSuperAdmin && query.tenantId != null) params.tenantId = query.tenantId
    const scopeKey = query.scopeKey.trim()
    if (scopeKey) params.scopeKey = scopeKey
    const res = await securityApi.getLoginWhitelists(params)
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
  query.scopeType = ''
  query.tenantId = undefined
  query.scopeKey = ''
  onSearch()
}

function onPageChange(page: number, size: number) {
  query.pageNumber = page
  query.pageSize = size
  loadData()
}

async function loadTargets() {
  if (authStore.isSuperAdmin) {
    const res = await platformApi.getTenants({ pageNumber: 1, pageSize: 500 })
    tenantOptions.value = res.records.map(item => ({
      id: item.id,
      label: item.systemName || item.tenantName,
    }))
    return
  }
  const [payMerchants, withdrawMerchants, agents] = await Promise.all([
    payMerchantApi.getOptions({ includeDisabled: true }),
    withdrawMerchantApi.getOptions({ includeDisabled: true }),
    agentApi.getOptions({ includeDisabled: true }),
  ])
  const merchants = new Map<string, string>()
  for (const item of [...(payMerchants || []), ...(withdrawMerchants || [])]) {
    if (!merchants.has(item.account)) merchants.set(item.account, item.merchantName)
  }
  merchantOptions.value = [...merchants.entries()].map(([account, name]) => ({
    value: account,
    label: name ? `${name}（${account}）` : account,
  }))
  agentOptions.value = (agents || []).map(item => ({
    value: String(item.id),
    label: `${item.account}（${item.id}）`,
  }))
  if (authStore.hasPermission('system.code_merchant.view')) {
    const page = await codeMerchantApi.getList({ pageNumber: 1, pageSize: 500 })
    codeMerchantOptions.value = page.records.map(item => ({
      value: String(item.id),
      label: `${item.account}（${item.id}）`,
    }))
  }
}

const dialogVisible = ref(false)
const saving = ref(false)
const editing = ref<LoginWhitelist | null>(null)
const form = reactive({
  scopeType: '',
  tenantId: undefined as number | undefined,
  scopeKey: '',
  ipList: '',
  remark: '',
})

const needsTenant = computed(() => authStore.isSuperAdmin && !!form.scopeType && form.scopeType !== 'platform')
const needsKey = computed(() =>
  form.scopeType === 'merchant' || form.scopeType === 'agent' || form.scopeType === 'code_merchant',
)
const scopeKeyLabel = computed(() => {
  if (form.scopeType === 'merchant') return '商户账号'
  if (form.scopeType === 'agent') return '代理 ID'
  if (form.scopeType === 'code_merchant') return '码商 ID'
  return '账号'
})
const scopeKeyPlaceholder = computed(() => {
  if (form.scopeType === 'merchant') return '商户账号'
  if (form.scopeType === 'agent') return '代理 ID'
  if (form.scopeType === 'code_merchant') return '码商 ID'
  return ''
})
const targetOptions = computed(() => {
  if (authStore.isSuperAdmin) return []
  if (form.scopeType === 'merchant') return merchantOptions.value
  if (form.scopeType === 'agent') return agentOptions.value
  if (form.scopeType === 'code_merchant') return codeMerchantOptions.value
  return []
})
const formHint = computed(() => {
  const scope = editing.value?.scopeType ?? form.scopeType
  if (scope === 'platform') return '保存后必须仍包含当前 IP，否则无法继续访问。总台未配置白名单时无法登录。'
  if (scope === 'tenant' && !authStore.isSuperAdmin) {
    return '保存后必须仍包含当前 IP，否则无法继续访问。本系统后台未配置白名单时无法登录。'
  }
  if (scope === 'tenant') return '该系统后台未配置白名单时无法登录。'
  if (!editing.value) return '同一范围可以有多条，登录时取并集。未配置时不限制登录 IP。'
  return ''
})

function openCreate() {
  editing.value = null
  const preset = query.scopeType && scopeOptions.value.some(item => item.value === query.scopeType)
    ? query.scopeType
    : (authStore.isSuperAdmin ? 'platform' : 'tenant')
  form.scopeType = preset
  form.tenantId = authStore.isSuperAdmin && query.tenantId != null ? query.tenantId : undefined
  form.scopeKey = query.scopeKey
  form.ipList = ''
  form.remark = ''
  dialogVisible.value = true
}

function openEdit(row: LoginWhitelist) {
  editing.value = row
  form.scopeType = row.scopeType
  form.tenantId = row.tenantId ?? undefined
  form.scopeKey = row.scopeKey
  form.ipList = row.ipList
  form.remark = row.remark || ''
  dialogVisible.value = true
}

function apiMessage(error: unknown, fallback: string) {
  const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message
  return message || fallback
}

async function handleSave() {
  const ipList = form.ipList.trim()
  if (!ipList) {
    ElMessage.warning('IP 列表不能为空')
    return
  }
  if (!editing.value) {
    if (!form.scopeType) {
      ElMessage.warning('请选择范围')
      return
    }
    if (needsTenant.value && form.tenantId == null) {
      ElMessage.warning('请指定白名单所属的系统和账号')
      return
    }
    if (needsKey.value && !form.scopeKey.trim()) {
      ElMessage.warning('请指定白名单所属的系统和账号')
      return
    }
  }
  saving.value = true
  try {
    const remark = form.remark.trim() || null
    if (editing.value) {
      await securityApi.updateLoginWhitelist(editing.value.id, { ipList, remark })
    } else {
      const payload: LoginWhitelistCreateReq = { scopeType: form.scopeType, ipList, remark }
      if (needsTenant.value && form.tenantId != null) payload.tenantId = form.tenantId
      if (needsKey.value) payload.scopeKey = form.scopeKey.trim()
      await securityApi.createLoginWhitelist(payload)
    }
    ElMessage.success('已保存')
    dialogVisible.value = false
    loadData()
  } catch (error) {
    ElMessage.error(apiMessage(error, '保存失败'))
  } finally {
    saving.value = false
  }
}

async function handleDelete(row: LoginWhitelist) {
  let message = `确认删除这条${scopeLabel(row.scopeType)}白名单？该范围没有其他记录时，登录将不再限制 IP。`
  if (row.scopeType === 'platform') {
    message = '删除后若没有其他总台白名单覆盖当前 IP，当前账号将无法继续访问。确认删除？'
  } else if (row.scopeType === 'tenant' && !authStore.isSuperAdmin) {
    message = '删除后若没有其他本系统后台白名单覆盖当前 IP，将无法继续访问。确认删除？'
  } else if (row.scopeType === 'tenant') {
    message = '删除后若该系统没有其他后台白名单，该系统账号将无法登录。确认删除？'
  }
  try {
    await ElMessageBox.confirm(message, '删除白名单', {
      type: 'warning',
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  try {
    await securityApi.deleteLoginWhitelist(row.id)
    ElMessage.success('已删除')
    loadData()
  } catch (error) {
    ElMessage.error(apiMessage(error, '删除失败'))
  }
}

onMounted(() => {
  loadTargets().catch(() => {})
  loadData()
})
</script>

<style scoped>
.page-title-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.page-title-hint {
  font-size: 12px;
  color: #64748b;
}
.filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}
.mono-text {
  font-family: 'Courier New', monospace;
  font-size: 12px;
  color: #334155;
  white-space: pre-wrap;
  word-break: break-all;
}
.text-muted { color: #334155; font-size: 13px; }
.form-hint {
  margin: 0 0 0 96px;
  font-size: 12px;
  line-height: 1.5;
  color: #64748b;
}
</style>
