<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>Bot 命令权限</h2>
      <el-button v-if="canManage" type="primary" :icon="Plus" @click="openGrantDialog">授予权限</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="Telegram 用户">
        <el-input v-model="query.username" placeholder="用户名，不含 @" clearable style="width: 200px" />
      </el-form-item>
    </SearchBar>

    <div v-loading="loading" class="user-list">
      <div v-for="group in filteredGroups" :key="group.username" class="user-card">
        <div class="user-header">
          <div class="user-name">@{{ group.username }}</div>
          <div class="user-meta">
            <span class="perm-count">{{ group.permissions.length }} 条权限</span>
            <el-button v-if="canManage" text type="danger" size="small" @click="revokeAll(group.username)">
              撤销全部
            </el-button>
          </div>
        </div>
        <el-table :data="group.permissions" size="small" style="width: 100%" :border="false">
          <el-table-column label="命令" min-width="140">
            <template #default="{ row }">
              {{ commandLabel(row.command) }}
            </template>
          </el-table-column>
          <el-table-column label="商户范围" min-width="180">
            <template #default="{ row }">
              {{ merchantLabel(row.merchantId) }}
            </template>
          </el-table-column>
          <el-table-column label="备注" prop="remark" min-width="140" show-overflow-tooltip />
          <el-table-column label="创建时间" prop="createdAt" min-width="160" />
          <el-table-column v-if="canManage" label="操作" width="80" fixed="right">
            <template #default="{ row }">
              <el-button text type="danger" size="small" @click="revokeOne(row)">撤销</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <el-empty v-if="!loading && filteredGroups.length === 0" description="暂无命令权限配置" />
    </div>

    <el-dialog v-model="dialogVisible" title="授予命令权限" width="480px" :close-on-click-modal="false">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="110px">
        <el-form-item label="Telegram 用户" prop="telegramUsername">
          <el-input v-model="form.telegramUsername" placeholder="用户名，不含 @" />
        </el-form-item>
        <el-form-item label="命令" prop="command">
          <el-select v-model="form.command" filterable placeholder="请选择" style="width: 100%">
            <el-option-group
              v-for="group in commandGroups"
              :key="group.category"
              :label="group.label"
            >
              <el-option
                v-for="cmd in group.commands"
                :key="cmd.command"
                :label="cmd.label"
                :value="cmd.command"
              />
            </el-option-group>
          </el-select>
        </el-form-item>
        <el-form-item label="商户范围">
          <el-radio-group v-model="merchantScope">
            <el-radio value="all">不限商户</el-radio>
            <el-radio value="specific">指定商户</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="merchantScope === 'specific'" label="指定商户" prop="merchantId">
          <el-select
            v-model="form.merchantId"
            filterable
            placeholder="请选择商户"
            style="width: 100%"
            :loading="loadingMerchants"
          >
            <el-option
              v-for="m in merchantOptions"
              :key="`${m.type}-${m.id}`"
              :label="m.label"
              :value="m.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="选填" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleGrant">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import { botUserCommandApi } from '@/api/robot'
import { payMerchantApi, withdrawMerchantApi } from '@/api/merchant'
import { useAuthStore } from '@/stores/auth'
import type { BotCommandDef, BotUserCommand, BotUserCommandGrantForm } from '@/types'

interface UserPermissionGroup {
  username: string
  permissions: BotUserCommand[]
}

interface MerchantPickOption {
  id: number
  type: 'pay' | 'withdraw'
  label: string
}

const authStore = useAuthStore()
const canManage = computed(() =>
  authStore.hasPermission('system.robot.manage') && !authStore.isSuperAdmin,
)

const loading = ref(false)
const saving = ref(false)
const loadingMerchants = ref(false)
const dialogVisible = ref(false)
const formRef = ref<FormInstance>()

const commandDefs = ref<BotCommandDef[]>([])
const permissionMap = ref<Record<string, BotUserCommand[]>>({})
const merchantOptions = ref<MerchantPickOption[]>([])

const query = reactive({ username: '' })
const merchantScope = ref<'all' | 'specific'>('all')
const form = reactive<BotUserCommandGrantForm>({
  telegramUsername: '',
  command: '',
  merchantId: 0,
  remark: '',
})

const rules = computed<FormRules>(() => ({
  telegramUsername: [{ required: true, message: '请输入 Telegram 用户名' }],
  command: [{ required: true, message: '请选择命令' }],
  merchantId: merchantScope.value === 'specific'
    ? [{ required: true, message: '请选择商户', trigger: 'change' }]
    : [],
}))

