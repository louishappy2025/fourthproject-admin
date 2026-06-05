<template>
  <div class="login-page">
    <div class="login-bg">
      <div class="bg-orb orb-1" />
      <div class="bg-orb orb-2" />
      <div class="bg-orb orb-3" />
    </div>

    <div class="login-container">
      <div class="login-brand">
        <div class="brand-icon">
          <el-icon size="32" color="#fff"><Money /></el-icon>
        </div>
        <div class="brand-info">
          <h1>huixinpay admin</h1>
          <p>支付平台管理系统</p>
        </div>
      </div>

      <div class="login-card">
        <div class="card-header">
          <h2>欢迎回来</h2>
          <p v-if="resolvedTenantCode">租户：<span class="tenant-code">{{ resolvedTenantCode }}</span></p>
          <p v-else-if="isLocalDev">请登录您的管理员账户（开发环境可填写租户码）</p>
          <p v-else>请登录您的管理员账户</p>
        </div>

        <el-form
          ref="formRef"
          :model="form"
          :rules="rules"
          size="large"
          @keyup.enter="handleLogin"
        >
          <el-form-item v-if="showTenantCodeInput" label="租户码" prop="tenantCode">
            <el-input
              v-model="form.tenantCode"
              placeholder="对应 tenant.tenant_code"
              clearable
            />
          </el-form-item>
          <el-form-item prop="username">
            <el-input
              v-model="form.username"
              placeholder="用户名"
              :prefix-icon="User"
              clearable
            />
          </el-form-item>
          <el-form-item prop="password">
            <el-input
              v-model="form.password"
              type="password"
              placeholder="密码"
              :prefix-icon="Lock"
              show-password
            />
          </el-form-item>
          <el-form-item>
            <el-button
              type="primary"
              class="login-btn"
              :loading="loading"
              @click="handleLogin"
            >
              {{ loading ? '登录中...' : '登 录' }}
            </el-button>
          </el-form-item>
        </el-form>
      </div>

      <p class="login-footer">© 2026 FourSide Payment Platform</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { User, Lock, Money } from '@element-plus/icons-vue'
import axios from 'axios'
import { useAuthStore } from '@/stores/auth'
import { useAppStore } from '@/stores/app'
import { resolveTenantCodeFromHost } from '@/utils/tenant'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const appStore = useAppStore()

const formRef = ref<FormInstance>()
const loading = ref(false)
const form = reactive({ username: '', password: '', tenantCode: '' })

const resolvedTenantCode = computed(() => resolveTenantCodeFromHost())
const isLocalDev = computed(() => {
  const h = window.location.hostname
  return h === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(h)
})
const showTenantCodeInput = computed(() => isLocalDev.value && !resolvedTenantCode.value)

const rules = computed<FormRules>(() => {
  const base: FormRules = {
    username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
    password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
  }
  if (showTenantCodeInput.value) {
    base.tenantCode = [{ required: true, message: '请输入租户码', trigger: 'blur' }]
  }
  return base
})

async function handleLogin() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  loading.value = true
  try {
    const tenantCode = resolvedTenantCode.value || form.tenantCode.trim() || null
    await authStore.login(form.username, form.password, tenantCode)
    await authStore.fetchUserInfo()
    appStore.resetHomeTab()
    ElMessage.success('登录成功')
    const defaultHome = authStore.getPortalHomePath()
    const redirect = (route.query.redirect as string) || defaultHome
    router.push(redirect)
  } catch (e: unknown) {
    const msg = axios.isAxiosError(e) ? (e.response?.data as { message?: string })?.message : undefined
    ElMessage.error(msg || '用户名或密码错误')
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #f0f4ff 0%, #e8f4fd 50%, #f5f0ff 100%);
  position: relative;
  overflow: hidden;
}

.login-bg {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.bg-orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(80px);
  opacity: 0.2;
}

.orb-1 {
  width: 500px;
  height: 500px;
  background: #93c5fd;
  top: -200px;
  right: -100px;
}

.orb-2 {
  width: 400px;
  height: 400px;
  background: #a5b4fc;
  bottom: -150px;
  left: -100px;
}

.orb-3 {
  width: 300px;
  height: 300px;
  background: #67e8f9;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}

.login-container {
  position: relative;
  z-index: 1;
  width: 400px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 32px;
}

.login-brand {
  display: flex;
  align-items: center;
  gap: 14px;
}

.brand-icon {
  width: 56px;
  height: 56px;
  background: linear-gradient(135deg, #3b82f6, #6366f1);
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 32px rgba(59, 130, 246, 0.3);
}

.brand-info h1 {
  font-size: 22px;
  font-weight: 700;
  color: #1e293b;
  margin: 0;
  line-height: 1.2;
}

.brand-info p {
  font-size: 13px;
  color: #64748b;
  margin: 4px 0 0;
}

.login-card {
  width: 100%;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 36px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08);
}

.card-header {
  margin-bottom: 28px;
}

.card-header h2 {
  font-size: 20px;
  font-weight: 600;
  color: #1e293b;
  margin: 0 0 6px;
}

.card-header p {
  font-size: 13px;
  color: #64748b;
  margin: 0;
}

.tenant-code {
  font-family: 'Courier New', monospace;
  color: #3b82f6;
  font-weight: 600;
}

:deep(.el-input__wrapper) {
  background: #ffffff !important;
  box-shadow: 0 0 0 1px #d1d5db inset !important;
  border-radius: 8px !important;
  height: 44px;
}

:deep(.el-input__wrapper:hover) {
  box-shadow: 0 0 0 1px #93c5fd inset !important;
}

:deep(.el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 1.5px #3b82f6 inset !important;
}

:deep(.el-input__inner) {
  color: #1e293b !important;
  font-size: 14px;
}

:deep(.el-input__prefix-icon) {
  color: #94a3b8 !important;
}

:deep(.el-form-item) {
  margin-bottom: 18px;
}

.login-btn {
  width: 100%;
  height: 44px;
  font-size: 15px;
  font-weight: 600;
  border-radius: 8px;
  background: linear-gradient(135deg, #3b82f6, #6366f1) !important;
  border: none !important;
  letter-spacing: 4px;
  box-shadow: 0 4px 16px rgba(59, 130, 246, 0.35);
  transition: opacity 0.2s, transform 0.1s;
}

.login-btn:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}

.login-btn:active {
  transform: translateY(0);
}

.login-footer {
  font-size: 12px;
  color: #94a3b8;
  margin: 0;
}
</style>
