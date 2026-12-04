<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>租户管理</h2>
      <el-button type="primary" :icon="Plus" @click="openForm()">新增租户</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="租户代码">
        <el-input v-model="query.tenantCode" placeholder="请输入" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="租户名称">
        <el-input v-model="query.tenantName" placeholder="请输入" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 100px">
          <el-option label="启用" :value="1" />
          <el-option label="禁用" :value="0" />
        </el-select>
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
        <el-table-column label="ID" prop="id" width="80" />
        <el-table-column label="租户代码" prop="tenantCode" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="code-text">{{ row.tenantCode }}</span>
          </template>
        </el-table-column>
        <el-table-column label="租户名称" prop="tenantName" min-width="160" show-overflow-tooltip />
        <el-table-column label="系统名称" prop="systemName" min-width="160" show-overflow-tooltip />
        <el-table-column label="币种" min-width="90">
          <template #default="{ row }">{{ row.currency || 'CNY' }}</template>
        </el-table-column>
        <el-table-column label="时区" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">{{ row.timezone || 'Asia/Shanghai' }}</template>
        </el-table-column>
        <el-table-column label="访问域名" prop="domain" min-width="180" show-overflow-tooltip />
        <el-table-column label="API 网关域名" prop="apiDomain" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">
            {{ row.apiDomain || '—' }}
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="90" align="center">
          <template #default="{ row }">
            <el-switch
              v-model="row.status"
              :active-value="1"
              :inactive-value="0"
              @change="toggleStatus(row)"
            />
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="130" fixed="right">
          <template #default="{ row }">
            <el-button text type="primary" size="small" @click="openForm(row)">编辑</el-button>
            <el-button text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <!-- 新增/编辑弹窗 -->
    <el-dialog v-model="formVisible" :title="formTitle" width="640px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="120px">
        <el-form-item label="租户代码" prop="tenantCode">
          <el-input
            v-model="form.tenantCode"
            placeholder="唯一标识，如 t001"
            :disabled="!!form.id"
          />
        </el-form-item>
        <el-form-item label="租户名称" prop="tenantName">
          <el-input v-model="form.tenantName" placeholder="请输入租户名称" />
        </el-form-item>
        <el-form-item label="系统名称" prop="systemName">
          <el-input v-model="form.systemName" placeholder="登录后左上角展示，如 示例租户管理系统" />
        </el-form-item>
        <el-form-item label="访问域名" prop="domain">
          <el-input v-model="form.domain" placeholder="全局唯一，如 admin.example.com" />
        </el-form-item>
        <el-form-item label="API 网关域名" prop="apiDomain">
          <el-input v-model="form.apiDomain" placeholder="可选，如 https://api.example.com" />
          <div class="form-hint">不填则使用平台全局默认；商户端 API 请求会优先走此域名</div>
        </el-form-item>
        <el-form-item label="结算币种" prop="currency">
          <el-input v-model="form.currency" placeholder="CNY" maxlength="3" />
          <div class="form-hint">ISO 代码，如 CNY、USD、VND。系统内金额都使用该币种。已有订单或资金流水后不能修改</div>
        </el-form-item>
        <el-form-item label="业务时区" prop="timezone">
          <el-input v-model="form.timezone" placeholder="Asia/Shanghai" />
          <div class="form-hint">如 Asia/Ho_Chi_Minh。结算、日账单和今日统计按此时区 0 点切日。订单时间仍显示北京时间</div>
        </el-form-item>
        <el-form-item label="界面语言" prop="locale">
          <el-input v-model="form.locale" placeholder="zh-CN" />
          <div class="form-hint">如 zh-CN、en-US</div>
        </el-form-item>
        <template v-if="!form.id">
          <el-form-item label="初始管理员账号" prop="initAdminUsername">
            <el-input v-model="form.initAdminUsername" placeholder="如 admin" autocomplete="off" />
          </el-form-item>
          <el-form-item label="初始管理员密码" prop="initAdminPassword">
            <el-input
              v-model="form.initAdminPassword"
              type="password"
              show-password
              placeholder="新建租户必填"
              autocomplete="new-password"
            />
          </el-form-item>
        </template>
        <el-form-item label="状态" prop="status">
          <el-radio-group v-model="form.status">
            <el-radio :value="1">启用</el-radio>
            <el-radio :value="0">禁用</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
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
import { platformApi } from '@/api/platform'
import type { Tenant, TenantForm, TenantQuery } from '@/types'

const list = ref<Tenant[]>([])
const total = ref(0)
const loading = ref(false)
const saving = ref(false)
const formVisible = ref(false)
const formRef = ref<FormInstance>()
const query = reactive<TenantQuery>({ pageNumber: 1, pageSize: 20 })

const form = reactive<TenantForm>({
  id: null,
  tenantCode: '',
  tenantName: '',
  systemName: '',
  domain: '',
  apiDomain: '',
  currency: 'CNY',
  timezone: 'Asia/Shanghai',
  locale: 'zh-CN',
  status: 1,
  initAdminUsername: '',
  initAdminPassword: '',
})
const formTitle = computed(() => (form.id ? '编辑租户' : '新增租户'))

