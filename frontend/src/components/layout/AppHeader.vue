<template>
  <header class="app-header">
    <div class="header-left">
      <el-button
        text
        class="collapse-btn"
        @click="appStore.toggleSidebar()"
      >
        <el-icon size="20">
          <Close v-if="appStore.isMobile && appStore.mobileNavOpen" />
          <Expand v-else-if="appStore.isMobile || appStore.sidebarCollapsed" />
          <Fold v-else />
        </el-icon>
      </el-button>

      <span class="mobile-page-title">{{ currentTitle || '首页' }}</span>
      <el-breadcrumb class="desktop-breadcrumb" separator="/">
        <el-breadcrumb-item :to="{ path: homeRoute }">首页</el-breadcrumb-item>
        <el-breadcrumb-item v-if="currentTitle">{{ currentTitle }}</el-breadcrumb-item>
      </el-breadcrumb>
    </div>

    <div class="header-right">
      <el-dropdown @command="handleCommand">
        <div class="user-info">
          <el-avatar :size="32" class="user-avatar">
            {{ userInitial }}
          </el-avatar>
          <span class="username desktop-only">{{ displayName }}</span>
          <el-icon class="arrow-icon desktop-only"><ArrowDown /></el-icon>
        </div>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item disabled>
              <span class="role-badge">
                {{ roleLabel }}
              </span>
            </el-dropdown-item>
            <el-dropdown-item v-if="!authStore.isAgentUser" command="changePassword">
              <el-icon><Key /></el-icon>
              修改密码
            </el-dropdown-item>
            <el-dropdown-item divided command="logout">
              <el-icon><SwitchButton /></el-icon>
              退出登录
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>

    <!-- 自助修改密码 -->
    <el-dialog v-model="pwdVisible" title="修改密码" width="420px" destroy-on-close @closed="resetPwdForm">
      <el-form ref="pwdFormRef" :model="pwdForm" :rules="pwdRules" label-width="100px">
        <el-form-item label="当前密码" prop="oldPassword">
          <el-input v-model="pwdForm.oldPassword" type="password" show-password autocomplete="current-password" />
        </el-form-item>
        <el-form-item label="新密码" prop="newPassword">
          <el-input v-model="pwdForm.newPassword" type="password" show-password autocomplete="new-password" />
        </el-form-item>
        <el-form-item label="确认新密码" prop="confirmPassword">
          <el-input v-model="pwdForm.confirmPassword" type="password" show-password autocomplete="new-password" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="pwdVisible = false">取消</el-button>
        <el-button type="primary" :loading="pwdSaving" @click="submitChangePassword">保存</el-button>
      </template>
    </el-dialog>
  </header>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'
import { authApi } from '@/api/auth'
import { Fold, Expand, Close, ArrowDown, SwitchButton, Key } from '@element-plus/icons-vue'
import { rejectLongPassword } from '@/utils/password'

const appStore = useAppStore()
const authStore = useAuthStore()
const route = useRoute()
const router = useRouter()

const currentTitle = computed(() => route.meta?.title as string | undefined)
const homeRoute = computed(() => authStore.getPortalHomePath())
const displayName = computed(() => {
  if (authStore.isAgentUser) return authStore.agentProfile?.account || '代理'
  return authStore.user?.username || '用户'
})
const roleLabel = computed(() => {
  switch (authStore.userType) {
    case 'super_admin': return '超级管理员'
    case 'merchant_user': return '商户用户'
    case 'agent_user': return '代理用户'
    case 'code_merchant': return '码商'
    case 'tenant_admin': return authStore.user?.roleCode ?? '管理员'
    default: return authStore.user?.roleCode ?? ''
  }
})
const userInitial = computed(() => {
  const name = displayName.value
  return name.charAt(0).toUpperCase()
})

const pwdVisible = ref(false)
const pwdSaving = ref(false)
const pwdFormRef = ref<FormInstance>()
const pwdForm = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: '',
})

const pwdRules: FormRules = {
  oldPassword: [{ required: true, message: '请输入当前密码', trigger: 'blur' }],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, message: '新密码至少 6 位', trigger: 'blur' },
    { validator: (_rule, value, callback) => { if (!rejectLongPassword(value, callback)) callback() }, trigger: 'blur' },
  ],
  confirmPassword: [
    { required: true, message: '请再次输入新密码', trigger: 'blur' },
    {
      validator: (_r, v, cb) => {
        if (v !== pwdForm.newPassword) cb(new Error('两次输入的新密码不一致'))
        else cb()
      },
      trigger: 'blur',
    },
  ],
}

function resetPwdForm() {
  pwdForm.oldPassword = ''
  pwdForm.newPassword = ''
  pwdForm.confirmPassword = ''
  pwdFormRef.value?.clearValidate?.()
}

async function submitChangePassword() {
  const valid = await pwdFormRef.value?.validate().catch(() => false)
  if (!valid) return
  pwdSaving.value = true
  try {
    await authApi.changePassword({
      oldPassword: pwdForm.oldPassword,
      newPassword: pwdForm.newPassword,
    })
    ElMessage.success('密码已更新')
    pwdVisible.value = false
  } finally {
    pwdSaving.value = false
  }
}

async function handleCommand(command: string) {
  if (command === 'changePassword') {
    resetPwdForm()
    pwdVisible.value = true
    return
  }
  if (command === 'logout') {
    await ElMessageBox.confirm('确认退出登录？', '提示', {
      confirmButtonText: '退出',
      cancelButtonText: '取消',
      type: 'warning',
    })
    const loginPath = authStore.isAgentUser ? '/agent/login' : '/login'
    authStore.logout()
    router.push(loginPath)
  }
}
</script>

<style scoped>
.app-header {
  height: var(--app-header-height, 64px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  flex-shrink: 0;
  position: relative;
  z-index: 210;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.collapse-btn {
  color: #64748b;
  padding: 6px;
  border-radius: 6px;
}

.collapse-btn:hover {
  color: #3b82f6;
  background: rgba(59, 130, 246, 0.08);
}

:deep(.el-breadcrumb__inner) {
  color: #334155 !important;
  font-size: 13px;
}

:deep(.el-breadcrumb__inner a) {
  color: #334155 !important;
}

:deep(.el-breadcrumb__inner a:hover) {
  color: #3b82f6 !important;
}

:deep(.el-breadcrumb__separator) {
  color: #d1d5db !important;
}

.header-right {
  display: flex;
  align-items: center;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 6px 10px;
  border-radius: 8px;
  transition: background 0.2s;
}

.user-info:hover {
  background: #f5f7fa;
}

.user-avatar {
  background: linear-gradient(135deg, #3b82f6, #6366f1);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
}

.username {
  font-size: 14px;
  color: #1e293b;
  font-weight: 500;
}

.arrow-icon {
  color: #94a3b8;
  font-size: 12px;
}

.role-badge {
  font-size: 12px;
  color: #2563eb;
  background: rgba(59, 130, 246, 0.1);
  padding: 2px 8px;
  border-radius: 4px;
}

.mobile-page-title {
  display: none;
  font-size: 15px;
  font-weight: 600;
  color: #1e293b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 46vw;
}

@media (max-width: 768px) {
  .app-header {
    padding: 0 12px;
  }
  .header-left {
    gap: 8px;
    min-width: 0;
  }
  .desktop-breadcrumb {
    display: none;
  }
  .mobile-page-title {
    display: block;
  }
  .desktop-only {
    display: none;
  }
  .user-info {
    padding: 4px;
  }
}
</style>
