<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>收银台会员</h2>
    </div>

    <p class="page-desc">按商户和付款方标识记录下单次数、代收成功次数。可在此拉黑或解除拉黑。解除后，连续未付款从当时重新计算，该会员的骗单标记会清除，骗子画像也会一并删除。</p>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="商户">
        <el-select v-model="query.merchantId" placeholder="全部" clearable filterable style="width: 200px">
          <el-option v-for="m in merchantOptions" :key="m.id" :label="m.merchantName" :value="m.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="付款方">
        <el-input v-model="query.userName" placeholder="付款方标识" clearable style="width: 200px" />
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="商户" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ merchantLabel(row.merchantId) }}</template>
        </el-table-column>
        <el-table-column label="付款方标识" prop="userName" min-width="160" show-overflow-tooltip>
          <template #default="{ row }"><span class="mono-text">{{ row.userName }}</span></template>
        </el-table-column>
        <el-table-column label="最近姓名" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ row.lastRealName || '-' }}</template>
        </el-table-column>
        <el-table-column label="下单次数" prop="orderCount" width="100" align="center">
          <template #default="{ row }">{{ row.orderCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="成功次数" prop="successCount" width="100" align="center">
          <template #default="{ row }">{{ row.successCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="最近下单" prop="lastOrderAt" min-width="160">
          <template #default="{ row }">{{ row.lastOrderAt || '-' }}</template>
        </el-table-column>
        <el-table-column label="最近成功" prop="lastSuccessAt" min-width="160">
          <template #default="{ row }">{{ row.lastSuccessAt || '-' }}</template>
        </el-table-column>
        <el-table-column v-if="canManage" label="操作" width="140" fixed="right" align="center">
          <template #default="{ row }">
            <el-button text type="danger" size="small" @click="openBlacklist(row)">拉黑</el-button>
            <el-button text type="primary" size="small" @click="handleUnblacklist(row)">解除</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="dialogVisible" title="拉黑会员" width="440px" :close-on-click-modal="false">
      <p class="dialog-lead">将「{{ target?.userName }}」加入黑名单后，该付款方在对应商户下无法继续收银台支付。</p>
      <el-form label-width="72px">
        <el-form-item label="原因">
          <el-input v-model="reason" type="textarea" :rows="2" maxlength="200" placeholder="拉黑原因（可选）" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="danger" :loading="saving" @click="handleBlacklist">确认拉黑</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { cashierMemberApi } from '@/api/cashierMember'
import { payMerchantApi } from '@/api/merchant'
import { useAuthStore } from '@/stores/auth'
import type { CashierMember, CashierMemberQuery, MerchantOption } from '@/types'

const authStore = useAuthStore()
const canManage = computed(() => authStore.hasPermission('cashier.member.manage'))

const list = ref<CashierMember[]>([])
const total = ref(0)
const loading = ref(false)
const merchantOptions = ref<MerchantOption[]>([])
const query = reactive<CashierMemberQuery>({ pageNumber: 1, pageSize: 20, userName: '' })

const dialogVisible = ref(false)
const saving = ref(false)
const target = ref<CashierMember | null>(null)
const reason = ref('')

function merchantLabel(merchantId?: number | null) {
  if (merchantId == null) return '-'
  return merchantOptions.value.find(item => item.id === merchantId)?.merchantName || String(merchantId)
}

async function loadMerchants() {
  try {
    merchantOptions.value = await payMerchantApi.getOptions() || []
  } catch {
    merchantOptions.value = []
  }
}

async function loadData() {
  loading.value = true
  try {
    const userName = query.userName?.trim()
    const res = await cashierMemberApi.getList({
      pageNumber: query.pageNumber,
      pageSize: query.pageSize,
      merchantId: query.merchantId || undefined,
      userName: userName || undefined,
    })
    list.value = res.records ?? []
    total.value = res.totalRow ?? res.total ?? 0
  } finally {
    loading.value = false
  }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() {
  query.pageNumber = 1
  query.pageSize = 20
  query.merchantId = undefined
  query.userName = ''
  loadData()
}
function onPageChange(page: number, size: number) { query.pageNumber = page; query.pageSize = size; loadData() }

function openBlacklist(row: CashierMember) {
  target.value = row
  reason.value = ''
  dialogVisible.value = true
}

async function handleBlacklist() {
  if (!target.value) return
  saving.value = true
  try {
    await cashierMemberApi.blacklist(target.value.id, {
      merchantId: target.value.merchantId ?? undefined,
      reason: reason.value.trim() || undefined,
    })
    ElMessage.success(`已将 ${target.value.userName} 加入黑名单`)
    dialogVisible.value = false
  } finally {
    saving.value = false
  }
}

async function handleUnblacklist(row: CashierMember) {
  await ElMessageBox.confirm(
    `确认解除付款方「${row.userName}」的拉黑？解除后连续未付款从现在重新计算，该会员的骗单标记会清除，骗子画像也会一并删除。`,
    '解除拉黑',
    { type: 'warning' },
  )
  await cashierMemberApi.unblacklist(row.id)
  ElMessage.success('已解除')
}

onMounted(() => {
  void loadMerchants()
  void loadData()
})
</script>

<style scoped>
.page-desc { margin: 0 0 12px; font-size: 13px; color: #334155; line-height: 1.5; }
.dialog-lead { margin: 0 0 12px; font-size: 13px; color: #334155; line-height: 1.5; }
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }
</style>
