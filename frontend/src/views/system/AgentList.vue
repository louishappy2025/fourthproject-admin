<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>代理管理</h2>
      <el-button v-if="canWrite" type="primary" :icon="Plus" @click="openForm(null)">新增代理</el-button>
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
        <el-table-column label="账号" prop="account" min-width="160" />
        <el-table-column label="余额" prop="balance" min-width="120" align="right">
          <template #default="{ row }"><span class="amount-blue">¥{{ row.balance?.toFixed(2) }}</span></template>
        </el-table-column>
        <el-table-column label="状态" min-width="80" align="center">
          <template #default="{ row }">
            <el-switch v-if="canWrite" v-model="row.status" :active-value="1" :inactive-value="0" @change="toggleStatus(row)" />
            <el-tag v-else :type="row.status ? 'success' : 'danger'" size="small">{{ row.status ? '启用' : '禁用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="120" fixed="right">
          <template #default="{ row }">
            <el-button v-if="canWrite" text type="warning" size="small" @click="openForm(row)">编辑</el-button>
            <el-button v-if="canWrite" text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
            <span v-if="!canWrite" class="text-muted">—</span>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑代理' : '新增代理'" width="420px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="80px">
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
        <el-form-item label="状态">
          <el-switch v-model="form.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="禁用" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { agentApi } from '@/api/system'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import type { Agent, AgentForm, AgentQuery } from '@/types'

const { canWrite } = useTenantBusinessWrite()
const list = ref<Agent[]>([])
const total = ref(0)
const loading = ref(false)
const dialogVisible = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const formRef = ref<FormInstance>()
const query = reactive<AgentQuery>({ pageNumber: 1, pageSize: 20 })
const form = reactive<AgentForm>({ account: '', password: '', balance: 0, status: 1 })
const rules: FormRules = {
  account: [{ required: true, message: '请输入账号' }],
  password: [{ required: true, message: '请输入密码' }],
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
  if (row) Object.assign(form, { id: row.id, account: row.account, password: '', balance: row.balance, status: row.status })
  else Object.assign(form, { id: null, account: '', password: '', balance: 0, status: 1 })
  dialogVisible.value = true
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    const payload: AgentForm = { ...form }
    if (isEdit.value && !payload.password) delete payload.password
    await agentApi.save(payload)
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

onMounted(loadData)
</script>

<style scoped>
.amount-blue { color: #60a5fa; font-weight: 600; }
.text-muted { color: #6b7280; font-size: 13px; }
</style>
