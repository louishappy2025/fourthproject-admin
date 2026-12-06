<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>用户管理</h2>
      <div class="title-actions">
        <el-button v-if="canKickAll" type="danger" plain @click="handleKickAll">强制所有账号下线</el-button>
        <el-button v-if="canCreate" type="success" :icon="Plus" @click="merchantUserDialogRef?.open()">新增商户账号</el-button>
        <el-button v-if="canCreate" type="primary" :icon="Plus" @click="openCreateForm">新增用户</el-button>
      </div>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="用户名">
        <el-input v-model="query.username" placeholder="请输入" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="角色">
        <el-select v-model="query.roleId" placeholder="全部" clearable filterable style="width: 160px">
          <el-option v-for="r in roleOptions" :key="r.id" :label="r.roleName" :value="r.id" />
        </el-select>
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
        <el-table-column v-if="authStore.isSuperAdmin" label="账号类型" min-width="100" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.roleCode === 'merchant_user'" type="success" size="small">商户账号</el-tag>
            <el-tag v-else-if="row.tenantId == null" type="warning" size="small">平台账号</el-tag>
            <el-tag v-else type="info" size="small">租户 {{ row.tenantId }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="用户名" prop="username" min-width="140" />
        <el-table-column label="角色" prop="roleName" min-width="120" show-overflow-tooltip />
        <el-table-column label="角色代码" prop="roleCode" min-width="120" show-overflow-tooltip />
        <el-table-column label="商户账号" prop="merchantAccount" min-width="130" show-overflow-tooltip>
          <template #default="{ row }">{{ row.merchantAccount || '-' }}</template>
        </el-table-column>
        <el-table-column label="状态" min-width="80" align="center">
          <template #default="{ row }">
            <el-switch
              v-if="canToggleStatus"
              v-model="row.status"
              :active-value="1"
              :inactive-value="0"
              @change="toggleStatus(row)"
            />
            <el-tag v-else :type="row.status ? 'success' : 'danger'" size="small">{{ row.status ? '启用' : '禁用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="谷歌" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.googleBound ? 'success' : 'warning'" size="small">
              {{ row.googleBound ? '已绑定' : '未绑定' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="最后登录" prop="lastLoginAt" min-width="160" />
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="420" fixed="right">
          <template #default="{ row }">
            <el-button v-if="canToggleStatus" text type="danger" size="small" @click="handleKick(row)">强制下线</el-button>
            <el-button v-if="canResetPassword" text type="warning" size="small" @click="openResetPwd(row)">重置密码</el-button>
            <el-button v-if="canResetGoogle && !row.googleBound" text type="warning" size="small" @click="handleIssueActivation(row)">签发激活码</el-button>
            <el-button v-if="canResetGoogle && row.googleBound" text type="danger" size="small" @click="handleResetGoogle(row)">重置谷歌</el-button>
            <el-button v-if="canDeleteRow(row)" text type="danger" size="small" @click="openDelete(row)">删除</el-button>
            <span v-if="!canToggleStatus && !canResetPassword && !canResetGoogle && !canDeleteRow(row)" class="text-muted">—</span>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <!-- 新增用户 -->
    <el-dialog v-model="createVisible" title="新增用户" width="480px">
      <el-form ref="createFormRef" :model="createForm" :rules="createRules" label-width="100px">
        <el-form-item v-if="authStore.isSuperAdmin" label="目标租户ID">
          <el-input-number
            v-model="createForm.tenantId"
            :min="1"
            :controls="false"
            clearable
            placeholder="留空=平台账号"
            style="width: 100%"
          />
          <div class="form-hint">绑定租户时，须选择该租户下的角色（不可选平台超级管理员）</div>
        </el-form-item>
        <el-form-item label="用户名" prop="username">
          <el-input v-model="createForm.username" placeholder="请输入" />
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input v-model="createForm.password" type="password" placeholder="请输入" show-password />
        </el-form-item>
        <el-form-item label="角色" prop="roleId">
          <el-select v-model="createForm.roleId" filterable placeholder="请选择角色" style="width: 100%">
            <el-option v-for="r in roleOptions" :key="r.id" :label="r.roleName" :value="r.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleCreate">创建</el-button>
      </template>
    </el-dialog>

    <CreateMerchantUserDialog ref="merchantUserDialogRef" @created="loadData" />
    <ActivationCodeDialog ref="activationDialogRef" />

    <!-- 删除用户 -->
    <el-dialog v-model="deleteVisible" title="删除管理员账号" width="420px" :close-on-click-modal="false">
      <p class="delete-warning">
        确认删除用户「{{ deleteTarget?.username }}」？此操作不可恢复。
      </p>
      <el-form ref="deleteFormRef" :model="deleteForm" :rules="deleteRules" label-width="110px">
        <el-form-item label="谷歌验证码" prop="googleCode">
          <el-input
            v-model="deleteForm.googleCode"
            placeholder="请输入您自己的 6 位谷歌验证码"
            maxlength="6"
            autocomplete="off"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="deleteVisible = false">取消</el-button>
        <el-button type="danger" :loading="saving" @click="handleDelete">确认删除</el-button>
      </template>
    </el-dialog>

    <!-- 重置密码 -->
    <el-dialog v-model="resetPwdVisible" title="重置密码" width="380px">
      <el-form ref="resetFormRef" :model="resetForm" :rules="resetRules" label-width="90px">
        <el-form-item label="新密码" prop="newPassword">
          <el-input v-model="resetForm.newPassword" type="password" placeholder="请输入新密码" show-password />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="resetPwdVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleResetPwd">确认重置</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import CreateMerchantUserDialog from '@/components/system/CreateMerchantUserDialog.vue'
import ActivationCodeDialog from '@/components/common/ActivationCodeDialog.vue'
import { rejectLongPassword } from '@/utils/password'
import { userApi, roleApi } from '@/api/system'
import { useAuthStore } from '@/stores/auth'
import type { SystemUser, SystemUserForm, SystemUserQuery, RoleOption } from '@/types'

const authStore = useAuthStore()
const router = useRouter()

const canCreate = computed(() => authStore.hasPermission('system.user.create'))
const canToggleStatus = computed(() => authStore.hasPermission('system.user.toggle_status'))
const canKickAll = computed(() => canToggleStatus.value && authStore.isSuperAdmin)
const canResetPassword = computed(() => authStore.hasPermission('system.user.reset_password'))
const canResetGoogle = computed(() => authStore.hasPermission('system.user.reset_google'))
const canDelete = computed(() => authStore.hasPermission('system.user.delete'))

function canDeleteRow(row: SystemUser): boolean {
  if (!canDelete.value) return false
  if (row.roleCode === 'super_admin') return false
  if (authStore.user?.adminUserId === row.id) return false
  return true
}

const list = ref<SystemUser[]>([])
const total = ref(0)
const loading = ref(false)
const saving = ref(false)
const createVisible = ref(false)
const resetPwdVisible = ref(false)
const deleteVisible = ref(false)
const currentUserId = ref(0)
const deleteTarget = ref<SystemUser | null>(null)
const createFormRef = ref<FormInstance>()
const resetFormRef = ref<FormInstance>()
const deleteFormRef = ref<FormInstance>()
const merchantUserDialogRef = ref<InstanceType<typeof CreateMerchantUserDialog> | null>(null)
const activationDialogRef = ref<InstanceType<typeof ActivationCodeDialog> | null>(null)
const query = reactive<SystemUserQuery>({ pageNumber: 1, pageSize: 20 })
const roleOptions = ref<RoleOption[]>([])

const createForm = reactive<SystemUserForm>({ username: '', password: '', roleId: undefined, tenantId: undefined })
const resetForm = reactive({ newPassword: '' })
const deleteForm = reactive({ googleCode: '' })
const createRules: FormRules = {
  username: [{ required: true, message: '请输入用户名' }],
  password: [
    { required: true, min: 6, message: '密码至少6位' },
    { validator: (_rule, value, callback) => { if (!rejectLongPassword(value, callback)) callback() } },
  ],
  roleId: [{ required: true, type: 'number', min: 1, message: '请选择角色' }],
}

const resetRules: FormRules = {
  newPassword: [
    { required: true, min: 6, message: '密码至少6位' },
    { validator: (_rule, value, callback) => { if (!rejectLongPassword(value, callback)) callback() } },
  ],
}

const deleteRules: FormRules = {
  googleCode: [
    { required: true, message: '请输入谷歌验证码', trigger: 'blur' },
    { pattern: /^\d{6}$/, message: '请输入 6 位数字验证码', trigger: 'blur' },
  ],
}

async function loadData() {
  loading.value = true
  try {
    const res = await userApi.getList(query)
    list.value = res.records
    total.value = res.totalRow
  } finally { loading.value = false }
}

async function loadRoleOptions() {
  try {
    roleOptions.value = await roleApi.getOptions() || []
  } catch { /* 不影响主流程 */ }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() { Object.assign(query, { pageNumber: 1, pageSize: 20, username: '', roleId: undefined, status: undefined }); loadData() }
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

function defaultRoleId() {
  return roleOptions.value[0]?.id
}

function openCreateForm() {
  Object.assign(createForm, { username: '', password: '', roleId: defaultRoleId(), tenantId: undefined })
  createVisible.value = true
}

async function handleCreate() {
  const valid = await createFormRef.value?.validate().catch(() => false)
  if (!valid || createForm.roleId == null) return
  saving.value = true
  try {
    const payload: SystemUserForm = {
      username: createForm.username,
      password: createForm.password,
      roleId: createForm.roleId,
    }
    if (authStore.isSuperAdmin && createForm.tenantId != null && createForm.tenantId >= 1) {
      payload.tenantId = createForm.tenantId
    }
    const created = await userApi.create(payload)
    ElMessage.success('用户创建成功')
    createVisible.value = false
    loadData()
    if (canResetGoogle.value && created?.id) {
      const issued = await userApi.issueGoogleActivation(created.id)
      await activationDialogRef.value?.open({
        activationCode: issued.activationCode,
        expiresAt: issued.expiresAt,
        username: created.username,
      })
    }
  } finally { saving.value = false }
}

async function toggleStatus(row: SystemUser) {
  await userApi.updateStatus(row.id, { status: row.status })
  if (row.status === 0 && isCurrentUser(row)) {
    leaveAfterSelfKick()
    return
  }
  ElMessage.success('状态已更新')
}

function openResetPwd(row: SystemUser) {
  currentUserId.value = row.id
  resetForm.newPassword = ''
  resetPwdVisible.value = true
}

async function handleResetPwd() {
  const valid = await resetFormRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    await userApi.resetPassword(currentUserId.value, { newPassword: resetForm.newPassword })
    resetPwdVisible.value = false
    if (authStore.user?.adminUserId === currentUserId.value) {
      leaveAfterSelfKick()
      return
    }
    ElMessage.success('密码重置成功，该账号需要重新登录')
  } finally { saving.value = false }
}

async function handleIssueActivation(row: SystemUser) {
  try {
    await ElMessageBox.confirm(
      `将为「${row.username}」签发新的激活码，之前的激活码立即作废。请线下转交本人，关闭后无法再次查看。`,
      '签发激活码',
      { type: 'warning', confirmButtonText: '签发', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  const issued = await userApi.issueGoogleActivation(row.id)
  await activationDialogRef.value?.open({
    activationCode: issued.activationCode,
    expiresAt: issued.expiresAt,
    username: row.username,
  })
}

async function handleResetGoogle(row: SystemUser) {
  try {
    await ElMessageBox.confirm(
      `确认重置用户「${row.username}」的谷歌验证？当前登录会立即失效，并得到新的激活码。下次登录须先输入激活码再扫码绑定。`,
      '重置谷歌验证',
      { type: 'warning', confirmButtonText: '确认重置', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  const issued = await userApi.resetGoogle(row.id)
  await activationDialogRef.value?.open({
    activationCode: issued.activationCode,
    expiresAt: issued.expiresAt,
    username: row.username,
  })
  if (isCurrentUser(row)) {
    leaveAfterSelfKick()
    return
  }
  loadData()
}

function isCurrentUser(row: SystemUser) {
  return authStore.user?.adminUserId === row.id
}

function leaveAfterSelfKick() {
  authStore.clearAuth()
  ElMessage.success('登录已失效，请重新登录')
  router.replace({ name: 'Login' })
}

function kickErrorMessage(error: unknown) {
  const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message
  return message || '强制下线失败'
}

async function handleKick(row: SystemUser) {
  try {
    await ElMessageBox.confirm(
      `确定强制「${row.username}」下线？该账号当前的登录会立即失效，需要重新登录。`,
      '强制下线',
      { type: 'warning', confirmButtonText: '确认下线', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  try {
    await userApi.kick(row.id)
  } catch (error) {
    ElMessage.error(kickErrorMessage(error))
    return
  }
  if (isCurrentUser(row)) {
    leaveAfterSelfKick()
    return
  }
  ElMessage.success(`「${row.username}」已强制下线`)
}

async function handleKickAll() {
  try {
    await ElMessageBox.confirm(
      '所有后台账号当前的登录都会立即失效，包括当前账号。确认后将返回登录页。',
      '强制所有账号下线',
      { type: 'warning', confirmButtonText: '确认下线', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  await userApi.kickAll()
  leaveAfterSelfKick()
}

function openDelete(row: SystemUser) {
  deleteTarget.value = row
  deleteForm.googleCode = ''
  deleteVisible.value = true
}

async function handleDelete() {
  const valid = await deleteFormRef.value?.validate().catch(() => false)
  if (!valid || !deleteTarget.value) return
  saving.value = true
  try {
    await userApi.delete(deleteTarget.value.id, { googleCode: deleteForm.googleCode.trim() })
    ElMessage.success('用户已删除')
    deleteVisible.value = false
    loadData()
  } finally { saving.value = false }
}

onMounted(() => { loadData(); loadRoleOptions() })
</script>

<style scoped>
.title-actions { display: flex; gap: 10px; flex-wrap: wrap; }
.form-hint { font-size: 12px; color: #334155; margin-top: 6px; line-height: 1.4; }
.delete-warning { margin: 0 0 16px; color: #374151; line-height: 1.5; }
</style>
