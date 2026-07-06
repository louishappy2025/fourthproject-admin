<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>角色管理</h2>
      <el-button v-if="canCreate" type="primary" :icon="Plus" @click="openForm(null)">新增角色</el-button>
    </div>

    <div class="table-card">
      <el-table v-loading="loading" :data="list" stripe>
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="角色名称" prop="roleName" min-width="140" />
        <el-table-column label="角色代码" prop="roleCode" min-width="160">
          <template #default="{ row }"><span class="mono-text">{{ row.roleCode }}</span></template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="220" fixed="right">
          <template #default="{ row }">
            <el-button v-if="canSetPermissions" text type="primary" size="small" @click="openPermissions(row)">配置权限</el-button>
            <el-button v-if="canUpdate" text type="warning" size="small" @click="openForm(row)">编辑</el-button>
            <el-button v-if="canDelete" text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑角色' : '新增角色'" width="420px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="角色名称" prop="roleName">
          <el-input v-model="form.roleName" placeholder="如：财务" />
        </el-form-item>
        <el-form-item v-if="!isEdit" label="角色代码" prop="roleCode">
          <el-input v-model="form.roleCode" placeholder="如：finance（商户内唯一）" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="permDialogVisible"
      :title="`配置权限 — ${currentRole?.roleName}`"
      width="680px"
      :close-on-click-modal="false"
      top="4vh"
    >
      <el-input
        v-model="permSearch"
        placeholder="搜索权限名称、code 或分组"
        clearable
        class="perm-search"
      >
        <template #prefix>
          <el-icon><Search /></el-icon>
        </template>
      </el-input>
      <div v-loading="permLoading" class="perm-body">
        <div v-for="(perms, groupCode) in filteredGroupedByGroup" :key="groupCode" class="perm-group">
          <div class="perm-group-header">
            <el-checkbox
              :model-value="isGroupChecked(perms)"
              :indeterminate="isGroupIndeterminate(perms)"
              @change="toggleGroup(perms, $event as boolean)"
            >
              <span class="group-label">{{ groupLabel(groupCode) }}</span>
              <span class="perm-level-tag">分组</span>
            </el-checkbox>
            <span class="perm-stat">{{ groupSelectedCount(perms) }} / {{ perms.length }}</span>
          </div>
          <div class="perm-items">
            <el-checkbox
              v-for="p in perms"
              :key="p.permissionCode"
              :model-value="selectedCodes.has(p.permissionCode)"
              class="perm-item-checkbox"
              @change="toggleCode(p.permissionCode, $event as boolean)"
            >
              <span class="perm-item-content">
                <span class="perm-name" :title="p.permissionCode">{{ p.permissionName }}</span>
                <code class="perm-code">{{ p.permissionCode }}</code>
              </span>
            </el-checkbox>
          </div>
        </div>
        <el-empty v-if="Object.keys(filteredGroupedByGroup).length === 0" :description="permSearch.trim() ? '无匹配权限' : '暂无权限数据'" />
      </div>
      <template #footer>
        <div class="perm-footer">
          <span class="perm-count">已选 {{ selectedCodes.size }} 项</span>
          <div>
            <el-button @click="permDialogVisible = false">取消</el-button>
            <el-button type="primary" :loading="permSaving" @click="savePermissions">保存</el-button>
          </div>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus, Search } from '@element-plus/icons-vue'
import { merchantSystemApi } from '@/api/merchantSystem'
import { useAuthStore } from '@/stores/auth'
import type { Role, Permission } from '@/types'

const authStore = useAuthStore()
const canCreate = computed(() => authStore.hasPermission('merchant.system.role.create'))
const canUpdate = computed(() => authStore.hasPermission('merchant.system.role.update'))
const canDelete = computed(() => authStore.hasPermission('merchant.system.role.delete'))
const canSetPermissions = computed(() => authStore.hasPermission('merchant.system.role.set_permissions'))

const list = ref<Role[]>([])
const loading = ref(false)

