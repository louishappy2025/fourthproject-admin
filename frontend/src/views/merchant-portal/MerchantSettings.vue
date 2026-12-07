<template>
  <div class="page-container merchant-settings">
    <div class="page-title-bar">
      <h2>账户设置</h2>
    </div>

    <div v-if="loadingSelf" class="loading-wrap">
      <el-icon class="is-loading" size="28" color="#60a5fa"><Loading /></el-icon>
    </div>

    <template v-else-if="self">
      <!-- 代收设置 -->
      <div v-if="self.payMerchantId" class="settings-card">
        <div class="card-header">代收设置（{{ self.payMerchantName }}）</div>
        <div class="card-body">
          <el-form label-width="130px">
            <el-form-item label="IP 白名单">
              <div class="input-row">
                <el-input v-model="payIpWhitelist" placeholder="多个 IP 用英文逗号分隔，留空不限制" style="max-width: 480px" />
                <el-button type="primary" :loading="saving.payIpWhitelist" @click="saveIpWhitelist('pay')">保存</el-button>
              </div>
              <div class="form-hint">示例：1.2.3.4,5.6.7.8</div>
            </el-form-item>
            <el-form-item label="开放 API 密钥">
              <el-button type="warning" :loading="saving.paySecretKey" @click="resetSecretKey('pay')">重置密钥</el-button>
              <span class="form-hint" style="margin-left: 12px">重置后旧密钥立即失效，新密钥仅显示一次请妥善保存</span>
            </el-form-item>
          </el-form>
        </div>
      </div>

      <!-- 代付设置 -->
      <div v-if="self.withdrawMerchantId" class="settings-card">
        <div class="card-header">代付设置（{{ self.withdrawMerchantName }}）</div>
        <div class="card-body">
          <el-form label-width="130px">
            <el-form-item label="IP 白名单">
              <div class="input-row">
                <el-input v-model="withdrawIpWhitelist" placeholder="多个 IP 用英文逗号分隔，留空不限制" style="max-width: 480px" />
                <el-button type="primary" :loading="saving.withdrawIpWhitelist" @click="saveIpWhitelist('withdraw')">保存</el-button>
              </div>
            </el-form-item>
            <el-form-item label="开放 API 密钥">
              <el-button type="warning" :loading="saving.withdrawSecretKey" @click="resetSecretKey('withdraw')">重置密钥</el-button>
              <span class="form-hint" style="margin-left: 12px">重置后旧密钥立即失效，新密钥仅显示一次请妥善保存</span>
            </el-form-item>
          </el-form>
        </div>
      </div>

      <!-- 修改密码 -->
      <div class="settings-card">
        <div class="card-header">修改密码</div>
        <div class="card-body">
          <el-form ref="pwdFormRef" :model="pwdForm" :rules="pwdRules" label-width="130px" style="max-width: 480px">
            <el-form-item label="当前密码" prop="oldPassword">
              <el-input v-model="pwdForm.oldPassword" type="password" show-password />
            </el-form-item>
            <el-form-item label="新密码" prop="newPassword">
              <el-input v-model="pwdForm.newPassword" type="password" show-password />
            </el-form-item>
            <el-form-item label="确认新密码" prop="confirmPassword">
              <el-input v-model="pwdForm.confirmPassword" type="password" show-password />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="saving.password" @click="changePassword">保存密码</el-button>
            </el-form-item>
          </el-form>
        </div>
      </div>
    </template>

    <!-- 重置密钥：须填写当前账号的谷歌验证码 -->
    <el-dialog v-model="resetVisible" title="重置 API 密钥" width="460px" :close-on-click-modal="false" @closed="resetForm.googleCode = ''">
      <p class="reset-tip">将生成新密钥，旧密钥立即失效。请填写当前账号的谷歌验证码。</p>
      <el-form ref="resetFormRef" :model="resetForm" :rules="resetRules" label-width="110px">
        <el-form-item label="谷歌验证码" prop="googleCode">
          <el-input v-model="resetForm.googleCode" maxlength="6" placeholder="6 位数字" autocomplete="off" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="resetVisible = false">取消</el-button>
        <el-button type="warning" :loading="resetSaving" @click="confirmResetSecret">确认重置</el-button>
      </template>
    </el-dialog>

    <!-- 新密钥展示弹窗 -->
    <el-dialog v-model="secretKeyVisible" title="新 API 密钥" width="500px" :close-on-click-modal="false">
      <el-alert type="warning" title="此密钥只展示一次，关闭后无法再次查看，请立即复制并妥善保管！" :closable="false" style="margin-bottom: 16px" />
      <div class="secret-key-box">{{ newSecretKey }}</div>
      <template #footer>
        <el-button type="primary" @click="copySecretKey">复制密钥</el-button>
        <el-button @click="secretKeyVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { Loading } from '@element-plus/icons-vue'
import { merchantPortalApi } from '@/api/merchantPortal'
import { authApi } from '@/api/auth'
import { rejectLongPassword } from '@/utils/password'
import type { MerchantSelf } from '@/types'