const commandGroups = computed(() => {
  const map = new Map<string, { category: string; label: string; commands: BotCommandDef[] }>()
  for (const cmd of commandDefs.value) {
    const key = cmd.category
    if (!map.has(key)) {
      map.set(key, { category: key, label: cmd.categoryDisplayName, commands: [] })
    }
    map.get(key)!.commands.push(cmd)
  }
  return [...map.values()]
})

const commandLabelMap = computed(() =>
  Object.fromEntries(commandDefs.value.map((c) => [c.command, c.label || c.description])),
)

const merchantLabelMap = computed(() =>
  Object.fromEntries(merchantOptions.value.map((m) => [m.id, m.label])),
)

const userGroups = computed<UserPermissionGroup[]>(() =>
  Object.entries(permissionMap.value)
    .map(([username, permissions]) => ({ username, permissions }))
    .sort((a, b) => a.username.localeCompare(b.username)),
)

const filteredGroups = computed(() => {
  const kw = query.username.trim().toLowerCase().replace(/^@+/, '')
  if (!kw) return userGroups.value
  return userGroups.value.filter((g) => g.username.toLowerCase().includes(kw))
})

function commandLabel(command: string) {
  return commandLabelMap.value[command] || command
}

function merchantLabel(merchantId: number) {
  if (merchantId === 0) return '不限商户'
  return merchantLabelMap.value[merchantId] || `商户 #${merchantId}`
}

function normalizeUsername(raw: string) {
  return raw.trim().replace(/^@+/, '')
}

async function loadCommands() {
  commandDefs.value = (await botUserCommandApi.getCommands()) || []
}

async function loadPermissions() {
  loading.value = true
  try {
    permissionMap.value = (await botUserCommandApi.getAll()) || {}
  } finally {
    loading.value = false
  }
}

async function loadMerchantOptions() {
  loadingMerchants.value = true
  try {
    const [payOpts, withdrawOpts] = await Promise.all([
      payMerchantApi.getOptions(),
      withdrawMerchantApi.getOptions(),
    ])
    merchantOptions.value = [
      ...(payOpts || []).map((m) => ({
        id: m.id,
        type: 'pay' as const,
        label: `[代收] ${m.merchantName} (${m.account})`,
      })),
      ...(withdrawOpts || []).map((m) => ({
        id: m.id,
        type: 'withdraw' as const,
        label: `[代付] ${m.merchantName} (${m.account})`,
      })),
    ]
  } catch {
    merchantOptions.value = []
  } finally {
    loadingMerchants.value = false
  }
}

function onSearch() {
  // 客户端筛选，无需请求
}

function onReset() {
  query.username = ''
}

function openGrantDialog() {
  Object.assign(form, { telegramUsername: '', command: '', merchantId: 0, remark: '' })
  merchantScope.value = 'all'
  dialogVisible.value = true
}

async function handleGrant() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  const telegramUsername = normalizeUsername(form.telegramUsername)
  if (!telegramUsername) {
    ElMessage.warning('请输入 Telegram 用户名')
    return
  }
  saving.value = true
  try {
    await botUserCommandApi.grant({
      telegramUsername,
      command: form.command,
      merchantId: merchantScope.value === 'all' ? 0 : form.merchantId,
      remark: form.remark || undefined,
    })
    ElMessage.success('授权成功')
    dialogVisible.value = false
    await loadPermissions()
  } finally {
    saving.value = false
  }
}

async function revokeOne(row: BotUserCommand) {
  try {
    await ElMessageBox.confirm(
      `确认撤销用户「@${row.telegramUsername}」的「${commandLabel(row.command)}」权限？`,
      '撤销确认',
      { type: 'warning' },
    )
  } catch {
    return
  }
  await botUserCommandApi.revoke(row.id)
  ElMessage.success('已撤销')
  await loadPermissions()
}

async function revokeAll(username: string) {
  try {
    await ElMessageBox.confirm(`确认撤销用户「@${username}」的全部命令权限？`, '撤销确认', {
      type: 'warning',
    })
  } catch {
    return
  }
  await botUserCommandApi.revokeAll(username)
  ElMessage.success('已全部撤销')
  await loadPermissions()
}

onMounted(async () => {
  await Promise.all([loadCommands(), loadMerchantOptions()])
  await loadPermissions()
})
</script>

<style scoped>
.user-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.user-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 16px 20px;
}
.user-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  gap: 12px;
  flex-wrap: wrap;
}
.user-name {
  font-size: 15px;
  font-weight: 600;
  color: #1e293b;
}
.user-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}
.perm-count {
  color: #64748b;
  font-size: 13px;
}
</style>
