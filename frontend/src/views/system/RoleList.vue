<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>角色管理</h2>
      <el-button type="primary" :icon="Plus" @click="openForm(null)">新增角色</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="角色名称">
        <el-input v-model="query.roleName" placeholder="请输入" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="角色代码">
        <el-input v-model="query.roleCode" placeholder="请输入" clearable style="width: 160px" />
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
        <el-table-column label="角色名称" prop="roleName" min-width="140" />
        <el-table-column label="角色代码" prop="roleCode" min-width="140">
          <template #default="{ row }"><span class="mono-text">{{ row.roleCode }}</span></template>
        </el-table-column>
        <el-table-column label="状态" min-width="80" align="center">
          <template #default="{ row }">
            <el-switch v-model="row.status" :active-value="1" :inactive-value="0" @change="toggleStatus(row)" />
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="120" fixed="right">
          <template #default="{ row }">
            <el-button text type="warning" size="small" @click="openForm(row)">编辑</el-button>
            <el-button text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑角色' : '新增角色'" width="420px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="80px">
        <el-form-item label="角色名称" prop="roleName">
          <el-input v-model="form.roleName" placeholder="如: 运营" />
        </el-form-item>
        <el-form-item label="角色代码" prop="roleCode">
          <el-input v-model="form.roleCode" placeholder="如: operator" />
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
import { roleApi } from '@/api/system'
import type { Role, RoleForm, RoleQuery } from '@/types'

const list = ref<Role[]>([])
const total = ref(0)
const loading = ref(false)
const dialogVisible = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const formRef = ref<FormInstance>()
const query = reactive<RoleQuery>({ pageNumber: 1, pageSize: 20 })
const form = reactive<RoleForm>({ roleName: '', roleCode: '', status: 1 })
const rules: FormRules = {
  roleName: [{ required: true, message: '请输入角色名称' }],
  roleCode: [{ required: true, message: '请输入角色代码' }],
}

async function loadData() {
  loading.value = true
  try {
    const res = await roleApi.getList(query)
    list.value = res.records
    total.value = res.totalRow
  } finally { loading.value = false }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() { Object.assign(query, { pageNumber: 1, pageSize: 20, roleName: '', roleCode: '', status: undefined }); loadData() }
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

function openForm(row: Role | null) {
  isEdit.value = !!row
  if (row) Object.assign(form, { id: row.id, roleName: row.roleName, roleCode: row.roleCode, status: row.status })
  else Object.assign(form, { id: null, roleName: '', roleCode: '', status: 1 })
  dialogVisible.value = true
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    await roleApi.save(form)
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } finally { saving.value = false }
}

async function toggleStatus(row: Role) {
  await roleApi.updateStatus(row.id, { status: row.status })
  ElMessage.success('状态已更新')
}

async function handleDelete(row: Role) {
  await ElMessageBox.confirm(`确认删除角色「${row.roleName}」？`, '删除确认', { type: 'warning' })
  await roleApi.delete(row.id)
  ElMessage.success('删除成功')
  loadData()
}

onMounted(loadData)
</script>

<style scoped>
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #94a3b8; }
</style>