const formRules = computed<FormRules>(() => ({
  tenantCode: [{ required: true, message: '请输入租户代码', trigger: 'blur' }],
  tenantName: [{ required: true, message: '请输入租户名称', trigger: 'blur' }],
  systemName: [{ required: true, message: '请输入系统名称', trigger: 'blur' }],
  domain: [{ required: true, message: '请输入访问域名', trigger: 'blur' }],
  currency: [{
    validator: (_rule, value: string, callback) => {
      const text = value?.trim()
      if (!text || /^[A-Za-z]{3}$/.test(text)) callback()
      else callback(new Error('请填写 3 位币种代码，如 CNY、USD、VND'))
    },
    trigger: 'blur',
  }],
  timezone: [{
    validator: (_rule, value: string, callback) => {
      const text = value?.trim()
      if (!text || /^[A-Za-z_]+\/[A-Za-z_+\-]+$/.test(text)) callback()
      else callback(new Error('请填写如 Asia/Shanghai 的时区'))
    },
    trigger: 'blur',
  }],
  locale: [{
    validator: (_rule, value: string, callback) => {
      const text = value?.trim()
      if (!text || /^[A-Za-z]{2}([_-][A-Za-z]{2})?$/.test(text)) callback()
      else callback(new Error('请填写如 zh-CN、en-US'))
    },
    trigger: 'blur',
  }],
  ...(!form.id
    ? {
        initAdminUsername: [{ required: true, message: '请输入初始管理员账号', trigger: 'blur' }],
        initAdminPassword: [{ required: true, message: '请输入初始管理员密码', trigger: 'blur' }],
      }
    : {}),
}))

async function loadData() {
  loading.value = true
  try {
    const res = await platformApi.getTenants(query)
    list.value = res.records
    total.value = res.totalRow
  } finally {
    loading.value = false
  }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() {
  Object.assign(query, { pageNumber: 1, pageSize: 20, tenantCode: '', tenantName: '', status: undefined })
  loadData()
}
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

function openForm(row?: Tenant) {
  if (row) {
    Object.assign(form, {
      id: row.id,
      tenantCode: row.tenantCode,
      tenantName: row.tenantName,
      systemName: row.systemName ?? '',
      domain: row.domain ?? '',
      apiDomain: row.apiDomain ?? '',
      currency: row.currency || 'CNY',
      timezone: row.timezone || 'Asia/Shanghai',
      locale: row.locale || 'zh-CN',
      status: row.status,
      initAdminUsername: '',
      initAdminPassword: '',
    })
  } else {
    Object.assign(form, {
      id: null,
      tenantCode: '',
      tenantName: '',
      systemName: '',
      domain: '',
      apiDomain: '',
      currency: 'CNY',
      timezone: 'Asia/Shanghai',
      locale: 'zh-CN',
      status: 1,
      initAdminUsername: '',
      initAdminPassword: '',
    })
  }
  formVisible.value = true
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    const payload: TenantForm = form.id
      ? {
          id: form.id,
          tenantCode: form.tenantCode,
          tenantName: form.tenantName,
          systemName: form.systemName,
          domain: form.domain.trim(),
          apiDomain: form.apiDomain?.trim() || '',
          currency: (form.currency || 'CNY').trim().toUpperCase(),
          timezone: (form.timezone || 'Asia/Shanghai').trim(),
          locale: (form.locale || 'zh-CN').trim().replace('_', '-'),
          status: form.status,
        }
      : {
          tenantCode: form.tenantCode,
          tenantName: form.tenantName,
          systemName: form.systemName,
          domain: form.domain.trim(),
          apiDomain: form.apiDomain?.trim() || '',
          currency: (form.currency || 'CNY').trim().toUpperCase(),
          timezone: (form.timezone || 'Asia/Shanghai').trim(),
          locale: (form.locale || 'zh-CN').trim().replace('_', '-'),
          status: form.status,
          initAdminUsername: form.initAdminUsername,
          initAdminPassword: form.initAdminPassword,
        }
    const saved = await platformApi.saveTenant(payload)
    ElMessage.success(
      form.id
        ? '保存成功'
        : saved.initAdminUsername
          ? `创建成功，初始管理员：${saved.initAdminUsername}`
          : '创建成功',
    )
    formVisible.value = false
    loadData()
  } finally {
    saving.value = false
  }
}

async function toggleStatus(row: Tenant) {
  await platformApi.updateStatus(row.id, row.status)
  ElMessage.success('状态已更新')
}

async function handleDelete(row: Tenant) {
  await ElMessageBox.confirm(`确认删除租户「${row.tenantName}」？`, '警告', {
    confirmButtonText: '删除',
    cancelButtonText: '取消',
    type: 'warning',
  })
  await platformApi.deleteTenant(row.id)
  ElMessage.success('删除成功')
  loadData()
}

onMounted(loadData)
</script>

<style scoped>
.code-text {
  font-family: 'Courier New', monospace;
  font-size: 12px;
  color: #60a5fa;
  background: rgba(59, 130, 246, 0.1);
  padding: 2px 6px;
  border-radius: 4px;
}
.form-hint {
  margin-top: 4px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  line-height: 1.4;
}
</style>