async function loadData() {
  loading.value = true
  try {
    list.value = await merchantSystemApi.getRoles()
  } finally {
    loading.value = false
  }
}

const dialogVisible = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const editId = ref(0)
const formRef = ref<FormInstance>()
const form = reactive({ roleName: '', roleCode: '' })
const rules: FormRules = {
  roleName: [{ required: true, message: '请输入角色名称' }],
  roleCode: [{ required: true, message: '请输入角色代码' }],
}

function openForm(row: Role | null) {
  isEdit.value = !!row
  if (row) {
    editId.value = row.id
    form.roleName = row.roleName
    form.roleCode = row.roleCode
  } else {
    editId.value = 0
    form.roleName = ''
    form.roleCode = ''
  }
  dialogVisible.value = true
}

async function handleSave() {
  if (!form.roleName.trim()) {
    ElMessage.warning('请输入角色名称')
    return
  }
  if (!isEdit.value && !form.roleCode.trim()) {
    ElMessage.warning('请输入角色代码')
    return
  }
  saving.value = true
  try {
    if (isEdit.value) {
      await merchantSystemApi.updateRole(editId.value, { roleName: form.roleName })
    } else {
      await merchantSystemApi.createRole({ roleName: form.roleName, roleCode: form.roleCode })
    }
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } finally {
    saving.value = false
  }
}

async function handleDelete(row: Role) {
  await ElMessageBox.confirm(`确认删除角色「${row.roleName}」？`, '删除确认', { type: 'warning' })
  await merchantSystemApi.deleteRole(row.id)
  ElMessage.success('删除成功')
  loadData()
}

const GROUP_LABELS: Record<string, string> = {
  'merchant.self': '账户设置',
  'merchant.order': '代收订单',
  'merchant.withdraw': '代付订单',
  'merchant.ledger': '资金流水',
  'merchant.usdt_recharge': 'U充值',
  'merchant.prepay': '预付借款',
  'merchant.report': '商户报表',
  'merchant.bill': '账单',
  'merchant.system.user': '子账号',
  'merchant.system.role': '角色管理',
}

function groupLabel(groupCode: string) {
  return GROUP_LABELS[groupCode] ?? groupCode
}

const permDialogVisible = ref(false)
const permLoading = ref(false)
const permSaving = ref(false)
const permSearch = ref('')
const currentRole = ref<Role | null>(null)
const allPermissions = ref<Permission[]>([])
const selectedCodes = ref(new Set<string>())

const groupedByGroup = computed(() => {
  const result: Record<string, Permission[]> = {}
  for (const p of allPermissions.value) {
    const gc = p.groupCode ?? 'merchant'
    if (!result[gc]) result[gc] = []
    result[gc].push(p)
  }
  for (const gc in result) {
    result[gc].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
  }
  return result
})

const filteredGroupedByGroup = computed(() => {
  const q = permSearch.value.trim().toLowerCase()
  if (!q) return groupedByGroup.value

  const result: Record<string, Permission[]> = {}
  for (const [groupCode, perms] of Object.entries(groupedByGroup.value)) {
    const groupName = groupLabel(groupCode).toLowerCase()
    const filtered = perms.filter(p =>
      p.permissionName.toLowerCase().includes(q) ||
      p.permissionCode.toLowerCase().includes(q) ||
      groupName.includes(q) ||
      groupCode.toLowerCase().includes(q),
    )
    if (filtered.length) result[groupCode] = filtered
  }
  return result
})

function isGroupChecked(perms: Permission[]) {
  return perms.length > 0 && perms.every(p => selectedCodes.value.has(p.permissionCode))
}

function isGroupIndeterminate(perms: Permission[]) {
  const count = perms.filter(p => selectedCodes.value.has(p.permissionCode)).length
  return count > 0 && count < perms.length
}

function groupSelectedCount(perms: Permission[]) {
  return perms.filter(p => selectedCodes.value.has(p.permissionCode)).length
}