const loadingSelf = ref(false)
const self = ref<MerchantSelf | null>(null)

const payIpWhitelist = ref('')
const withdrawIpWhitelist = ref('')

const saving = reactive({
  payIpWhitelist: false,
  withdrawIpWhitelist: false,
  paySecretKey: false,
  withdrawSecretKey: false,
  password: false,
})

const secretKeyVisible = ref(false)
const newSecretKey = ref('')
const resetVisible = ref(false)
const resetSaving = ref(false)
const resetSide = ref<'pay' | 'withdraw'>('pay')
const resetFormRef = ref<FormInstance>()
const resetForm = reactive({ googleCode: '' })
const resetRules: FormRules = {
  googleCode: [
    { required: true, message: '请输入谷歌验证码', trigger: 'blur' },
    { pattern: /^\d{6}$/, message: '请输入 6 位数字验证码', trigger: 'blur' },
  ],
}

const pwdFormRef = ref<FormInstance>()
const pwdForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' })
const pwdRules: FormRules = {
  oldPassword: [{ required: true, message: '请输入当前密码', trigger: 'blur' }],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, message: '至少 6 位', trigger: 'blur' },
    { validator: (_rule, value, callback) => { if (!rejectLongPassword(value, callback)) callback() }, trigger: 'blur' },
  ],
  confirmPassword: [
    { required: true, message: '请再次输入', trigger: 'blur' },
    {
      validator: (_r, v, cb) => v !== pwdForm.newPassword ? cb(new Error('两次密码不一致')) : cb(),
      trigger: 'blur',
    },
  ],
}

async function loadSelf() {
  loadingSelf.value = true
  try {
    self.value = await merchantPortalApi.getSelf()
    payIpWhitelist.value = self.value.payOrderIpWhitelist ?? ''
    withdrawIpWhitelist.value = self.value.withdrawOrderIpWhitelist ?? ''
  } catch {
    ElMessage.error('加载失败')
  } finally {
    loadingSelf.value = false
  }
}

async function saveIpWhitelist(side: 'pay' | 'withdraw') {
  const key = side === 'pay' ? 'payIpWhitelist' : 'withdrawIpWhitelist'
  saving[key] = true
  try {
    const ipWhitelist = side === 'pay' ? payIpWhitelist.value : withdrawIpWhitelist.value
    await merchantPortalApi.updateIpWhitelist({ side, ipWhitelist })
    ElMessage.success('保存成功')
  } catch {
    ElMessage.error('保存失败')
  } finally {
    saving[key] = false
  }
}

function resetSecretKey(side: 'pay' | 'withdraw') {
  resetSide.value = side
  resetForm.googleCode = ''
  resetVisible.value = true
}

async function confirmResetSecret() {
  const valid = await resetFormRef.value?.validate().catch(() => false)
  if (!valid) return
  const side = resetSide.value
  const key = side === 'pay' ? 'paySecretKey' : 'withdrawSecretKey'
  resetSaving.value = true
  saving[key] = true
  try {
    const res = await merchantPortalApi.resetSecretKey({ side, googleCode: resetForm.googleCode.trim() })
    resetVisible.value = false
    newSecretKey.value = res.secretKey
    secretKeyVisible.value = true
  } catch (err) {
    const status = (err as { response?: { status?: number } })?.response?.status
    if (status !== 400 && status !== 403) ElMessage.error('重置失败')
  } finally {
    resetSaving.value = false
    saving[key] = false
  }
}

function copySecretKey() {
  navigator.clipboard.writeText(newSecretKey.value).then(() => {
    ElMessage.success('已复制到剪贴板')
  })
}

async function changePassword() {
  const valid = await pwdFormRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.password = true
  try {
    await authApi.changePassword({ oldPassword: pwdForm.oldPassword, newPassword: pwdForm.newPassword })
    ElMessage.success('密码已更新')
    pwdForm.oldPassword = ''
    pwdForm.newPassword = ''
    pwdForm.confirmPassword = ''
    pwdFormRef.value?.clearValidate?.()
  } catch {
    ElMessage.error('修改失败，请检查当前密码')
  } finally {
    saving.password = false
  }
}

onMounted(loadSelf)
</script>

<style scoped>
.merchant-settings {
  max-width: 900px;
}

.loading-wrap {
  text-align: center;
  padding: 60px 0;
}

.settings-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  margin-bottom: 20px;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0,0,0,0.05);
}

.card-header {
  padding: 14px 20px;
  font-size: 14px;
  font-weight: 600;
  color: #475569;
  background: #f8fafc;
  border-bottom: 1px solid #f1f5f9;
}

.card-body {
  padding: 20px;
}

.input-row {
  display: flex;
  gap: 10px;
  align-items: center;
}

.form-hint {
  font-size: 12px;
  color: #334155;
  margin-top: 4px;
}

.reset-tip {
  margin: 0 0 16px;
  font-size: 13px;
  line-height: 1.5;
  color: #334155;
}

.secret-key-box {
  font-family: monospace;
  font-size: 14px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 16px;
  color: #059669;
  word-break: break-all;
  letter-spacing: 1px;
}
</style>
