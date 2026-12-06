<template>
  <el-dialog v-model="visible" title="新增商户登录账号" width="480px" destroy-on-close append-to-body>
    <el-form ref="formRef" :model="form" :rules="rules" label-width="110px">
      <el-form-item v-if="authStore.isSuperAdmin" label="目标租户ID" prop="tenantId">
        <el-input-number
          v-model="form.tenantId"
          :min="1"
          :controls="false"
          placeholder="填写目标租户 ID"
          style="width: 100%"
        />
      </el-form-item>
      <el-form-item label="用户名" prop="username">
        <el-input v-model="form.username" placeholder="请输入登录用户名" />
      </el-form-item>
      <el-form-item label="密码" prop="password">
        <el-input v-model="form.password" type="password" placeholder="请输入密码" show-password />
      </el-form-item>
      <el-form-item label="商户账号" prop="merchantAccount">
        <el-select
          v-if="merchantOptions.length"
          v-model="form.merchantAccount"
          filterable
          allow-create
          default-first-option
          clearable
          placeholder="选择或输入商户账号"
          style="width: 100%"
        >
          <el-option
            v-for="m in merchantOptions"
            :key="m.account"
            :label="m.merchantName ? `${m.account}（${m.merchantName}）` : m.account"
            :value="m.account"
          />
        </el-select>
        <el-input v-else v-model="form.merchantAccount" placeholder="代收或代付商户的登录账号" />
        <div class="form-hint">该账号须在目标租户下存在启用状态的代收或代付商户</div>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="saving" @click="handleCreate">创建</el-button>
    </template>
  </el-dialog>
  <ActivationCodeDialog ref="activationRef" />
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { merchantUserApi, userApi } from '@/api/system'
import { useAuthStore } from '@/stores/auth'
import ActivationCodeDialog from '@/components/common/ActivationCodeDialog.vue'
import { rejectLongPassword } from '@/utils/password'
import type { MerchantUserForm } from '@/types'

const props = withDefaults(defineProps<{
  merchantOptions?: { account: string; merchantName?: string }[]
}>(), {
  merchantOptions: () => [],
})

const emit = defineEmits<{ created: [] }>()

const authStore = useAuthStore()
const canIssueActivation = computed(() => authStore.hasPermission('system.user.reset_google'))
const activationRef = ref<InstanceType<typeof ActivationCodeDialog> | null>(null)
const visible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<MerchantUserForm>({ username: '', password: '', merchantAccount: '', tenantId: undefined })

const rules = computed<FormRules>(() => {
  const next: FormRules = {
    username: [{ required: true, message: '请输入用户名' }],
    password: [
      { required: true, min: 6, message: '密码至少6位' },
      { validator: (_rule, value, callback) => { if (!rejectLongPassword(value, callback)) callback() } },
    ],
    merchantAccount: [{ required: true, message: '请输入商户账号' }],
  }
  if (authStore.isSuperAdmin) {
    next.tenantId = [{ required: true, type: 'number', min: 1, message: '请填写目标租户 ID' }]
  }
  return next
})

function open(defaultMerchantAccount = '') {
  Object.assign(form, {
    username: '',
    password: '',
    merchantAccount: defaultMerchantAccount,
    tenantId: undefined,
  })
  visible.value = true
}

async function handleCreate() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    const payload: MerchantUserForm = {
      username: form.username,
      password: form.password,
      merchantAccount: form.merchantAccount,
    }
    if (authStore.isSuperAdmin) {
      payload.tenantId = form.tenantId
    }
    const created = await merchantUserApi.create(payload)
    ElMessage.success('商户登录账号创建成功')
    visible.value = false
    emit('created')
    if (canIssueActivation.value && created?.id) {
      const issued = await userApi.issueGoogleActivation(created.id)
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

defineExpose({ open })
</script>

<style scoped>
.form-hint { font-size: 12px; color: #334155; margin-top: 6px; line-height: 1.4; }
</style>
