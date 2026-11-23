<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>机器人命令权限</h2>
      <el-button v-if="canManage" type="primary" :icon="Plus" @click="openBatchDialog()">授予权限</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="Telegram 用户">
        <el-input v-model="query.username" placeholder="用户名（含 @ 或不含）" clearable style="width: 200px" />
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable
        :data="list"
        :total="total"
        :loading="loading"
        :page="query.pageNumber"
        :size="query.pageSize"
        @page-change="onPageChange"
        @row-click="openDetail"
      >
        <el-table-column label="Telegram 用户" min-width="180">
          <template #default="{ row }">
            <span class="username-cell">@{{ row.telegramUsername }}</span>
          </template>
        </el-table-column>
        <el-table-column label="命令数" prop="commandCount" width="100" align="center" />
        <el-table-column label="最近授权" prop="lastGrantedAt" min-width="160" />
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <el-button text type="primary" size="small" @click.stop="openDetail(row)">查看权限</el-button>
            <el-button
              v-if="canManage"
              text
              type="danger"
              size="small"
              @click.stop="revokeAll(row.telegramUsername)"
            >
              撤销全部
            </el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-drawer
      v-model="detailVisible"
      :title="detailUsername ? `@${detailUsername} 的命令权限` : '命令权限明细'"
      size="640px"
      :destroy-on-close="true"
    >
      <div v-loading="detailLoading" class="detail-body">
        <div v-if="canManage" class="detail-toolbar">
          <el-button type="primary" :icon="Plus" @click="openBatchDialog(detailUsername)">授予权限</el-button>
          <el-button type="danger" @click="revokeAll(detailUsername)">撤销全部</el-button>
        </div>
        <el-table :data="detailList" size="small" style="width: 100%" :border="false">
          <el-table-column label="命令" min-width="200">
            <template #default="{ row }">
              {{ commandLabel(row.command) }}
            </template>
          </el-table-column>
          <el-table-column label="商户范围" min-width="180">
            <template #default="{ row }">
              {{ merchantScopeLabel(row) }}
            </template>
          </el-table-column>
          <el-table-column label="备注" prop="remark" min-width="120" show-overflow-tooltip />
          <el-table-column label="授权时间" prop="createdAt" min-width="160" />
          <el-table-column v-if="canManage" label="操作" width="80" fixed="right">
            <template #default="{ row }">
              <el-button text type="danger" size="small" @click="revokeOne(row)">撤销</el-button>
            </template>
          </el-table-column>
        </el-table>
        <el-empty v-if="!detailLoading && detailList.length === 0" description="该账号暂无命令权限" />
      </div>
    </el-drawer>

  </div>

  <!-- 批量授权弹窗 -->
  <el-dialog v-model="batchDialogVisible" title="批量授予命令权限" width="520px" :close-on-click-modal="false">
    <el-form ref="batchFormRef" :model="batchForm" :rules="batchRules" label-width="110px">
      <el-form-item label="Telegram 用户" prop="telegramUsernames">
        <el-select
          v-model="batchForm.telegramUsernames"
          multiple
          filterable
          allow-create
          default-first-option
          :reserve-keyword="false"
          placeholder="输入用户名后回车，可同时授权多人"
          style="width: 100%"
        />
        <p class="form-hint">含 @ 或不含均可；支持粘贴多个，用逗号或空格分隔</p>
      </el-form-item>
      <el-form-item label="命令列表" prop="commands">
        <el-select v-model="batchForm.commands" multiple filterable placeholder="可多选" style="width: 100%" :loading="commandsLoading">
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
        <el-radio-group v-model="batchMerchantScope">
          <el-radio value="all">不限商户</el-radio>
          <el-radio value="specific">指定商户</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item v-if="batchMerchantScope === 'specific'" label="指定商户" prop="merchantId">
        <el-select
          v-model="batchForm.merchantId"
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
        <el-input v-model="batchForm.remark" type="textarea" :rows="2" placeholder="选填，统一应用到所有条目" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="batchDialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="batchSaving" @click="handleBatchGrant">批量授予</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { botUserCommandApi } from '@/api/robot'
import { payMerchantApi, withdrawMerchantApi } from '@/api/merchant'
import { useAuthStore } from '@/stores/auth'
import type {
  BotCommandDef,
  BotUserCommand,
  BotUserCommandAccount,
  BotUserCommandBatchGrantForm,
  BotUserCommandUserQuery,
} from '@/types'

interface MerchantPickOption {
  id: number
  type: 'pay' | 'withdraw'
  label: string
}

const authStore = useAuthStore()
const canManage = computed(() =>
  authStore.hasPermission('system.robot.manage') && !authStore.isSuperAdmin,
)

const list = ref<BotUserCommandAccount[]>([])
const total = ref(0)
const loading = ref(false)
const batchSaving = ref(false)
const commandsLoading = ref(false)
const loadingMerchants = ref(false)
const batchDialogVisible = ref(false)
const batchFormRef = ref<FormInstance>()

const detailVisible = ref(false)
const detailLoading = ref(false)
const detailUsername = ref('')
const detailList = ref<BotUserCommand[]>([])

const commandDefs = ref<BotCommandDef[]>([])
const merchantOptions = ref<MerchantPickOption[]>([])

