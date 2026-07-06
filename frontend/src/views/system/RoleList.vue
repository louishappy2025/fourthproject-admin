<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>角色管理</h2>
      <el-button v-if="canCreate" type="primary" :icon="Plus" @click="openForm(null)">新增角色</el-button>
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
        <el-table-column v-if="authStore.isSuperAdmin" label="归属" min-width="100" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.tenantId == null" type="warning" size="small">系统级</el-tag>
            <el-tag v-else type="info" size="small">租户 {{ row.tenantId }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="角色名称" prop="roleName" min-width="140" />
        <el-table-column label="角色代码" prop="roleCode" min-width="140">
          <template #default="{ row }"><span class="mono-text">{{ row.roleCode }}</span></template>
        </el-table-column>
        <el-table-column label="状态" min-width="80" align="center">
          <template #default="{ row }">
            <el-switch
              v-if="canToggleStatus(row)"
              v-model="row.status"
              :active-value="1"
              :inactive-value="0"
              @change="toggleStatus(row)"
            />
            <el-tag v-else :type="row.status ? 'success' : 'danger'" size="small">{{ row.status ? '启用' : '禁用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="200" fixed="right">
          <template #default="{ row }">
            <el-button v-if="canSetPermissions(row)" text type="primary" size="small" @click="openPermissions(row)">配置权限</el-button>
            <el-button v-if="canUpdate(row)" text type="warning" size="small" @click="openForm(row)">编辑</el-button>
            <el-button v-if="canDelete(row)" text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
            <span v-if="isReadOnlyRow(row)" class="text-muted">只读</span>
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

    <!-- 配置权限弹窗（三级树：module → groupCode → permissionCode；super_admin 只读） -->
    <el-dialog
      v-model="permDialogVisible"
      :title="`配置权限 — ${currentRole?.roleName}`"
      width="760px"
      :close-on-click-modal="false"
      top="4vh"
    >
      <el-alert
        v-if="permissionsReadOnly"
        type="info"
        :closable="false"
        show-icon
        class="perm-readonly-alert"
        title="此角色为系统封印角色，权限已固定不可修改；下方为只读展示。"
      />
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
        <!-- 第一层：module -->
        <div v-for="(groups, module) in filteredGroupedByModule" :key="module" class="perm-module">
          <div class="perm-module-header">
            <el-checkbox
              :disabled="permissionsReadOnly"
              :model-value="isModuleChecked(module)"
              :indeterminate="isModuleIndeterminate(module)"
              @change="toggleModule(module, $event as boolean)"
            >
              <span class="module-label">{{ moduleLabel(module) }}</span>
              <span class="perm-level-tag">模块</span>
            </el-checkbox>
            <span class="perm-stat">{{ moduleSelectedCount(module) }} / {{ modulePerms(module).length }}</span>
          </div>
          <!-- 第二层：groupCode -->
          <div class="perm-groups">
            <div v-for="(perms, groupCode) in groups" :key="groupCode" class="perm-group">
              <div class="perm-group-header">
                <el-checkbox
                  :disabled="permissionsReadOnly"
                  :model-value="isGroupChecked(perms)"
                  :indeterminate="isGroupIndeterminate(perms)"
                  @change="toggleGroup(perms, $event as boolean)"
                >
                  <span class="group-label">{{ groupLabel(groupCode) }}</span>
                  <span class="perm-level-tag perm-level-tag--sub">分组</span>
                </el-checkbox>
                <span class="perm-stat perm-stat--sub">{{ groupSelectedCount(perms) }} / {{ perms.length }}</span>
              </div>
              <!-- 第三层：permissionCode -->
              <div class="perm-items">
                <el-checkbox
                  v-for="p in perms"
                  :key="p.permissionCode"
                  :disabled="permissionsReadOnly"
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
          </div>
        </div>
        <el-empty v-if="Object.keys(filteredGroupedByModule).length === 0" :description="permSearch.trim() ? '无匹配权限' : '暂无权限数据'" />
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
import { Plus, Search } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { roleApi } from '@/api/system'
import { useAuthStore } from '@/stores/auth'
import type { Role, RoleForm, RoleQuery, Permission } from '@/types'

const authStore = useAuthStore()

const SEALED_ROLE_CODES = new Set(['super_admin', 'merchant_user'])

const canCreate = computed(() => authStore.hasPermission('system.role.create'))

function isSealedRole(row: Role) {
  return SEALED_ROLE_CODES.has(row.roleCode)
}

/** 超管仅可写系统级角色；租户管理员可写本租户角色 */
function isWritableRole(row: Role) {
  if (isSealedRole(row)) return false
  if (authStore.isSuperAdmin) return row.tenantId == null
  return true
}

function isReadOnlyRow(row: Role) {
  return !canUpdate(row) && !canDelete(row) && !canSetPermissions(row)
}

function canUpdate(row: Role) {
  return authStore.hasPermission('system.role.update') && isWritableRole(row)
}

function canDelete(row: Role) {
  return authStore.hasPermission('system.role.delete') && isWritableRole(row)
}

function canToggleStatus(row: Role) {
  return authStore.hasPermission('system.role.update') && isWritableRole(row)
}

function canSetPermissions(row: Role) {
  return authStore.hasPermission('system.role.set_permissions')
}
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
  if (row && !canUpdate(row)) return
  if (!row && !canCreate.value) return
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
    const payload = { roleName: form.roleName, roleCode: form.roleCode, status: form.status }
    if (isEdit.value && form.id) {
      await roleApi.update(form.id, payload)
    } else {
      await roleApi.create(payload)
    }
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
const permSearch = ref('')
const currentRole = ref<Role | null>(null)
const roleLocked = ref(false)
const allPermissions = ref<Permission[]>([])
const selectedCodes = ref(new Set<string>())

/** locked = true 表示 super_admin / merchant_user 封印角色，前端禁止编辑 */
const permissionsReadOnly = computed(() => roleLocked.value)

/** 服务端返回的 moduleName 映射（每次打开权限弹窗时更新） */
const serverModuleNames: Record<string, string> = {}
/** 服务端返回的 groupName 映射（每次打开权限弹窗时更新） */
const serverGroupNames: Record<string, string> = {}

const MODULE_LABELS: Record<string, string> = {
  system: '系统管理',
  pay: '代收业务',
  withdraw: '代付业务',
  analytics: '数据统计',
  finance: '账单账本',
  log: '日志',
  realtime: '实时监控',
  merchant: '商户门户',
}

const GROUP_LABELS: Record<string, string> = {
  'system.user': '管理员账号',
  'system.role': '角色管理',
  'system.agent': '代理管理',
  'system.config': '系统配置',
  'system.robot': '机器人配置',
  'system.ip_lock': 'IP 封锁',
  'system.monitor': '监控日志',
  'pay.supplier': '代收供应商',
  'pay.channel': '代收通道',
  'pay.product': '代收产品',
  'pay.merchant': '代收商户',
  'pay.order': '代收订单',
  'withdraw.supplier': '代付供应商',
  'withdraw.channel': '代付通道',
  'withdraw.product': '代付产品',
  'withdraw.merchant': '代付商户',
  'withdraw.order': '代付订单',
  'withdraw.df_admin': '代付管理员',
  'analytics': '数据统计',
  'ledger': '账本流水',
  'bill': '账单管理',
  'finance.report': '财务报表',
  'finance.prepay': '预付借款',
  'finance.usdt_recharge': 'U 充值',
  'log': 'API 日志',
  'realtime': '实时监控',
}

function moduleLabel(module: string) {
  return serverModuleNames[module] ?? MODULE_LABELS[module] ?? module
}

function groupLabel(groupCode: string) {
  return serverGroupNames[groupCode] ?? GROUP_LABELS[groupCode] ?? groupCode
}

/**
 * 三级树：module → groupCode → Permission[]
 * 权限在同一 groupCode 内按 sortOrder 排序
 */
const groupedByModule = computed(() => {
  const result: Record<string, Record<string, Permission[]>> = {}
  for (const p of allPermissions.value) {
    const gc = p.groupCode ?? p.module
    if (!result[p.module]) result[p.module] = {}
    if (!result[p.module][gc]) result[p.module][gc] = []
    result[p.module][gc].push(p)
  }
  for (const module in result) {
    for (const groupCode in result[module]) {
      result[module][groupCode].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    }
  }
  return result
})

const filteredGroupedByModule = computed(() => {
  const q = permSearch.value.trim().toLowerCase()
  if (!q) return groupedByModule.value

  const result: Record<string, Record<string, Permission[]>> = {}
  for (const [module, groups] of Object.entries(groupedByModule.value)) {
    const moduleName = moduleLabel(module).toLowerCase()
    for (const [groupCode, perms] of Object.entries(groups)) {
      const groupName = groupLabel(groupCode).toLowerCase()
      const filtered = perms.filter(p =>
        p.permissionName.toLowerCase().includes(q) ||
        p.permissionCode.toLowerCase().includes(q) ||
        groupName.includes(q) ||
        moduleName.includes(q) ||
        groupCode.toLowerCase().includes(q) ||
        module.toLowerCase().includes(q),
      )
      if (filtered.length) {
        if (!result[module]) result[module] = {}
        result[module][groupCode] = filtered
      }
    }
  }
  return result
})

/** 获取某 module 下全部权限列表 */
function modulePerms(module: string): Permission[] {
  return Object.values(groupedByModule.value[module] ?? {}).flat()
}

function isModuleChecked(module: string) {
  const perms = modulePerms(module)
  return perms.length > 0 && perms.every(p => selectedCodes.value.has(p.permissionCode))
}

function isModuleIndeterminate(module: string) {
  const perms = modulePerms(module)
  const count = perms.filter(p => selectedCodes.value.has(p.permissionCode)).length
  return count > 0 && count < perms.length
}

function isGroupChecked(perms: Permission[]) {
  return perms.length > 0 && perms.every(p => selectedCodes.value.has(p.permissionCode))
}

function isGroupIndeterminate(perms: Permission[]) {
  const count = perms.filter(p => selectedCodes.value.has(p.permissionCode)).length
  return count > 0 && count < perms.length
}

function moduleSelectedCount(module: string) {
  return modulePerms(module).filter(p => selectedCodes.value.has(p.permissionCode)).length
}

function groupSelectedCount(perms: Permission[]) {
  return perms.filter(p => selectedCodes.value.has(p.permissionCode)).length
}

function toggleModule(module: string, checked: boolean) {
  if (permissionsReadOnly.value) return
  const perms = modulePerms(module)
  const next = new Set(selectedCodes.value)
  perms.forEach(p => checked ? next.add(p.permissionCode) : next.delete(p.permissionCode))
  selectedCodes.value = next
}

function toggleGroup(perms: Permission[], checked: boolean) {
  if (permissionsReadOnly.value) return
  const next = new Set(selectedCodes.value)
  perms.forEach(p => checked ? next.add(p.permissionCode) : next.delete(p.permissionCode))
  selectedCodes.value = next
}

/** 商户写子权限（toggle_status/adjust_balance/set_rate/set_channel）依赖 view 权限；勾选时自动联动 */
const MERCHANT_SUB_ACTIONS = new Set(['toggle_status', 'adjust_balance', 'set_rate', 'set_channel'])
const MERCHANT_MODULES = new Set(['pay', 'withdraw'])

function toggleCode(code: string, checked: boolean) {
  if (permissionsReadOnly.value) return
  const next = new Set(selectedCodes.value)
  if (checked) {
    next.add(code)
    // 自动联动：勾选商户子权限时同步勾选对应 view
    const parts = code.split('.')
    if (parts.length === 3 && MERCHANT_MODULES.has(parts[0]) && MERCHANT_SUB_ACTIONS.has(parts[2])) {
      const viewCode = `${parts[0]}.${parts[1]}.view`
      if (!next.has(viewCode)) {
        next.add(viewCode)
        const viewPerm = allPermissions.value.find(p => p.permissionCode === viewCode)
        ElMessage.info(`已自动勾选「${viewPerm?.permissionName ?? viewCode}」（列表页依赖此权限）`)
      }
    }
  } else {
    next.delete(code)
  }
  selectedCodes.value = next
}

async function openPermissions(role: Role) {
  currentRole.value = role
  permSearch.value = ''
  permDialogVisible.value = true
  permLoading.value = true
  try {
    const data = await roleApi.getPermissions(role.id)
    roleLocked.value = data.locked

    // 从树结构展平权限列表，同时记录服务端返回的 moduleName / groupName
    const perms: Permission[] = []
    const codes = new Set<string>()
    for (const moduleNode of data.tree) {
      serverModuleNames[moduleNode.module] = moduleNode.moduleName
      for (const group of moduleNode.groups) {
        serverGroupNames[group.groupCode] = group.groupName
        for (const perm of group.permissions) {
          perms.push({
            id: 0,
            permissionCode: perm.permissionCode,
            permissionName: perm.permissionName,
            module: moduleNode.module,
            groupCode: group.groupCode,
            description: perm.description,
            sortOrder: perm.sortOrder,
          })
          if (perm.granted) codes.add(perm.permissionCode)
        }
      }
    }
    allPermissions.value = perms
    selectedCodes.value = codes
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
      ElMessage.success('权限已保存，后端立即生效')
      ElMessage.info({ message: '如被影响的用户当前在线，其 UI 将在下次 API 返回 403 时自动同步，或手动刷新页面后立即生效', duration: 6000 })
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
.text-muted { color: #94a3b8; font-size: 12px; }

.perm-readonly-alert { margin-bottom: 12px; }

.perm-search {
  margin-bottom: 12px;
}

/* ─── 权限配置弹窗 ─── */
.perm-body {
  max-height: 65vh;
  overflow-y: auto;
  padding-right: 4px;
}

/* 第一层：module */
.perm-module {
  margin-bottom: 16px;
  border: 1px solid #dbeafe;
  border-radius: 10px;
  overflow: hidden;
  background: #fff;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);
}

.perm-module-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background: linear-gradient(90deg, #eff6ff 0%, #f8fafc 100%);
  padding: 12px 16px;
  border-bottom: 1px solid #dbeafe;
  border-left: 4px solid #3b82f6;
}

.perm-module-header .el-checkbox {
  flex: 1;
  min-width: 0;
}

.module-label {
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

.perm-level-tag--sub {
  color: #475569;
  background: #e2e8f0;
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

.perm-stat--sub {
  font-size: 11px;
  padding: 1px 8px;
}

/* 第二层：groupCode */
.perm-groups {
  padding: 10px 12px 12px;
  background: #f8fafc;
}

.perm-group {
  margin-bottom: 10px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #fff;
  overflow: hidden;
}
.perm-group:last-child {
  margin-bottom: 0;
}

.perm-group-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 12px 8px 14px;
  background: #f1f5f9;
  border-bottom: 1px solid #e2e8f0;
  border-left: 3px solid #64748b;
}

.perm-group-header .el-checkbox {
  flex: 1;
  min-width: 0;
}

.group-label {
  font-size: 13px;
  font-weight: 600;
  color: #334155;
}

/* 第三层：permissionCode */
.perm-items {
  display: flex;
  flex-direction: column;
  padding: 4px 10px 6px 18px;
}

.perm-item-checkbox {
  display: flex !important;
  align-items: center;
  width: 100%;
  height: auto !important;
  margin: 0 !important;
  padding: 7px 8px;
  border-radius: 6px;
  border-bottom: 1px dashed #f1f5f9;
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
  align-items: center;
  justify-content: space-between;
}

.perm-count {
  font-size: 13px;
  color: #6b7280;
}
</style>
