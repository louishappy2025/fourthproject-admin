<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>子账号管理</h2>
      <el-button v-if="canCreate" type="primary" :icon="Plus" @click="openCreate">新增子账号</el-button>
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
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="用户名" prop="username" min-width="140" />
        <el-table-column label="角色" prop="roleName" min-width="120" show-overflow-tooltip />
        <el-table-column label="角色代码" prop="roleCode" min-width="140">
          <template #default="{ row }"><span class="mono-text">{{ row.roleCode }}</span></template>
        </el-table-column>
        <el-table-column label="状态" min-width="90" align="center">
          <template #default="{ row }">
            <el-switch
              v-if="canToggleStatus"
              v-model="row.status"
              :active-value="1"
              :inactive-value="0"
              @change="toggleStatus(row)"
            />
            <el-tag v-else :type="row.status === 1 ? 'success' : 'info'" size="small">
              {{ row.status === 1 ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="谷歌" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.googleBound ? 'success' : 'warning'" size="small">
              {{ row.googleBound ? '已绑定' : '未绑定' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="最后登录" prop="lastLoginAt" min-width="160">
          <template #default="{ row }">{{ row.lastLoginAt || '-' }}</template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column v-if="canResetPassword" label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button v-if="!row.googleBound" text type="warning" size="small" @click="handleIssueActivation(row)">签发激活码</el-button>
            <el-button text type="warning" size="small" @click="openResetPwd(row)">重置密码</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="createVisible" title="新增子账号" width="440px" destroy-on-close>
      <el-form ref="createFormRef" :model="createForm" :rules="createRules" label-width="90px">
        <el-form-item label="用户名" prop="username">
          <el-input v-model="createForm.username" placeholder="登录用户名（不可重复）" />
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input v-model="createForm.password" type="password" placeholder="请输入密码" show-password />
        </el-form-item>
        <el-form-item label="角色" prop="roleId">
          <el-select v-model="createForm.roleId" filterable placeholder="请选择商户角色" style="width: 100%">
            <el-option v-for="r in roleOptions" :key="r.id" :label="r.roleName" :value="r.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleCreate">创建</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="resetPwdVisible" title="重置密码" width="380px" destroy-on-close>
      <el-form ref="resetFormRef" :model="resetForm" :rules="resetRules" label-width="90px">
        <el-form-item label="新密码" prop="newPassword">
          <el-input v-model="resetForm.newPassword" type="password" placeholder="请输入新密码" show-password />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="resetPwdVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleResetPwd">确定</el-button>
      </template>
    </el-dialog>
    <ActivationCodeDialog ref="activationRef" />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import PageTable from '@/components/common/PageTable.vue'
import ActivationCodeDialog from '@/components/common/ActivationCodeDialog.vue'
import { rejectLongPassword } from '@/utils/password'
import { merchantSystemApi } from '@/api/merchantSystem'
import { useAuthStore } from '@/stores/auth'
import type { Role, SystemUser, MerchantSubUserCreateForm } from '@/types'

const authStore = useAuthStore()
const canCreate = computed(() => authStore.hasPermission('merchant.system.user.create'))
const canToggleStatus = computed(() => authStore.hasPermission('merchant.system.user.toggle_status'))
const canResetPassword = computed(() => authStore.hasPermission('merchant.system.user.reset_password'))

const list = ref<SystemUser[]>([])
const total = ref(0)
const loading = ref(false)
const saving = ref(false)
const roleOptions = ref<Role[]>([])
const activationRef = ref<InstanceType<typeof ActivationCodeDialog> | null>(null)

const query = reactive({ pageNumber: 1, pageSize: 20 })

async function loadRoles() {
  try {
    roleOptions.value = await merchantSystemApi.getRoles()
  } catch { /* ignore */ }
}

async function loadData() {
  loading.value = true
  try {
    const res = await merchantSystemApi.getUsers(query)
    list.value = res.records ?? []
    total.value = res.totalRow ?? 0
  } finally {
    loading.value = false
  }
}

function onPageChange(page: number, size: number) {
  query.pageNumber = page
  query.pageSize = size
  loadData()
}

const createVisible = ref(false)
const createFormRef = ref<FormInstance>()
const createForm = reactive<MerchantSubUserCreateForm>({ username: '', password: '', roleId: undefined })
const createRules: FormRules = {
  username: [{ required: true, message: '请输入用户名' }],
  password: [
    { required: true, message: '请输入密码' },
    { validator: (_rule, value, callback) => { if (!rejectLongPassword(value, callback)) callback() } },
  ],
  roleId: [{ required: true, message: '请选择角色', trigger: 'change' }],
}

function openCreate() {
  Object.assign(createForm, { username: '', password: '', roleId: roleOptions.value[0]?.id ?? undefined })
  createVisible.value = true
}

async function handleCreate() {
  const valid = await createFormRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    const created = await merchantSystemApi.createUser(createForm)
    ElMessage.success('创建成功')
    createVisible.value = false
    loadData()
    if (canResetPassword.value && created?.id) {
      const issued = await merchantSystemApi.issueGoogleActivation(created.id)
      await activationRef.value?.open({
        activationCode: issued.activationCode,
        expiresAt: issued.expiresAt,
        username: created.username,
      })
    }
  } finally {
    saving.value = false
  }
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
  const issued = await merchantSystemApi.issueGoogleActivation(row.id)
  await activationRef.value?.open({
    activationCode: issued.activationCode,
    expiresAt: issued.expiresAt,
    username: row.username,
  })
}

async function toggleStatus(row: SystemUser) {
  try {
    await merchantSystemApi.updateUserStatus(row.id, { status: row.status })
    ElMessage.success(row.status === 0 ? '已停用，该账号需要重新登录' : '已启用')
  } catch {
    row.status = row.status === 1 ? 0 : 1
  }
}

const resetPwdVisible = ref(false)
const resetFormRef = ref<FormInstance>()
const resetUserId = ref(0)
const resetForm = reactive({ newPassword: '' })
const resetRules: FormRules = {
  newPassword: [
    { required: true, message: '请输入新密码' },
    { validator: (_rule, value, callback) => { if (!rejectLongPassword(value, callback)) callback() } },
  ],
}

function openResetPwd(row: SystemUser) {
  resetUserId.value = row.id
  resetForm.newPassword = ''
  resetPwdVisible.value = true
}

async function handleResetPwd() {
  const valid = await resetFormRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    await merchantSystemApi.resetUserPassword(resetUserId.value, { newPassword: resetForm.newPassword })
    ElMessage.success('密码已重置，该子账号需要重新登录')
    resetPwdVisible.value = false
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  loadRoles()
  loadData()
})
</script>

<style scoped>
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }
</style>
