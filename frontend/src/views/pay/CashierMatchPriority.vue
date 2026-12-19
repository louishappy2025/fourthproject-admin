<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>撮合优先级</h2>
      <el-button v-if="canUpdate" type="primary" :disabled="!dirty" :loading="saving" @click="handleSave">保存</el-button>
    </div>

    <p class="page-desc">数字越大越优先，未设置视为 0。保存后立即对后续撮合生效。先撮合同金额代付单，全部没有才撮合可拆分单；优先级只在同一步骤内生效。共享方按整体排序，其下代付商户按对方系统自己设置的优先级展开。未设置任何优先级时，本系统与共享方的同金额单按创建时间混排。</p>

    <div class="table-card">
      <el-table v-loading="loading" :data="rows" stripe style="width: 100%">
        <el-table-column label="类型" width="90" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.kind === 'shared'" type="warning" size="small">共享</el-tag>
            <span v-else>商户</span>
          </template>
        </el-table-column>
        <el-table-column label="名称" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">{{ row.name }}</template>
        </el-table-column>
        <el-table-column label="账号" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">
            <span v-if="row.account" class="mono-text">{{ row.account }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.kind === 'merchant'" :type="row.status === 1 ? 'success' : 'info'" size="small">
              {{ row.status === 1 ? '启用' : '禁用' }}
            </el-tag>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="优先级" width="180" align="center">
          <template #default="{ row }">
            <el-input-number
              v-if="canUpdate"
              v-model="row.priority"
              :min="0"
              :max="9999"
              :precision="0"
              :step="1"
              controls-position="right"
            />
            <span v-else>{{ row.priority }}</span>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { cashierMatchPriorityApi } from '@/api/cashierMatchPriority'
import { useAuthStore } from '@/stores/auth'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import type { CashierMatchPriorityItem, CashierMatchPriorityResp } from '@/types'

defineOptions({ name: 'CashierMatchPriority' })

type PriorityRow = {
  key: string
  kind: 'shared' | 'merchant'
  targetType: CashierMatchPriorityItem['targetType']
  targetId: number
  name: string
  account?: string
  status?: number
  priority: number
  originalPriority: number
}

const authStore = useAuthStore()
const { canWrite, hasPermission } = useTenantBusinessWrite()
const canUpdate = computed(() => canWrite.value && hasPermission('withdraw.merchant.update'))

const loading = ref(false)
const saving = ref(false)
const rows = ref<PriorityRow[]>([])

const dirty = computed(() => rows.value.some(row => row.priority !== row.originalPriority))

function merchantName(merchantName: string | null | undefined, account: string) {
  const name = merchantName?.trim()
  return name || account
}

function applyResp(resp: CashierMatchPriorityResp) {
  const next: PriorityRow[] = [
    ...(resp.sharedSystems ?? []).map(item => ({
      key: `shared:${item.systemId}`,
      kind: 'shared' as const,
      targetType: 'shared_tenant' as const,
      targetId: item.systemId,
      name: item.systemName,
      priority: item.priority ?? 0,
      originalPriority: item.priority ?? 0,
    })),
    ...(resp.merchants ?? []).map(item => ({
      key: `merchant:${item.merchantId}`,
      kind: 'merchant' as const,
      targetType: 'withdraw_merchant' as const,
      targetId: item.merchantId,
      name: merchantName(item.merchantName, item.account),
      account: item.account,
      status: item.status,
      priority: item.priority ?? 0,
      originalPriority: item.priority ?? 0,
    })),
  ]
  next.sort((a, b) => b.originalPriority - a.originalPriority || a.key.localeCompare(b.key))
  rows.value = next
}

async function loadData() {
  if (authStore.isSuperAdmin) {
    rows.value = []
    return
  }
  loading.value = true
  try {
    applyResp(await cashierMatchPriorityApi.get())
  } finally {
    loading.value = false
  }
}

function changedItems(): CashierMatchPriorityItem[] | null {
  const items: CashierMatchPriorityItem[] = []
  for (const row of rows.value) {
    if (row.priority === row.originalPriority) continue
    if (!Number.isInteger(row.priority) || row.priority < 0 || row.priority > 9999) {
      ElMessage.warning('优先级须为 0 到 9999 的整数')
      return null
    }
    items.push({
      targetType: row.targetType,
      targetId: row.targetId,
      priority: row.priority,
    })
  }
  return items
}

async function handleSave() {
  const items = changedItems()
  if (!items) return
  if (!items.length) {
    ElMessage.info('没有改动')
    return
  }
  saving.value = true
  try {
    applyResp(await cashierMatchPriorityApi.save(items))
    ElMessage.success('保存成功')
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  void loadData()
})
</script>

<style scoped>
.page-desc { margin: 0 0 12px; font-size: 13px; color: #334155; line-height: 1.5; }
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }
.text-muted { color: #334155; }
</style>
