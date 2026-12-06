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
          <h1>{{ tenantStore.displayName }}</h1>
          <p>{{ tenantStore.tenantName || '支付平台管理系统' }}</p>
        </div>
      </div>

      <div v-if="tenantStore.loading && !tenantStore.domainReady" class="login-card">
        <div class="card-header">
          <h2>正在加载</h2>
          <p>请稍候…</p>
        </div>
      </div>

      <div v-else class="login-card">
        <!-- 正常登录 -->
        <template v-if="!bindMode">
          <div class="card-header">
            <h2>欢迎回来</h2>
            <p>请登录您的管理员账户</p>
          </div>

          <el-form
            ref="formRef"
            :model="form"
            :rules="rules"
            size="large"
            @keyup.enter="handleLogin"
          >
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
            <el-form-item prop="googleCode">
              <el-input
                v-model="form.googleCode"
                placeholder="谷歌验证码（已绑定则必填）"
                :prefix-icon="Key"
                maxlength="6"
                clearable
              />
            </el-form-item>
            <el-form-item v-if="needActivation" prop="activationCode">
              <el-input
                v-model="form.activationCode"
                placeholder="激活码"
                :prefix-icon="Key"
                maxlength="8"
                clearable
              />
              <p class="activation-hint">首次登录请输入管理员提供的激活码</p>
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
        </template>

        <!-- 首次登录：绑定谷歌验证器 -->
        <template v-else>
          <div class="card-header">
            <h2>绑定谷歌验证器</h2>
            <p>请使用 Google Authenticator 扫描下方二维码，再输入 6 位验证码完成绑定</p>
          </div>

          <div class="bind-qr">
            <img v-if="qrDataUrl" :src="qrDataUrl" alt="谷歌验证器二维码" />
            <p v-else class="qr-fallback">二维码生成中…</p>
          </div>

          <el-form
            ref="bindFormRef"
            :model="bindForm"
            :rules="bindRules"
            size="large"
            @keyup.enter="handleBind"
          >
            <el-form-item prop="googleCode">
              <el-input
                v-model="bindForm.googleCode"
                placeholder="请输入 6 位谷歌验证码"
                :prefix-icon="Key"
                maxlength="6"
                clearable
              />
            </el-form-item>
            <el-form-item>
              <el-button
                type="primary"
                class="login-btn"
                :loading="loading"
                @click="handleBind"
              >
                {{ loading ? '绑定中...' : '完成绑定并登录' }}
              </el-button>
            </el-form-item>
            <el-form-item>
              <el-button class="login-btn-secondary" :disabled="loading" @click="cancelBind">
                返回重新登录
              </el-button>
            </el-form-item>
          </el-form>
        </template>

        <div class="login-switch">
          <router-link to="/agent/login">代理登录</router-link>
        </div>
      </div>

      <p class="login-footer">© 2026 FourSide Payment Platform</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { User, Lock, Money, Key } from '@element-plus/icons-vue'
import axios from 'axios'
import QRCode from 'qrcode'
import { useAuthStore } from '@/stores/auth'
import { useAppStore } from '@/stores/app'
import { useTenantStore } from '@/stores/tenant'
import { sanitizeLoginRedirect } from '@/utils/tenant'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const appStore = useAppStore()
const tenantStore = useTenantStore()

onMounted(() => {
  tenantStore.resolveByDomain()
})

const formRef = ref<FormInstance>()
const bindFormRef = ref<FormInstance>()
const loading = ref(false)
const bindMode = ref(false)
const needActivation = ref(false)
const bindToken = ref('')
const qrDataUrl = ref('')

const form = reactive({ username: '', password: '', googleCode: '', activationCode: '' })
const bindForm = reactive({ googleCode: '' })

const rules: FormRules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

const bindRules: FormRules = {
  googleCode: [
    { required: true, message: '请输入谷歌验证码', trigger: 'blur' },
    { pattern: /^\d{6}$/, message: '请输入 6 位数字验证码', trigger: 'blur' },
  ],
}

