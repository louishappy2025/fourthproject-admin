<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>支付订单</h2>
      <div class="page-title-bar-actions">
        <ListAutoRefresh v-model:enabled="autoRefreshEnabled" v-model:interval="intervalSeconds" />
        <el-button v-if="canExport" :loading="exporting" @click="onExport">导出 Excel</el-button>
        <el-button type="primary" :icon="Refresh" @click="loadData()">刷新</el-button>
      </div>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="平台订单号">
        <el-input v-model="query.platformOrderNo" placeholder="请输入" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="商户订单号">
        <el-input v-model="query.merchantOrderNo" placeholder="请输入" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 130px">
          <el-option label="已创建" value="created" />
          <el-option label="待回调" value="waiting_callback" />
          <el-option label="转发失败" value="forward_failed" />
          <el-option label="待审核" value="pending_review" />
          <el-option label="成功" value="success" />
          <el-option label="失败" value="failed" />
          <el-option label="已过期" value="expired" />
          <el-option label="已冲正" value="reversed" />
        </el-select>
      </el-form-item>
      <el-form-item label="是否测试">
        <el-select v-model="query.isTest" placeholder="全部" clearable style="width: 100px">
          <el-option label="正式" :value="0" />
          <el-option label="测试" :value="1" />
        </el-select>
      </el-form-item>
      <el-form-item label="金额区间">
        <el-input v-model.number="query.amountMin" placeholder="最小" style="width: 100px" />
        <span class="range-sep">-</span>
        <el-input v-model.number="query.amountMax" placeholder="最大" style="width: 100px" />
      </el-form-item>
      <el-form-item label="创建时间">
        <el-date-picker
          v-model="dateRange"
          type="daterange"
          :shortcuts="dateRangeShortcuts"
          range-separator="至"
          start-placeholder="开始"
          end-placeholder="结束"
          :value-format="dateTimeValueFormat"
          style="width: 300px"
        />
      </el-form-item>
      <el-form-item label="商户">
        <el-select v-model="query.merchantId" placeholder="全部" clearable filterable style="width: 160px">
          <el-option v-for="m in merchantOptions" :key="m.id" :label="m.merchantName" :value="m.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="产品">
        <el-select v-model="query.productId" placeholder="全部" clearable filterable style="width: 140px">
          <el-option v-for="p in productOptions" :key="p.id" :label="p.productName" :value="p.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="供应商">
        <el-select v-model="query.supplierId" placeholder="全部" clearable filterable style="width: 140px">
          <el-option v-for="s in supplierOptions" :key="s.id" :label="s.supplierName" :value="s.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="通道">
        <el-select v-model="query.channelId" placeholder="全部" clearable filterable style="width: 140px">
          <el-option v-for="c in channelOptions" :key="c.id" :label="c.channelName" :value="c.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="代理">
        <el-select v-model="query.agentId" placeholder="全部" clearable filterable style="width: 140px">
          <el-option v-for="a in agentOptions" :key="a.id" :label="a.account" :value="a.id" />
        </el-select>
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
      >
        <el-table-column label="平台订单号" prop="platformOrderNo" min-width="180" show-overflow-tooltip />
        <el-table-column label="商户订单号" prop="merchantOrderNo" min-width="160" show-overflow-tooltip />
        <el-table-column label="商户" prop="merchantName" min-width="120" show-overflow-tooltip />
        <el-table-column label="产品" prop="productName" min-width="100" />
        <el-table-column label="供应商" prop="supplierName" min-width="110" show-overflow-tooltip />
        <el-table-column label="通道" prop="channelName" min-width="120" show-overflow-tooltip />
        <el-table-column label="订单金额" prop="amount" min-width="100" align="right">
          <template #default="{ row }">
            <span class="amount-text">{{ formatCnyYuan(row.amount) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="手续费" prop="fee" min-width="100" align="right">
          <template #default="{ row }">
            <span v-if="row.fee != null" class="fee-text">{{ formatCnyYuan(row.fee) }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="平台收益" prop="income" min-width="100" align="right">
          <template #default="{ row }">
            <span v-if="row.income != null" class="income-text">{{ formatCnyYuan(row.income) }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" prop="status" min-width="96" align="center" class-name="order-status-col">
          <template #default="{ row }">
            <StatusTag :status="row.status" :fail-reason="row.failReason" />
          </template>
        </el-table-column>
        <el-table-column label="通知状态" prop="notifyStatus" min-width="90" align="center">
          <template #default="{ row }">
            <el-tag
              v-if="row.notifyStatus"
              :type="row.notifyStatus === 'success' ? 'success' : row.notifyStatus === 'failed' ? 'warning' : 'info'"
              size="small"
            >{{ row.notifyStatusName || row.notifyStatus }}</el-tag>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="类型" min-width="70" align="center">
          <template #default="{ row }">
            <el-tag :type="isPayTestOrder(row.isTest) ? 'warning' : 'success'" size="small">
              {{ isPayTestOrder(row.isTest) ? '测试' : '正式' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="备注" prop="remark" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="text-muted">{{ row.remark || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="时间" min-width="170">
          <template #default="{ row }">
            <div class="time-col">
              <span class="time-item"><span class="time-label">创建</span>{{ row.createdAt }}</span>
              <span v-if="row.forwardedAt" class="time-item"><span class="time-label">处理</span>{{ row.forwardedAt }}</span>
              <span v-if="row.finishedAt" class="time-item"><span class="time-label">完成</span>{{ row.finishedAt }}</span>
              <span v-if="row.callbackAt" class="time-item"><span class="time-label">回调</span>{{ row.callbackAt }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="操作" min-width="240" fixed="right" align="center">
          <template #default="{ row }">
            <div class="table-actions">
            <el-button text type="primary" size="small" @click="viewDetail(row.platformOrderNo)">详情</el-button>

            <!-- 转发：内联 popover 选通道 -->
            <el-popover
              v-if="canForward && canShowOrderForward(row)"
              placement="bottom-end"
              :width="380"
              trigger="click"
              popper-class="forward-popover"
              @show="onForwardShow(row.platformOrderNo)"
            >
              <template #reference>
                <el-button text type="primary" size="small">转发</el-button>
              </template>
              <div class="fp-body">
                <p class="fp-tip">选择目标通道后提交</p>
                <div class="fp-select-row">
                  <el-select
                    v-model="forwardChannelId"
                    placeholder="请选择通道"
                    style="flex:1"
                    size="small"
                    popper-class="ch-dropdown"
          :loading="forwardChannelsLoading"
                    :teleported="false"
                  >
                    <el-option
                      v-for="c in forwardChannels"
                      :key="c.id"
                      :value="c.id"
                      :label="`${c.channelName}（${c.supplierName}）费率${(c.rate * 100).toFixed(2)}% 余额${c.supplierBalance != null ? formatBackendCnyYuan(c.supplierBalance) : '未知'}`"
                    >
                      <div class="ch-option">
                        <span class="ch-name">{{ c.channelName }}（{{ c.supplierName }}）</span>
                        <span class="ch-meta">费率{{ (c.rate * 100).toFixed(2) }}% · 余额<b :class="c.supplierBalance != null && c.supplierBalance < 1000 ? 'ch-low' : 'ch-ok'">{{ c.supplierBalance != null ? formatBackendCnyYuan(c.supplierBalance) : '未知' }}</b></span>
                      </div>
                    </el-option>
                  </el-select>
                  <el-button
                    v-if="forwardChannelId"
                    size="small"
                    :loading="syncingForwardBalance"
                    @click.stop="syncForwardBalance"
                    title="同步供应商余额"
                  >查余额</el-button>
                </div>
                <p v-if="!forwardChannelsLoading && forwardChannels.length === 0" class="fp-empty">暂无可用通道</p>
                <div class="fp-footer">
                  <el-button
                    type="primary"
                    size="small"
                    :disabled="!forwardChannelId || forwardChannels.length === 0"
                    :loading="forwarding && forwardPopoverOrderNo === row.platformOrderNo"
                    @click="confirmForward(row.platformOrderNo)"
                  >确认转发</el-button>
                </div>
              </div>
            </el-popover>

            <el-button
              v-if="canMatchReview && canShowPayMatchReview(row)"
              text
              type="success"
              size="small"
              :loading="reviewingId === `${row.platformOrderNo}_approve`"
              @click="handleMatchApprove(row.platformOrderNo)"
            >审核通过</el-button>
            <el-button
              v-if="canMatchReview && canShowPayMatchReview(row)"
              text
              type="danger"
              size="small"
              :loading="reviewingId === `${row.platformOrderNo}_reject`"
              @click="handleMatchReject(row.platformOrderNo)"
            >审核驳回</el-button>
            <el-button
              v-if="canReverse && canShowPayReverse(row)"
              text
              type="danger"
              size="small"
              :loading="reversingId === row.platformOrderNo"
              @click="handleReverse(row.platformOrderNo)"
            >冲正</el-button>

            <el-button
              v-if="canManage"
              text
              type="info"
              size="small"
              :loading="remarkingId === row.platformOrderNo"
              @click="openRemarkDialog(row)"
            >备注</el-button>

            <!-- 更多菜单（标记成功/失败、重推） -->
            <el-dropdown
              v-if="hasMoreActions(row)"
              trigger="click"
              @command="(cmd: string) => handleCommand(cmd, row.platformOrderNo)"
            >
              <el-button text type="primary" size="small">
                更多<el-icon style="margin-left:2px"><ArrowDown /></el-icon>
              </el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item
                    v-if="canOpLog"
                    command="opLogs"
                  >操作记录</el-dropdown-item>
                  <el-dropdown-item
                    v-if="canMarkSuccess && canShowPayMarkSuccess(row)"
                    command="markSuccess"
                    class="dropdown-item-success"
                  >成功</el-dropdown-item>
                  <el-dropdown-item
                    v-if="canMarkFailed && canShowPayMarkFailed(row)"
                    command="markFailed"
                    class="dropdown-item-danger"
                  >失败</el-dropdown-item>
                  <el-dropdown-item
                    v-if="canAdjustAmount && canShowPayAdjustAmount(row)"
                    command="adjustAmount"
                    class="dropdown-item-warning"
                  >调额入账</el-dropdown-item>
                  <el-dropdown-item
                    v-if="canNotifyRetry && canShowPayNotifyRetry(row)"
                    command="notifyRetry"
                    class="dropdown-item-warning"
                  >重推回调</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
            </div>
          </template>
        </el-table-column>
      </PageTable>
    </div>
  </div>

  <!-- 订单详情弹窗 -->
  <PayOrderDetail ref="detailDialogRef" @refreshList="loadData" />
  <OrderOpLogsDialog ref="opLogsDialogRef" :fetch-logs="payApi.getOpLogs" />

  <el-dialog
    v-model="adjustDialogVisible"
    title="调额入账"
    width="480px"
    :close-on-click-modal="false"
    append-to-body
    @closed="resetAdjustDialog"
  >
    <p v-if="adjustOrder" class="adjust-origin">原订单金额：<strong>{{ formatCnyYuan(adjustOrder.amount) }}</strong></p>
    <el-form label-width="120px">
      <el-form-item label="需要入账的金额" required>
        <el-input-number
          v-model="adjustAmountValue"
          :min="0.01"
          :max="adjustOrder?.amount ?? undefined"
          :precision="2"
          :step="1"
          style="width: 100%"
        />
      </el-form-item>
    </el-form>
    <el-alert type="error" :closable="false" show-icon title="此操作不会给商户发送回调！！！请注意通知商户" />
    <p class="adjust-hint">系统将按新金额自动计算并扣除手续费，订单将标记为成功（不可逆）。</p>
    <template #footer>
      <el-button @click="adjustDialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="adjusting" @click="confirmAdjustAmount">确认入账</el-button>
    </template>
  </el-dialog>

  <el-dialog v-model="remarkDialogVisible" title="修改订单备注" width="400px" :close-on-click-modal="false">
    <el-form label-width="60px">
      <el-form-item label="备注">
        <el-input v-model="remarkText" type="textarea" :rows="3" placeholder="留空则清空备注" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="remarkDialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="remarkSaving" @click="handleSaveRemark">保存</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, reactive, watch, onMounted, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Refresh, ArrowDown } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import ListAutoRefresh from '@/components/common/ListAutoRefresh.vue'
import { useListAutoRefresh } from '@/composables/useListAutoRefresh'
import StatusTag from './components/StatusTag.vue'
import PayOrderDetail from './PayOrderDetail.vue'
import OrderOpLogsDialog from '@/components/order/OrderOpLogsDialog.vue'
import { payApi } from '@/api/pay'
import { payMerchantApi } from '@/api/merchant'
import { payProductApi } from '@/api/product'
import { paySupplierApi } from '@/api/supplier'
import { payChannelApi } from '@/api/channel'
import { agentApi } from '@/api/system'
import { useAuthStore } from '@/stores/auth'
import type { PayOrder, PayOrderQuery, MerchantOption, ProductOption, SupplierOption, ChannelOption, AgentOption, AvailableChannel } from '@/types'
import { dateTimeValueFormat, normalizeRangeStart, normalizeRangeEnd, dateRangeShortcuts } from '@/utils/date'
import { canShowOrderForward, canShowPayNotifyRetry, canShowPayMarkSuccess, canShowPayMarkFailed, canShowPayAdjustAmount, canShowPayReverse, canShowPayMatchReview, isPayTestOrder, isOrderConcurrentConflict } from '@/utils/order'
import { formatBackendCnyYuan, formatCnyYuan } from '@/utils/amountFormat'

const authStore = useAuthStore()
const canNotifyRetry = computed(() => authStore.hasPermission('pay.order.notify_retry'))
const canForward = computed(() => authStore.hasPermission('pay.order.forward'))
const canMarkSuccess = computed(() => authStore.hasPermission('pay.order.mark_success'))
const canMarkFailed = computed(() => authStore.hasPermission('pay.order.mark_failed'))
const canAdjustAmount = computed(() => authStore.hasPermission('pay.order.adjust_amount'))
const canReverse = computed(() => authStore.hasPermission('pay.order.reverse'))
const canOpLog = computed(() => authStore.hasPermission('pay.order.op_log'))
const canExport = computed(() => authStore.hasPermission('pay.order.export'))
const canManage = computed(() => authStore.hasPermission('pay.order.manage'))
const canMatchReview = computed(() => authStore.hasPermission('pay.order.match_review'))

const detailDialogRef = ref<InstanceType<typeof PayOrderDetail> | null>(null)
const exporting = ref(false)
const opLogsDialogRef = ref<InstanceType<typeof OrderOpLogsDialog> | null>(null)
const retryingId = ref<string | null>(null)
const markingId = ref<string | null>(null)
const reversingId = ref<string | null>(null)
const reviewingId = ref<string | null>(null)

const adjustDialogVisible = ref(false)
const adjustOrder = ref<PayOrder | null>(null)
const adjustAmountValue = ref<number>(0)
const adjusting = ref(false)

const remarkingId = ref<string | null>(null)
const remarkDialogVisible = ref(false)
const remarkOrderNo = ref('')
const remarkText = ref('')
const remarkSaving = ref(false)

const forwardPopoverOrderNo = ref('')
const forwardChannelId = ref<number | undefined>(undefined)
const forwardChannels = ref<AvailableChannel[]>([])
const forwardChannelsLoading = ref(false)
const forwarding = ref(false)
const syncingForwardBalance = ref(false)

const selectedForwardChannel = computed(() =>
  forwardChannels.value.find(c => c.id === forwardChannelId.value),
)

async function syncForwardBalance() {
  const ch = selectedForwardChannel.value
  if (!ch) return
  syncingForwardBalance.value = true
  try {
    const balance = await paySupplierApi.syncBalance(ch.supplierId)
    forwardChannels.value = forwardChannels.value.map(c =>
      c.supplierId === ch.supplierId ? { ...c, supplierBalance: balance } : c,
    )
    ElMessage.success(`余额已同步：${formatBackendCnyYuan(Number(balance))}`)
  } catch {
    ElMessage.error('余额同步失败')
  } finally {
    syncingForwardBalance.value = false
  }
}

const list = ref<PayOrder[]>([])
const total = ref(0)
const loading = ref(false)
const dateRange = ref<[string, string] | null>(null)
const merchantOptions = ref<MerchantOption[]>([])
const productOptions = ref<ProductOption[]>([])
const supplierOptions = ref<SupplierOption[]>([])
const channelOptions = ref<ChannelOption[]>([])
const agentOptions = ref<AgentOption[]>([])

const query = reactive<PayOrderQuery>({
  pageNumber: 1,
  pageSize: 20,
  platformOrderNo: '',
  merchantOrderNo: '',
  status: '',
  isTest: undefined,
  amountMin: undefined,
  amountMax: undefined,
})

watch(dateRange, (v) => {
  query.startAt = normalizeRangeStart(v?.[0])
  query.endAt = normalizeRangeEnd(v?.[1])
})

async function loadData(opts?: { silent?: boolean }) {
  const silent = !!opts?.silent
  if (!silent) loading.value = true
  try {
    const res = await payApi.getOrders(query, silent)
    list.value = res.records
    total.value = res.totalRow
  } finally {
    if (!silent) loading.value = false
  }
}

const { enabled: autoRefreshEnabled, intervalSeconds } = useListAutoRefresh('pay-order-list-auto-refresh', () => loadData({ silent: true }))

async function onExport() {
  exporting.value = true
  try {
    await payApi.exportOrders(query)
  } finally {
    exporting.value = false
  }
}

function onSearch() {
  query.pageNumber = 1
  loadData()
}

function onReset() {
  Object.assign(query, {
    pageNumber: 1,
    pageSize: 20,
    platformOrderNo: '',
    merchantOrderNo: '',
    status: '',
    isTest: undefined,
    amountMin: undefined,
    amountMax: undefined,
    merchantId: undefined,
    productId: undefined,
    supplierId: undefined,
    channelId: undefined,
    agentId: undefined,
    startAt: undefined,
    endAt: undefined,
  })
  dateRange.value = null
  loadData()
}

function onPageChange(page: number, size: number) {
  query.pageNumber = page
  query.pageSize = size
  loadData()
}

function viewDetail(platformOrderNo: string) {
  detailDialogRef.value?.open(platformOrderNo)
}

function openOpLogs(platformOrderNo: string) {
  opLogsDialogRef.value?.open(platformOrderNo)
}

function hasMoreActions(row: PayOrder): boolean {
  return (
    canOpLog.value ||
    (canMarkSuccess.value && canShowPayMarkSuccess(row)) ||
    (canMarkFailed.value && canShowPayMarkFailed(row)) ||
    (canAdjustAmount.value && canShowPayAdjustAmount(row)) ||
    (canNotifyRetry.value && canShowPayNotifyRetry(row))
  )
}

function handleCommand(command: string, platformOrderNo: string) {
  if (command === 'opLogs') openOpLogs(platformOrderNo)
  else if (command === 'markSuccess') handleMarkSuccess(platformOrderNo)
  else if (command === 'markFailed') handleMarkFailed(platformOrderNo)
  else if (command === 'adjustAmount') openAdjustDialog(platformOrderNo)
  else if (command === 'notifyRetry') handleNotifyRetry(platformOrderNo)
}

function openRemarkDialog(row: PayOrder) {
  remarkOrderNo.value = row.platformOrderNo
  remarkText.value = row.remark ?? ''
  remarkDialogVisible.value = true
}

async function handleSaveRemark() {
  remarkSaving.value = true
  remarkingId.value = remarkOrderNo.value
  try {
    await payApi.updateRemark(remarkOrderNo.value, remarkText.value.trim() || '')
    ElMessage.success('备注已更新')
    remarkDialogVisible.value = false
    loadData()
  } finally {
    remarkSaving.value = false
    remarkingId.value = null
  }
}

function expectedStatusOf(platformOrderNo: string) {
  return list.value.find(o => o.platformOrderNo === platformOrderNo)?.status
}

function openAdjustDialog(platformOrderNo: string) {
  const row = list.value.find(o => o.platformOrderNo === platformOrderNo)
  if (!row) return
  adjustOrder.value = row
  adjustAmountValue.value = row.amount
  adjustDialogVisible.value = true
}

function resetAdjustDialog() {
  adjustOrder.value = null
  adjustAmountValue.value = 0
}

async function confirmAdjustAmount() {
  if (!adjustOrder.value) return
  const amount = adjustAmountValue.value
  if (!amount || amount <= 0) {
    ElMessage.warning('调额金额必须大于 0')
    return
  }
  if (amount > adjustOrder.value.amount) {
    ElMessage.warning(`调额金额不能超过原订单金额（${formatCnyYuan(adjustOrder.value.amount)}）`)
    return
  }
  adjusting.value = true
  try {
    await payApi.adjustAmount(adjustOrder.value.platformOrderNo, amount, adjustOrder.value.status)
    ElMessage.success('调额入账成功')
    adjustDialogVisible.value = false
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
  } finally {
    adjusting.value = false
  }
}

async function handleNotifyRetry(platformOrderNo: string) {
  retryingId.value = platformOrderNo
  try {
    await payApi.notifyRetry(platformOrderNo)
    ElMessage.success('回调重推已触发，请稍后查看结果')
  } catch {
    ElMessage.error('重推失败，请稍后重试')
  } finally {
    retryingId.value = null
  }
}

async function handleReverse(platformOrderNo: string) {
  const row = list.value.find(o => o.platformOrderNo === platformOrderNo)
  if (row && isPayTestOrder(row.isTest)) {
    ElMessage.warning('测试订单无需冲正')
    return
  }
  try {
    await ElMessageBox.confirm(
      '确认对此订单执行冲正？\n操作不可逆：订单将进入终态「已冲正」，将扣回商户入账金额（amount - fee）及代理佣金。',
      '代收冲正',
      { type: 'error', confirmButtonText: '确认冲正', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  reversingId.value = platformOrderNo
  try {
    await payApi.reverse(platformOrderNo, expectedStatusOf(platformOrderNo))
    ElMessage.success('冲正成功')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
    else ElMessage.error('冲正失败，请稍后重试')
  } finally {
    reversingId.value = null
  }
}

async function onForwardShow(platformOrderNo: string) {
  forwardPopoverOrderNo.value = platformOrderNo
  forwardChannelId.value = undefined
  forwardChannels.value = []
  forwardChannelsLoading.value = true
  try {
    forwardChannels.value = await payApi.getAvailableChannels(platformOrderNo)
  } catch {
    ElMessage.error('获取可用通道失败')
  } finally {
    forwardChannelsLoading.value = false
  }
}

async function confirmForward(platformOrderNo: string) {
  if (!forwardChannelId.value) return
  forwarding.value = true
  try {
    await payApi.forward(platformOrderNo, forwardChannelId.value, expectedStatusOf(platformOrderNo))
    ElMessage.success('转发成功，订单已重新提交至三方')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
    else ElMessage.error('转发失败，请稍后重试')
  } finally {
    forwarding.value = false
  }
}

async function handleMatchApprove(platformOrderNo: string) {
  try {
    await ElMessageBox.confirm('确认审核通过？代收与对应代付订单将同时标记成功。', '审核通过', {
      type: 'warning',
      confirmButtonText: '确认通过',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  reviewingId.value = `${platformOrderNo}_approve`
  try {
    await payApi.matchApprove(platformOrderNo, expectedStatusOf(platformOrderNo))
    ElMessage.success('审核已通过')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
  } finally {
    reviewingId.value = null
  }
}

async function handleMatchReject(platformOrderNo: string) {
  let reason = ''
  try {
    const { value } = await ElMessageBox.prompt(
      '请输入驳回原因。代收单将失败，对应代付单会恢复为可撮合。',
      '审核驳回',
      {
        inputPlaceholder: '请输入驳回原因',
        confirmButtonText: '确认驳回',
        cancelButtonText: '取消',
        type: 'warning',
        inputValidator: (v) => (v?.trim() ? true : '驳回原因不能为空'),
      },
    )
    reason = value?.trim() ?? ''
  } catch {
    return
  }
  reviewingId.value = `${platformOrderNo}_reject`
  try {
    await payApi.matchReject(platformOrderNo, reason, expectedStatusOf(platformOrderNo))
    ElMessage.success('已驳回')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
  } finally {
    reviewingId.value = null
  }
}

async function handleMarkSuccess(platformOrderNo: string) {
  try {
    await ElMessageBox.confirm('确认将此订单标记为成功？此操作不可逆，商户将收到支付成功回调。', '标记成功', {
      type: 'warning',
      confirmButtonText: '确认标记',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  markingId.value = platformOrderNo + '_success'
  try {
    await payApi.markSuccess(platformOrderNo, expectedStatusOf(platformOrderNo))
    ElMessage.success('已标记为成功')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
    else ElMessage.error('操作失败，请稍后重试')
  } finally {
    markingId.value = null
  }
}

async function handleMarkFailed(platformOrderNo: string) {
  let reason = ''
  try {
    const { value } = await ElMessageBox.prompt(
      '请输入失败原因（将通知商户，操作不可逆）。刚转发至三方的订单，5 分钟内不可强制标记失败。',
      '标记失败',
      {
        inputPlaceholder: '请输入失败原因',
        confirmButtonText: '确认标记',
        cancelButtonText: '取消',
        type: 'warning',
        inputValidator: (v) => (v?.trim() ? true : '失败原因不能为空'),
      },
    )
    reason = value?.trim() ?? ''
  } catch {
    return
  }
  markingId.value = platformOrderNo + '_failed'
  try {
    await payApi.markFailed(platformOrderNo, reason, expectedStatusOf(platformOrderNo))
    ElMessage.success('已标记为失败')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
  } finally {
    markingId.value = null
  }
}

async function loadOptions() {
  const opts = { includeDisabled: true }
  const results = await Promise.allSettled([
    payMerchantApi.getOptions(opts),
    payProductApi.getOptions(opts),
    paySupplierApi.getOptions(opts),
    payChannelApi.getOptions(opts),
    agentApi.getOptions(opts),
  ])
  if (results[0].status === 'fulfilled') merchantOptions.value = results[0].value || []
  if (results[1].status === 'fulfilled') productOptions.value = results[1].value || []
  if (results[2].status === 'fulfilled') supplierOptions.value = results[2].value || []
  if (results[3].status === 'fulfilled') channelOptions.value = results[3].value || []
  if (results[4].status === 'fulfilled') agentOptions.value = results[4].value || []
}

onMounted(() => { loadData(); loadOptions() })
</script>

<style scoped>
.range-sep {
  padding: 0 6px;
  color: #6b7280;
}

.amount-text {
  color: #60a5fa;
  font-weight: 600;
}

.fee-text {
  color: #f59e0b;
  font-weight: 600;
}

.income-text {
  color: #10b981;
  font-weight: 600;
}

.text-muted {
  color: #6b7280;
}

.dialog-tip {
  color: #6b7280;
  font-size: 13px;
  margin-bottom: 12px;
}

.dialog-empty {
  color: #f59e0b;
  font-size: 13px;
  margin-top: 8px;
}

.adjust-origin {
  margin: 0 0 16px;
  font-size: 14px;
  color: #475569;
}

.adjust-hint {
  margin: 12px 0 0;
  font-size: 13px;
  color: #64748b;
  line-height: 1.5;
}
</style>

<style>
.dropdown-item-success { color: #10b981 !important; }
.dropdown-item-danger  { color: #f87171 !important; }
.dropdown-item-warning { color: #f59e0b !important; }

.forward-popover { overflow: visible !important; }
.forward-popover .fp-body { overflow: visible; }
.forward-popover .fp-tip { font-size: 12px; color: #6b7280; margin: 0 0 8px; }
.forward-popover .fp-empty { font-size: 12px; color: #f59e0b; margin: 6px 0 0; }
.forward-popover .fp-footer { display: flex; justify-content: flex-end; margin-top: 10px; }
.forward-popover .fp-select-row { display: flex; gap: 6px; align-items: center; }
.ch-option { display: flex; flex-direction: column; gap: 1px; padding: 2px 0; }
.ch-name { font-size: 13px; color: #1e293b; }
.ch-meta { font-size: 11px; color: #94a3b8; }
.ch-ok { color: #16a34a; font-weight: 600; }
.ch-low { color: #dc2626; font-weight: 600; }
</style>
