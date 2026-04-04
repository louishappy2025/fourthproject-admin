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
        <el-table-column label="操作" min-width="200" fixed="right">
          <template #default="{ row }">
            <el-button text type="primary" size="small" @click="openPermissions(row)">配置权限</el-button>
            <el-button text type="warning" size="small" @click="openForm(row)">编辑</el-button>
            <el-button text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <!-- 新增/编辑弹窗 -->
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

    <!-- 配置权限弹窗（super_admin 固定全权限，仅只读展示，见 frontend_integration.md） -->
    <el-dialog
      v-model="permDialogVisible"
      :title="`配置权限 — ${currentRole?.roleName}`"
      width="680px"
      :close-on-click-modal="false"
      top="5vh"
    >
      <el-alert
        v-if="permissionsReadOnly"
        type="info"
        :closable="false"
        show-icon
        class="perm-readonly-alert"
        title="超级管理员（super_admin）固定拥有全部权限，无需单独配置；下方为只读展示，不可修改。"
      />
      <div v-loading="permLoading" class="perm-body">
        <div v-for="(group, module) in groupedPermissions" :key="module" class="perm-module">
          <div class="perm-module-header">
            <el-checkbox
              :disabled="permissionsReadOnly"
              :model-value="isModuleChecked(module)"
              :indeterminate="isModuleIndeterminate(module)"
              @change="toggleModule(module, $event as boolean)"
            >
              <span class="module-label">{{ moduleLabel(module) }}</span>
            </el-checkbox>
          </div>
          <div class="perm-items">
            <el-checkbox
              v-for="p in group"
              :key="p.permissionCode"
              :disabled="permissionsReadOnly"
              :model-value="selectedCodes.has(p.permissionCode)"
              @change="toggleCode(p.permissionCode, $event as boolean)"
            >
              <span class="perm-name">{{ p.permissionName }}</span>
              <span class="perm-code">{{ p.permissionCode }}</span>
            </el-checkbox>
          </div>
        </div>
        <el-empty v-if="Object.keys(groupedPermissions).length === 0" description="暂无权限数据" />
      </div>
      <template #footer>
        <div class="perm-footer">
          <span class="perm-count">已选 {{ selectedCodes.size }} 项</span>
          <div>
            <el-button @click="permDialogVisible = false">{{ permissionsReadOnly ? '关闭' : '取消' }}</el-button>
            <el-button v-if="!permissionsReadOnly" type="primary" :loading="permSaving" @click="savePermissions">保存</el-button>
          </div>
        </div>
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
import { roleApi, permissionApi } from '@/api/system'
import type { Role, RoleForm, RoleQuery, Permission } from '@/types'

// ─── 列表 ───
const list = ref<Role[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive<RoleQuery>({ pageNumber: 1, pageSize: 20 })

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

// ─── 新增/编辑弹窗 ───
const dialogVisible = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<RoleForm>({ roleName: '', roleCode: '', status: 1 })
const rules: FormRules = {
  roleName: [{ required: true, message: '请输入角色名称' }],
  roleCode: [{ required: true, message: '请输入角色代码' }],
}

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

// ─── 配置权限弹窗 ───
const permDialogVisible = ref(false)
const permLoading = ref(false)
const permSaving = ref(false)
const currentRole = ref<Role | null>(null)
const allPermissions = ref<Permission[]>([])
const selectedCodes = ref(new Set<string>())

/** super_admin 角色权限接口返回全选码，前端禁止编辑 */
const permissionsReadOnly = computed(() => currentRole.value?.roleCode === 'super_admin')

const MODULE_LABELS: Record<string, string> = {
  system: '系统管理',
  pay: '代收业务',
  withdraw: '代付业务',
  analytics: '数据统计',
  finance: '账单账本',
  log: '日志',
  realtime: '实时监控',
}

function moduleLabel(module: string) {
  return MODULE_LABELS[module] ?? module
}

/** 按 module 分组 */
const groupedPermissions = computed(() => {
  const map: Record<string, Permission[]> = {}
  for (const p of allPermissions.value) {
    if (!map[p.module]) map[p.module] = []
    map[p.module].push(p)
  }
  // 按 sortOrder 排序
  for (const key in map) {
    map[key].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
  }
  return map
})

function isModuleChecked(module: string) {
  return groupedPermissions.value[module]?.every(p => selectedCodes.value.has(p.permissionCode)) ?? false
}

function isModuleIndeterminate(module: string) {
  const group = groupedPermissions.value[module] ?? []
  const checkedCount = group.filter(p => selectedCodes.value.has(p.permissionCode)).length
  return checkedCount > 0 && checkedCount < group.length
}

function toggleModule(module: string, checked: boolean) {
  if (permissionsReadOnly.value) return
  const group = groupedPermissions.value[module] ?? []
  const next = new Set(selectedCodes.value)
  group.forEach(p => checked ? next.add(p.permissionCode) : next.delete(p.permissionCode))
  selectedCodes.value = next
}

function toggleCode(code: string, checked: boolean) {
  if (permissionsReadOnly.value) return
  const next = new Set(selectedCodes.value)
  checked ? next.add(code) : next.delete(code)
  selectedCodes.value = next
}

async function openPermissions(role: Role) {
  currentRole.value = role
  permDialogVisible.value = true
  permLoading.value = true
  try {
    const [perms, assigned] = await Promise.all([
      allPermissions.value.length ? Promise.resolve(allPermissions.value) : permissionApi.getList(),
      roleApi.getPermissions(role.id),
    ])
    allPermissions.value = perms
    selectedCodes.value = new Set(assigned)
  } finally {
    permLoading.value = false
  }
}

async function savePermissions() {
  if (!currentRole.value || permissionsReadOnly.value) return
  permSaving.value = true
  try {
    const res = await roleApi.setPermissions(currentRole.value.id, [...selectedCodes.value])
    if (res?.skipped) {
      ElMessage.warning(res.reason || '保存已忽略')
    } else {
      ElMessage.success('权限已保存')
    }
    permDialogVisible.value = false
  } finally {
    permSaving.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #94a3b8; }

.perm-readonly-alert { margin-bottom: 12px; }

/* ─── 权限配置弹窗 ─── */
.perm-body {
  max-height: 60vh;
  overflow-y: auto;
  padding-right: 4px;
}

.perm-module {
  margin-bottom: 16px;
  border: 1px solid rgba(255, 255, 255, 0.07);
  border-radius: 8px;
  overflow: hidden;
}

.perm-module-header {
  background: rgba(255, 255, 255, 0.04);
  padding: 10px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.module-label {
  font-size: 13px;
  font-weight: 600;
  color: #e2e8f0;
}

.perm-items {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 2px;
  padding: 10px 16px;
}

.perm-items .el-checkbox {
  display: flex;
  align-items: flex-start;
  padding: 6px 0;
  height: auto;
  margin-right: 0;
}

.perm-name {
  display: block;
  font-size: 13px;
  color: #cbd5e1;
}

.perm-code {
  display: block;
  font-size: 11px;
  color: #6b7280;
  font-family: 'Courier New', monospace;
  margin-top: 1px;
}

.perm-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.perm-count {
  font-size: 13px;
  color: #6b7280;
}
</style>