function toggleGroup(perms: Permission[], checked: boolean) {
  const next = new Set(selectedCodes.value)
  perms.forEach(p => (checked ? next.add(p.permissionCode) : next.delete(p.permissionCode)))
  selectedCodes.value = next
}

function toggleCode(code: string, checked: boolean) {
  const next = new Set(selectedCodes.value)
  if (checked) next.add(code)
  else next.delete(code)
  selectedCodes.value = next
}

async function openPermissions(role: Role) {
  currentRole.value = role
  permSearch.value = ''
  permDialogVisible.value = true
  permLoading.value = true
  try {
    const defs = await merchantSystemApi.getPermissions()
    const codes = new Set<string>()
    try {
      const data = await merchantSystemApi.getRolePermissions(role.id)
      for (const moduleNode of data.tree) {
        for (const group of moduleNode.groups) {
          for (const perm of group.permissions) {
            if (perm.granted) codes.add(perm.permissionCode)
          }
        }
      }
    } catch { /* 无 GET 权限树时从空勾选开始 */ }
    allPermissions.value = defs
    selectedCodes.value = codes
  } finally {
    permLoading.value = false
  }
}

async function savePermissions() {
  if (!currentRole.value) return
  permSaving.value = true
  try {
    await merchantSystemApi.setRolePermissions(currentRole.value.id, [...selectedCodes.value])
    ElMessage.success('权限已保存')
    permDialogVisible.value = false
  } finally {
    permSaving.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #94a3b8; }

.perm-search {
  margin-bottom: 12px;
}

.perm-body {
  max-height: 65vh;
  overflow-y: auto;
  padding-right: 4px;
}

.perm-group {
  margin-bottom: 12px;
  border: 1px solid #dbeafe;
  border-radius: 10px;
  overflow: hidden;
  background: #fff;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);
}

.perm-group-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 14px;
  background: linear-gradient(90deg, #eff6ff 0%, #f8fafc 100%);
  border-bottom: 1px solid #dbeafe;
  border-left: 4px solid #3b82f6;
}

.perm-group-header .el-checkbox {
  flex: 1;
  min-width: 0;
}

.group-label {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}

.perm-level-tag {
  display: inline-block;
  margin-left: 8px;
  padding: 0 6px;
  font-size: 10px;
  font-weight: 500;
  line-height: 18px;
  color: #2563eb;
  background: #dbeafe;
  border-radius: 4px;
  vertical-align: middle;
}

.perm-stat {
  flex-shrink: 0;
  font-size: 12px;
  color: #64748b;
  background: #fff;
  border: 1px solid #e2e8f0;
  padding: 2px 10px;
  border-radius: 999px;
  font-variant-numeric: tabular-nums;
}

.perm-items {
  display: flex;
  flex-direction: column;
  padding: 4px 10px 8px 16px;
  background: #f8fafc;
}

.perm-item-checkbox {
  display: flex !important;
  align-items: center;
  width: 100%;
  height: auto !important;
  margin: 0 !important;
  padding: 7px 8px;
  border-radius: 6px;
  border-bottom: 1px dashed #e2e8f0;
  background: #fff;
}
.perm-item-checkbox:last-child {
  border-bottom: none;
}
.perm-item-checkbox:hover {
  background: #f8fafc;
}

.perm-item-checkbox :deep(.el-checkbox__label) {
  flex: 1;
  min-width: 0;
  padding-left: 8px;
  line-height: 1.4;
}

.perm-item-content {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  width: 100%;
  min-width: 0;
}

.perm-name {
  font-size: 13px;
  font-weight: 500;
  color: #1e293b;
  width: 100%;
}

.perm-code {
  display: none;
  font-size: 11px;
  color: #64748b;
  font-family: ui-monospace, 'Courier New', monospace;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  padding: 1px 6px;
  border-radius: 4px;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.perm-item-checkbox:hover .perm-code {
  display: inline-block;
}

.perm-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
}
.perm-count { font-size: 13px; color: #64748b; }
</style>