async function enterBindMode(token: string, qrCodeUri: string) {
  bindToken.value = token
  bindForm.googleCode = ''
  bindMode.value = true
  try {
    qrDataUrl.value = await QRCode.toDataURL(qrCodeUri, { width: 220, margin: 2 })
  } catch {
    qrDataUrl.value = ''
    ElMessage.error('二维码生成失败，请返回重新登录')
  }
}

function cancelBind() {
  bindMode.value = false
  bindToken.value = ''
  qrDataUrl.value = ''
  bindForm.googleCode = ''
  form.googleCode = ''
}

async function afterLoginSuccess() {
  await authStore.fetchUserInfo()
  appStore.resetHomeTab()
  ElMessage.success('登录成功')
  const defaultHome = authStore.getPortalHomePath()
  const redirect = sanitizeLoginRedirect(route.query.redirect as string, defaultHome)
  router.push(redirect)
}

async function handleLogin() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  if (needActivation.value && !/^[A-Za-z0-9]{8}$/.test(form.activationCode.trim())) {
    ElMessage.warning('请输入 8 位激活码')
    return
  }

  loading.value = true
  try {
    const resp = await authStore.login(form.username, form.password, form.googleCode, form.activationCode)
    if (resp.status === 'NEED_ACTIVATION_CODE') {
      needActivation.value = true
      ElMessage.info('首次登录请输入管理员提供的激活码')
      return
    }
    if (resp.status === 'NEED_BIND_GOOGLE') {
      if (!resp.bindToken || !resp.qrCodeUri) {
        ElMessage.error('未返回绑定信息，请重试')
        return
      }
      await enterBindMode(resp.bindToken, resp.qrCodeUri)
      ElMessage.info('首次登录需绑定谷歌验证器')
      return
    }
    await afterLoginSuccess()
  } catch (e: unknown) {
    if (axios.isAxiosError(e) && (e.response?.status === 503 || e.response?.status === 401)) return
    const msg = axios.isAxiosError(e) ? (e.response?.data as { message?: string })?.message : undefined
    ElMessage.error(msg || '用户名或密码错误')
  } finally {
    loading.value = false
  }
}

async function handleBind() {
  const valid = await bindFormRef.value?.validate().catch(() => false)
  if (!valid) return

  loading.value = true
  try {
    await authStore.bindGoogle(bindToken.value, bindForm.googleCode)
    await afterLoginSuccess()
  } catch (e: unknown) {
    // 401/503 已由 http 拦截器提示；登录页不硬跳转，绑定二维码状态可保留
    if (axios.isAxiosError(e) && (e.response?.status === 503 || e.response?.status === 401)) return
    const msg = axios.isAxiosError(e) ? (e.response?.data as { message?: string })?.message : undefined
    ElMessage.error(msg || '绑定失败，请重试')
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
  color: #334155;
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

@media (max-width: 768px) {
  .login-container {
    width: calc(100% - 32px);
    max-width: 400px;
    gap: 20px;
  }
  .login-card {
    padding: 24px 20px;
  }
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
  color: #334155;
  margin: 0;
  line-height: 1.5;
}

.bind-qr {
  display: flex;
  justify-content: center;
  margin-bottom: 20px;
}

.bind-qr img {
  width: 220px;
  height: 220px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #fff;
}

.qr-fallback {
  font-size: 13px;
  color: #334155;
  margin: 40px 0;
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

.activation-hint {
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.4;
  color: #b45309;
}

.login-btn:active {
  transform: translateY(0);
}

.login-btn-secondary {
  width: 100%;
  height: 40px;
  font-size: 14px;
  border-radius: 8px;
}

.login-switch {
  text-align: center;
  margin-top: 4px;
}

.login-switch a {
  font-size: 13px;
  color: #334155;
  text-decoration: none;
}

.login-switch a:hover {
  color: #3b82f6;
}

.login-footer {
  font-size: 12px;
  color: #334155;
  margin: 0;
}
</style>
