<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>代付管理员</h2>
      <el-button v-if="canSeePage && selectedMerchantId" type="primary" :icon="Refresh" :loading="loading" @click="loadAdmins">刷新</el-button>
    </div>

    <el-alert
      v-if="!canSeePage"
      type="warning"
      :closable="false"
      show-icon
      title="当前账号无「代付管理员」查看权限，请联系管理员分配 withdraw.df_admin.view。"
      class="perm-alert"
    />

    <template v-else>
      <div class="toolbar-card">
        <el-form inline>
          <el-form-item label="代付商户">
            <el-select
              v-model="selectedMerchantId"
              filterable
              clearable
              placeholder="请选择商户"
              style="width: 280px"
              :loading="loadingMerchants"
              @change="onMerchantChange"
            >
              <el-option
                v-for="m in merchantOptions"
                :key="m.id"
                :label="`${m.merchantName} (${m.account})`"
                :value="m.id"
              />
            </el-select>
          </el-form-item>
        </el-form>
      </div>

      <div v-if="!selectedMerchantId" class="hint-muted">请先选择代付商户，再查看或维护该商户下的 Telegram 管理员。</div>

      <div v-else class="table-card">
        <div v-if="canDfAdminCreate" class="add-row">
          <el-input
            v-model="newTelegramUsername"
            placeholder="Telegram 用户名，不含 @"
            clearable
            style="max-width: 280px"
            @keyup.enter="addAdmin"
          />
          <el-button type="primary" :loading="saving" @click="addAdmin">添加</el-button>
        </div>
        <el-table v-loading="loading" :data="admins" size="small" style="width: 100%" :border="false">
          <el-table-column label="用户名" prop="telegramUsername" min-width="160" />
          <el-table-column label="创建时间" prop="createdAt" min-width="160" />
          <el-table-column v-if="canDfAdminDelete" label="操作" width="88" fixed="right">
            <template #default="{ row }">
              <el-button text type="danger" size="small" @click="removeAdmin(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import { withdrawMerchantApi } from '@/api/merchant'
import { withdrawDfAdminApi } from '@/api/withdraw'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import type { Merchant, MerchantOption, WithdrawDfAdmin } from '@/types'

const route = useRoute()
const { hasPermission } = useTenantBusinessWrite()

const canDfAdminCreate = computed(() => hasPermission('withdraw.df_admin.create'))
const canDfAdminDelete = computed(() => hasPermission('withdraw.df_admin.delete'))
const canSeePage = computed(() =>
  hasPermission('withdraw.df_admin.view') || canDfAdminCreate.value || canDfAdminDelete.value,
)

const merchantOptions = ref<MerchantOption[]>([])
const loadingMerchants = ref(false)
const selectedMerchantId = ref<number | undefined>(undefined)

const admins = ref<WithdrawDfAdmin[]>([])
const loading = ref(false)
const newTelegramUsername = ref('')
const saving = ref(false)

function normalizeTelegramUsername(raw: string): string {
  return raw.trim().replace(/^@+/, '')
}

async function loadMerchantOptions() {
  loadingMerchants.value = true
  try {
    const res = await withdrawMerchantApi.getList({ pageNumber: 1, pageSize: 500 })
    merchantOptions.value = (res.records || []).map((m: Merchant) => ({
      id: m.id,
      account: m.account,
      merchantName: m.merchantName,
      status: m.status,
    }))
  } catch {
    merchantOptions.value = []
  } finally {
    loadingMerchants.value = false
  }
}

async function loadAdmins() {
  if (!selectedMerchantId.value || !canSeePage.value) {
    admins.value = []
    return
  }
  loading.value = true
  try {
    admins.value = (await withdrawDfAdminApi.getList(selectedMerchantId.value)) || []
  } catch {
    admins.value = []
  } finally {
    loading.value = false
  }
}

function onMerchantChange() {
  loadAdmins()
}

async function addAdmin() {
  const telegramUsername = normalizeTelegramUsername(newTelegramUsername.value)
  if (!selectedMerchantId.value) {
    ElMessage.warning('请先选择代付商户')
    return
  }
  if (!telegramUsername) {
    ElMessage.warning('请输入 Telegram 用户名')
    return
  }
  saving.value = true
  try {
    await withdrawDfAdminApi.add({ merchantId: selectedMerchantId.value, telegramUsername })
    ElMessage.success('已添加')
    newTelegramUsername.value = ''
    await loadAdmins()
  } finally {
    saving.value = false
  }
}

async function removeAdmin(row: WithdrawDfAdmin) {
  if (!selectedMerchantId.value) return
  try {
    await ElMessageBox.confirm(`确定移除代付管理员「${row.telegramUsername}」？`, '确认', { type: 'warning' })
  } catch {
    return
  }
  await withdrawDfAdminApi.remove({ merchantId: selectedMerchantId.value, telegramUsername: row.telegramUsername })
  ElMessage.success('已移除')
  await loadAdmins()
}

function applyQueryMerchantId() {
  const q = route.query.merchantId
  if (q === undefined || q === '') return
  const id = Number(Array.isArray(q) ? q[0] : q)
  if (!Number.isFinite(id) || id <= 0) return
  selectedMerchantId.value = id
}

onMounted(async () => {
  await loadMerchantOptions()
  applyQueryMerchantId()
  if (selectedMerchantId.value) loadAdmins()
})

watch(
  () => route.query.merchantId,
  () => {
    applyQueryMerchantId()
    if (selectedMerchantId.value) loadAdmins()
  },
)
</script>

<style scoped>
.perm-alert { margin-bottom: 16px; }
.toolbar-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 16px 20px;
  margin-bottom: 16px;
}
.hint-muted {
  color: #64748b;
  font-size: 13px;
  padding: 8px 4px 16px;
}
.add-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
</style>
