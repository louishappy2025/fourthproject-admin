<template>
  <el-dialog v-model="pwdVisible" title="重置商户登录密码" width="400px" :close-on-click-modal="false" append-to-body>
    <p v-if="merchantName" class="hint">商户：{{ merchantName }}</p>
    <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
      <el-form-item label="新密码" prop="newPassword">
        <el-input v-model="form.newPassword" type="password" placeholder="请输入新密码" show-password />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="pwdVisible = false">取消</el-button>
      <el-button type="primary" :loading="saving" @click="handleResetPassword">确认重置</el-button>
    </template>
  </el-dialog>
  <ActivationCodeDialog ref="activationRef" />
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { payMerchantApi, withdrawMerchantApi } from '@/api/merchant'
import ActivationCodeDialog from '@/components/common/ActivationCodeDialog.vue'
import { rejectLongPassword } from '@/utils/password'

const props = defineProps<{
  kind: 'pay' | 'withdraw'
}>()

const api = () => (props.kind === 'pay' ? payMerchantApi : withdrawMerchantApi)

const pwdVisible = ref(false)
const saving = ref(false)
const merchantId = ref(0)
const merchantName = ref('')
const formRef = ref<FormInstance>()
const activationRef = ref<InstanceType<typeof ActivationCodeDialog> | null>(null)
const form = reactive({ newPassword: '' })
const rules: FormRules = {
  newPassword: [
    { required: true, min: 6, message: '密码至少6位' },
    { validator: (_rule, value, callback) => { if (!rejectLongPassword(value, callback)) callback() } },
  ],
}

function openResetPassword(id: number, name: string) {
  merchantId.value = id
  merchantName.value = name
  form.newPassword = ''
  pwdVisible.value = true
}

async function handleResetPassword() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    await api().resetLoginPassword(merchantId.value, { newPassword: form.newPassword })
    ElMessage.success('登录密码已重置，该账号需要重新登录')
    pwdVisible.value = false
  } finally {
    saving.value = false
  }
}

async function resetGoogle(id: number, name: string) {
  try {
    await ElMessageBox.confirm(
      `确认重置商户「${name}」的谷歌验证？该账号当前登录会立即失效，并得到新的激活码。下次登录须先输入激活码再扫码绑定。`,
      '重置谷歌验证',
      { type: 'warning', confirmButtonText: '确认重置', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  const issued = await api().resetLoginGoogle(id)
  await activationRef.value?.open({
    activationCode: issued.activationCode,
    expiresAt: issued.expiresAt,
    username: name,
  })
}

defineExpose({ openResetPassword, resetGoogle })
</script>

<style scoped>
.hint { margin: 0 0 12px; color: #334155; font-size: 13px; }
</style>
