<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>骗子画像</h2>
    </div>

    <p class="page-desc">点击「骗子」拉黑后，系统会分析该会员最近 7 天的订单和行为，生成骗子画像。分析通常几十秒内完成。未配置 AI 服务时不会生成画像，拉黑仍然生效。生成日期按点「骗子」的时间筛选；收银台订单统计里的骗单按下单时间计算。骗单状态按该会员任一骗单的当前状态筛选，成功和已冲正的骗单即实际损失。解除拉黑后，该会员的画像会一并删除。</p>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="商户">
        <el-select v-model="query.merchantId" placeholder="全部" clearable filterable style="width: 200px">
          <el-option v-for="m in merchantOptions" :key="m.id" :label="m.merchantName" :value="m.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="付款方">
        <el-input v-model="query.userName" placeholder="付款方标识" clearable style="width: 200px" />
      </el-form-item>
      <el-form-item label="分析状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 140px">
          <el-option v-for="item in STATUS_OPTIONS" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="骗单状态">
        <el-select v-model="query.orderStatus" placeholder="全部" clearable style="width: 140px">
          <el-option v-for="item in ORDER_STATUS_OPTIONS" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="拉黑日期">
        <el-date-picker
          v-model="dateRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          style="width: 260px"
        />
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <p class="list-count">共 {{ total }} 人（按点「骗子」时间）</p>
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="商户" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ merchantLabel(row.merchantId) }}</template>
        </el-table-column>
        <el-table-column label="付款方标识" min-width="160" show-overflow-tooltip>
          <template #default="{ row }"><span class="mono-text">{{ row.userName }}</span></template>
        </el-table-column>
        <el-table-column label="触发订单" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">
            <el-button v-if="row.triggerOrderNo" text type="primary" size="small" @click="openOrder(row.triggerOrderNo)">{{ row.triggerOrderNo }}</el-button>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="触发状态" width="110" align="center">
          <template #default="{ row }">
            <StatusTag v-if="row.triggerOrderStatus" :status="row.triggerOrderStatus" :status-name="row.triggerOrderStatusName" />
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="骗单明细" min-width="260">
          <template #default="{ row }">
            <div v-if="scamOrdersOf(row).length" class="scam-order-list">
              <div v-for="item in scamOrdersOf(row)" :key="item.platformOrderNo" class="scam-order-item">
                <el-button text type="primary" size="small" @click="openOrder(item.platformOrderNo)">{{ item.platformOrderNo }}</el-button>
                <StatusTag v-if="item.status" :status="item.status" :status-name="item.statusName" />
                <span class="scam-order-amount" :class="{ 'is-loss': isLossScam(item) }">{{ formatCnyYuan(item.amount) }}</span>
              </div>
            </div>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="statusTag(row.status)" size="small">{{ statusLabel(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="订单数" width="80" align="center">
          <template #default="{ row }">{{ row.orderCount ?? '-' }}</template>
        </el-table-column>
        <el-table-column label="骗单数" width="80" align="center">
          <template #default="{ row }">
            <el-button text type="primary" size="small" @click="openScamOrders(row)">{{ row.scamOrderCount ?? 0 }}</el-button>
          </template>
        </el-table-column>
        <el-table-column label="总结" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">{{ row.summary || (row.status === 'failed' ? row.error : '-') }}</template>
        </el-table-column>
        <el-table-column label="生成时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" width="140" fixed="right" align="center">
          <template #default="{ row }">
            <el-button text type="primary" size="small" @click="openDetail(row.id)">详情</el-button>
            <el-button v-if="canReanalyze(row)" text type="warning" size="small" :loading="reanalyzingId === row.id" @click="reanalyze(row)">重新分析</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="detailVisible" title="骗子画像详情" width="min(860px, 96vw)" :close-on-click-modal="false" @closed="stopPoll">
      <div v-loading="detailLoading">
        <template v-if="detail">
          <div class="detail-meta">
            <span>付款方 <strong class="mono-text">{{ detail.userName }}</strong></span>
            <span>商户 {{ merchantLabel(detail.merchantId) }}</span>
            <span>状态 <el-tag :type="statusTag(detail.status)" size="small">{{ statusLabel(detail.status) }}</el-tag></span>
            <span>订单 {{ detail.orderCount ?? '-' }} 笔</span>
            <span>
              骗单
              <el-button text type="primary" size="small" @click="openScamOrders(detail)">{{ detail.scamOrderCount ?? 0 }}</el-button>
              笔
            </span>
            <span>生成 {{ detail.createdAt || '-' }}</span>
          </div>
          <p v-if="detail.triggerOrderNo" class="detail-line">
            触发订单：
            <el-button text type="primary" size="small" @click="openOrder(detail.triggerOrderNo)">{{ detail.triggerOrderNo }}</el-button>
            <StatusTag v-if="detail.triggerOrderStatus" :status="detail.triggerOrderStatus" :status-name="detail.triggerOrderStatusName" />
          </p>
          <div v-if="scamOrdersOf(detail).length" class="scam-order-detail">
            <h3 class="detail-title">骗单明细</h3>
            <div v-for="item in scamOrdersOf(detail)" :key="item.platformOrderNo" class="scam-order-item">
              <el-button text type="primary" size="small" @click="openOrder(item.platformOrderNo)">{{ item.platformOrderNo }}</el-button>
              <StatusTag v-if="item.status" :status="item.status" :status-name="item.statusName" />
              <span class="scam-order-amount" :class="{ 'is-loss': isLossScam(item) }">{{ formatCnyYuan(item.amount) }}</span>
              <span class="text-muted">{{ item.createdAt || '' }}</span>
            </div>
          </div>
          <div v-if="isAnalyzing(detail)" class="analyzing-box">
            <el-icon class="is-loading"><Loading /></el-icon>
            <span>分析中，通常几十秒内完成</span>
          </div>
          <p v-else-if="detail.status === 'failed'" class="fail-text">分析失败：{{ detail.error || '未知原因' }}</p>
          <template v-else-if="detail.status === 'done'">
            <h3 class="detail-title">总结</h3>
            <p class="detail-summary">{{ detail.summary || '-' }}</p>
            <h3 class="detail-title">可疑行为</h3>
            <p v-if="!detail.behaviors?.length" class="text-muted">暂无可疑行为</p>
            <div v-for="(item, index) in detail.behaviors || []" :key="`${item.tag}-${index}`" class="behavior-card">
              <strong>{{ item.tag }}</strong>
              <p>{{ item.description }}</p>
              <div v-if="item.orderNos?.length" class="behavior-orders">
                依据订单：
                <el-button v-for="orderNo in item.orderNos" :key="orderNo" text type="primary" size="small" @click="openOrder(orderNo)">{{ orderNo }}</el-button>
              </div>
            </div>
          </template>
          <el-collapse v-if="detail.material" class="material-box">
            <el-collapse-item title="发给 AI 的材料（已脱敏）" name="material">
              <pre class="material-text">{{ detail.material }}</pre>
            </el-collapse-item>
          </el-collapse>
          <p class="detail-foot">
            模型 {{ detail.model || '-' }}
            <template v-if="detail.elapsedMs != null"> · 耗时 {{ Math.round(detail.elapsedMs / 1000) }} 秒</template>
            <template v-if="detail.promptTokens != null"> · 输入 {{ detail.promptTokens }} token</template>
            <template v-if="detail.completionTokens != null"> · 输出 {{ detail.completionTokens }} token</template>
          </p>
        </template>
      </div>
      <template #footer>
        <el-button v-if="detail && canReanalyze(detail)" type="warning" :loading="reanalyzingId === detail.id" @click="reanalyze(detail)">重新分析</el-button>
        <el-button @click="detailVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <PayOrderDetail ref="detailDialogRef" />
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'CashierScamProfileList' })
import { computed, onActivated, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Loading } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import PayOrderDetail from '@/views/pay/PayOrderDetail.vue'
import StatusTag from '@/views/pay/components/StatusTag.vue'
import { cashierScamApi } from '@/api/cashierScam'
import { payMerchantApi } from '@/api/merchant'
import { runInBackground } from '@/api/http'
import { useAuthStore } from '@/stores/auth'
import { formatCnyYuan } from '@/utils/amountFormat'
import { businessToday } from '@/utils/settlement'
import type { CashierScamOrder, CashierScamProfile, CashierScamProfileQuery, MerchantOption } from '@/types'

const STATUS_OPTIONS = [
  { value: 'pending', label: '排队中' },
  { value: 'processing', label: '分析中' },
  { value: 'done', label: '已完成' },
  { value: 'failed', label: '失败' },
] as const

const ORDER_STATUS_OPTIONS = [
  { value: 'success', label: '成功' },
  { value: 'reversed', label: '已冲正' },
  { value: 'failed', label: '失败' },
  { value: 'pending_review', label: '待审核' },
] as const

function todayDateOnlyRange(): [string, string] {
  const today = businessToday()
  const ymd = `${today.year}-${String(today.month).padStart(2, '0')}-${String(today.day).padStart(2, '0')}`
  return [ymd, ymd]
}

const authStore = useAuthStore()
const route = useRoute()
const router = useRouter()
const canManage = computed(() => !authStore.isSuperAdmin && authStore.hasPermission('cashier.blacklist.manage'))

const list = ref<CashierScamProfile[]>([])
const total = ref(0)
const loading = ref(false)
const merchantOptions = ref<MerchantOption[]>([])
const query = reactive<CashierScamProfileQuery>({ pageNumber: 1, pageSize: 20, userName: '', status: undefined, orderStatus: undefined })
const dateRange = ref<[string, string] | null>(todayDateOnlyRange())

const detailVisible = ref(false)
const detailLoading = ref(false)
const detail = ref<CashierScamProfile | null>(null)
const reanalyzingId = ref<number | null>(null)
const detailDialogRef = ref<InstanceType<typeof PayOrderDetail> | null>(null)
let pollTimer = 0

function merchantLabel(merchantId?: number | null) {
  if (merchantId == null) return '-'
  return merchantOptions.value.find(item => item.id === merchantId)?.merchantName || String(merchantId)
}

function scamOrdersOf(row?: CashierScamProfile | null) {
  return row?.scamOrders || []
}

function isLossScam(order: CashierScamOrder) {
  return order.status === 'success' || order.status === 'reversed'
}

function statusLabel(status?: string | null) {
  if (status === 'pending' || status === 'processing') return '分析中'
  return STATUS_OPTIONS.find(item => item.value === status)?.label || status || '-'
}

function statusTag(status?: string | null) {
  if (status === 'done') return 'success'
  if (status === 'failed') return 'danger'
  if (status === 'pending' || status === 'processing') return 'warning'
  return 'info'
}

function parseTime(value?: string | null) {
  if (!value) return null
  const ms = Date.parse(value.includes('T') ? value : value.replace(' ', 'T'))
  return Number.isFinite(ms) ? ms : null
}

function isAnalyzing(row: CashierScamProfile) {
  return row.status === 'pending' || row.status === 'processing'
}

function canReanalyze(row: CashierScamProfile) {
  if (!canManage.value) return false
  if (row.status === 'done' || row.status === 'failed') return true
  if (row.status !== 'processing') return false
  const updated = parseTime(row.updatedAt)
  return updated != null && Date.now() - updated > 10 * 60 * 1000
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
    const [from, to] = dateRange.value || []
    const res = await cashierScamApi.getList({
      pageNumber: query.pageNumber,
      pageSize: query.pageSize,
      merchantId: query.merchantId || undefined,
      userName: userName || undefined,
      status: query.status || undefined,
      orderStatus: query.orderStatus || undefined,
      from: from || undefined,
      to: to || undefined,
    })
    list.value = res.records ?? []
    total.value = res.totalRow ?? 0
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
  query.status = undefined
  query.orderStatus = undefined
  dateRange.value = todayDateOnlyRange()
  loadData()
}
function onPageChange(page: number, size: number) { query.pageNumber = page; query.pageSize = size; loadData() }

function openOrder(orderNo?: string | null) {
  const value = orderNo?.trim()
  if (!value) return
  detailDialogRef.value?.open(value, { cashier: true })
}

function openScamOrders(row: CashierScamProfile) {
  const query: Record<string, string> = {
    payerUserName: row.userName,
    scam: 'true',
  }
  if (row.merchantId != null) query.merchantId = String(row.merchantId)
  void router.push({ path: '/pay/cashier-orders', query })
}

function stopPoll() {
  if (pollTimer) window.clearInterval(pollTimer)
  pollTimer = 0
}

function startPoll() {
  stopPoll()
  pollTimer = window.setInterval(() => {
    if (!detail.value || !isAnalyzing(detail.value)) {
      stopPoll()
      return
    }
    void runInBackground(() => refreshDetail(detail.value!.id, true))
  }, 5000)
}

async function refreshDetail(id: number, silent = false) {
  if (!silent) detailLoading.value = true
  try {
    const next = await cashierScamApi.getDetail(id)
    detail.value = next
    const index = list.value.findIndex(item => item.id === id)
    if (index >= 0) list.value[index] = { ...list.value[index], ...next, material: list.value[index].material }
    if (isAnalyzing(next)) startPoll()
    else stopPoll()
  } finally {
    if (!silent) detailLoading.value = false
  }
}

async function openDetail(id: number) {
  detailVisible.value = true
  detail.value = null
  await refreshDetail(id)
}

async function reanalyze(row: CashierScamProfile) {
  if (!canReanalyze(row) || reanalyzingId.value) return
  reanalyzingId.value = row.id
  try {
    const next = await cashierScamApi.reanalyze(row.id)
    ElMessage.success('已重新排队分析')
    const index = list.value.findIndex(item => item.id === row.id)
    if (index >= 0) list.value[index] = { ...list.value[index], ...next, material: list.value[index].material }
    if (detail.value?.id === row.id) {
      detail.value = next
      startPoll()
    }
  } finally {
    reanalyzingId.value = null
  }
}

function openFromQuery() {
  const raw = Array.isArray(route.query.id) ? route.query.id[0] : route.query.id
  const id = Number(raw)
  if (!Number.isFinite(id) || id <= 0) return
  void openDetail(id)
}

watch(() => route.query.id, () => { openFromQuery() })

watch(detailVisible, (visible) => {
  if (visible) return
  stopPoll()
  if (route.query.id) {
    const nextQuery = { ...route.query }
    delete nextQuery.id
    void router.replace({ path: route.path, query: nextQuery })
  }
})

let profileListReady = false

onMounted(() => {
  void loadMerchants()
  void loadData()
  openFromQuery()
  profileListReady = true
})

onActivated(() => {
  if (!profileListReady) return
  void loadData()
})

onBeforeUnmount(() => { stopPoll() })
</script>

<style scoped>
.page-desc { margin: 0 0 12px; font-size: 13px; color: #334155; line-height: 1.5; }
.list-count { margin: 0 0 10px; font-size: 13px; color: #334155; }
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }
.text-muted { color: #334155; }
.detail-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 18px;
  margin-bottom: 12px;
  font-size: 13px;
  color: #334155;
}
.detail-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0 0 12px;
  font-size: 13px;
  color: #334155;
}
.analyzing-box {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 12px 0;
  color: #b45309;
  font-size: 13px;
}
.fail-text { margin: 12px 0; color: #dc2626; font-size: 13px; line-height: 1.6; }
.detail-title { margin: 16px 0 8px; font-size: 14px; color: #1e293b; }
.detail-summary { margin: 0; font-size: 13px; color: #334155; line-height: 1.7; white-space: pre-wrap; }
.behavior-card {
  margin-bottom: 10px;
  padding: 10px 12px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #f8fafc;
}
.behavior-card strong { font-size: 13px; color: #1e293b; }
.behavior-card p { margin: 6px 0 0; font-size: 13px; color: #334155; line-height: 1.6; }
.behavior-orders { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-top: 6px; font-size: 13px; color: #475569; }
.material-box { margin-top: 16px; }
.material-text {
  margin: 0;
  max-height: 280px;
  overflow: auto;
  white-space: pre-wrap;
  font-size: 12px;
  line-height: 1.6;
  color: #334155;
}
.detail-foot { margin: 12px 0 0; font-size: 12px; color: #64748b; }
.scam-order-list,
.scam-order-detail { display: flex; flex-direction: column; gap: 4px; }
.scam-order-detail { margin: 0 0 12px; }
.scam-order-item {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
}
.scam-order-amount { color: #334155; }
.scam-order-amount.is-loss { color: #dc2626; font-weight: 650; }
</style>
