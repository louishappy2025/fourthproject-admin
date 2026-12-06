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
        placeholder="搜索权限名称或分组"
        clearable
        class="perm-search"
      >
        <template #prefix>
          <el-icon><Search /></el-icon>
        </template>
      </el-input>
      <div v-loading="permLoading" class="perm-body">
        <section
          v-for="(perms, groupCode) in filteredGroupedByGroup"
          :key="groupCode"
          class="perm-tree-group perm-tree-group--root"
        >
          <div class="perm-tree-group-head">
            <el-checkbox
              :model-value="isGroupChecked(perms)"
              :indeterminate="isGroupIndeterminate(perms)"
              @change="toggleGroup(perms, $event as boolean)"
            >
              <span class="perm-tree-label perm-tree-label--module">{{ groupLabel(groupCode) }}</span>
            </el-checkbox>
            <span class="perm-tree-count">{{ groupSelectedCount(perms) }} / {{ perms.length }}</span>
          </div>
          <div class="perm-tree-grid">
            <el-checkbox
              v-for="p in perms"
              :key="p.permissionCode"
              :model-value="selectedCodes.has(p.permissionCode)"
              class="perm-tree-item"
              @change="toggleCode(p.permissionCode, $event as boolean)"
            >
              {{ p.permissionName }}
            </el-checkbox>
          </div>
        </section>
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

/** 与后端 RoleCode 及 tenant_admin、root 对齐；比较时忽略大小写和首尾空格 */
const RESERVED_ROLE_CODES = new Set([
  'super_admin',
  'admin',
  'tenant_admin',
  'root',
  'merchant_user',
  'merchant_api',
  'agent_user',
  'code_merchant',
  'system',
])
const RESERVED_ROLE_CODE_MESSAGE = '该角色编码为系统保留编码，请换一个'

function isReservedRoleCode(roleCode: string) {
  return RESERVED_ROLE_CODES.has(roleCode.trim().toLowerCase())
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
  const roleCode = form.roleCode.trim()
  if (!isEdit.value && !roleCode) {
    ElMessage.warning('请输入角色代码')
    return
  }
  if (!isEdit.value && isReservedRoleCode(roleCode)) {
    ElMessage.warning(RESERVED_ROLE_CODE_MESSAGE)
    return
  }
  saving.value = true
  try {
    if (isEdit.value) {
      await merchantSystemApi.updateRole(editId.value, { roleName: form.roleName })
    } else {
      await merchantSystemApi.createRole({ roleName: form.roleName, roleCode })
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
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }

.perm-search {
  margin-bottom: 12px;
}

.perm-body {
  max-height: 65vh;
  overflow-y: auto;
  padding-right: 4px;
}

.perm-tree-group--root {
  margin-bottom: 18px;
  padding-bottom: 12px;
  border-bottom: 1px solid #e2e8f0;
}
.perm-tree-group--root:last-child {
  margin-bottom: 0;
  padding-bottom: 0;
  border-bottom: none;
}

.perm-tree-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 4px 0 10px;
}
.perm-tree-group-head .el-checkbox {
  flex: 1;
  min-width: 0;
}

.perm-tree-label {
  font-size: 13px;
  font-weight: 600;
  color: #334155;
}
.perm-tree-label--module {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}

.perm-tree-count {
  flex-shrink: 0;
  font-size: 12px;
  color: #334155;
  font-variant-numeric: tabular-nums;
}

.perm-tree-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2px 20px;
  padding-left: 4px;
}

.perm-tree-item {
  display: flex !important;
  align-items: flex-start;
  width: 100%;
  height: auto !important;
  margin: 0 !important;
  padding: 5px 4px;
  border-radius: 4px;
}
.perm-tree-item:hover {
  background: #f8fafc;
}
.perm-tree-item :deep(.el-checkbox__label) {
  font-size: 13px;
  line-height: 1.45;
  color: #1e293b;
  white-space: normal;
  word-break: break-word;
}

.perm-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
}
.perm-count { font-size: 13px; color: #334155; }
</style>