const query = reactive<BotUserCommandUserQuery>({ pageNumber: 1, pageSize: 20, username: '' })
const batchMerchantScope = ref<'all' | 'specific'>('all')
const batchForm = reactive<BotUserCommandBatchGrantForm>({
  telegramUsernames: [],
  commands: [],
  merchantId: 0,
  remark: '',
})

const batchRules = computed<FormRules>(() => ({
  telegramUsernames: [{
    type: 'array',
    required: true,
    min: 1,
    message: '请至少输入一个 Telegram 用户名',
    trigger: 'change',
  }],
  commands: [{ required: true, type: 'array', min: 1, message: '请至少选择一条命令', trigger: 'change' }],
  merchantId: batchMerchantScope.value === 'specific'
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

function commandLabel(command: string) {
  return commandLabelMap.value[command] || command
}

function merchantScopeLabel(row: Pick<BotUserCommand, 'merchantId' | 'merchantAccount'>) {
  if (row.merchantId === 0) return '不限商户'
  return row.merchantAccount || `商户 #${row.merchantId}`
}

function normalizeUsername(raw: string) {
  return raw.trim().replace(/^@+/, '')
}

function parseUsernames(raw: string[]) {
  const out: string[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    for (const part of String(item).split(/[\s,;，；]+/)) {
      const username = normalizeUsername(part)
      if (!username) continue
      const key = username.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      out.push(username)
    }
  }
  return out
}

async function loadCommands(username?: string) {
  commandsLoading.value = true
  try {
    commandDefs.value = (await botUserCommandApi.getCommands(username)) || []
  } finally {
    commandsLoading.value = false
  }
}

async function loadList() {
  loading.value = true
  try {
    const params: BotUserCommandUserQuery = {
      pageNumber: query.pageNumber,
      pageSize: query.pageSize,
    }
    const username = normalizeUsername(query.username || '')
    if (username) params.username = username
    const res = await botUserCommandApi.getUsers(params)
    list.value = res.records || []
    total.value = res.totalRow || 0
  } finally {
    loading.value = false
  }
}

async function loadDetail(username: string) {
  if (!username) {
    detailList.value = []
    return
  }
  detailLoading.value = true
  try {
    detailList.value = (await botUserCommandApi.getByUser(username)) || []
  } finally {
    detailLoading.value = false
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
  query.pageNumber = 1
  loadList()
}

function onReset() {
  Object.assign(query, { pageNumber: 1, pageSize: 20, username: '' })
  loadList()
}

function onPageChange(page: number, size: number) {
  query.pageNumber = page
  query.pageSize = size
  loadList()
}

function openDetail(row: BotUserCommandAccount) {
  detailUsername.value = row.telegramUsername
  detailVisible.value = true
  loadDetail(row.telegramUsername)
}

function openBatchDialog(presetUsername?: string) {
  const username = typeof presetUsername === 'string' ? normalizeUsername(presetUsername) : ''
  batchMerchantScope.value = 'all'
  batchDialogVisible.value = true
  Object.assign(batchForm, {
    telegramUsernames: username ? [username] : [],
    commands: [],
    merchantId: 0,
    remark: '',
  })
}

watch(
  () => batchForm.telegramUsernames.slice(),
  (names) => {
    if (!batchDialogVisible.value) return
    const parsed = parseUsernames(names)
    loadCommands(parsed.length === 1 ? parsed[0] : undefined)
  },
)

async function handleBatchGrant() {
  const valid = await batchFormRef.value?.validate().catch(() => false)
  if (!valid) return
  const telegramUsernames = parseUsernames(batchForm.telegramUsernames)
  if (!telegramUsernames.length) {
    ElMessage.warning('请输入 Telegram 用户名')
    return
  }
  batchSaving.value = true
  try {
    const result = await botUserCommandApi.grantBatch({
      telegramUsernames,
      commands: batchForm.commands,
      merchantId: batchMerchantScope.value === 'all' ? 0 : (batchForm.merchantId ?? 0),
      remark: batchForm.remark || undefined,
    })
    ElMessage.success(`批量授权成功，共授予 ${result.length} 条权限`)
    batchDialogVisible.value = false
    await loadList()
    if (detailVisible.value && telegramUsernames.includes(detailUsername.value)) {
      await loadDetail(detailUsername.value)
    }
  } finally {
    batchSaving.value = false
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
  await loadList()
  if (detailVisible.value && detailUsername.value === row.telegramUsername) {
    await loadDetail(row.telegramUsername)
  }
}

async function revokeAll(username: string) {
  const normalized = normalizeUsername(username)
  if (!normalized) return
  try {
    await ElMessageBox.confirm(`确认撤销用户「@${normalized}」的全部命令权限？`, '撤销确认', {
      type: 'warning',
    })
  } catch {
    return
  }
  await botUserCommandApi.revokeAll(normalized)
  ElMessage.success('已全部撤销')
  detailVisible.value = false
  await loadList()
}

onMounted(async () => {
  await Promise.all([loadMerchantOptions(), loadList()])
})
</script>

<style scoped>
.username-cell {
  font-weight: 500;
  color: #1e293b;
}
.form-hint {
  margin: 4px 0 0;
  font-size: 12px;
  color: #334155;
  line-height: 1.4;
}
.detail-body {
  min-height: 200px;
}
.detail-toolbar {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}
:deep(.el-table__row) {
  cursor: pointer;
}
</style>
