<template>
  <div class="page-container">
    <div class="page-title-bar">
      <div class="title-with-back">
        <el-button text :icon="ArrowLeft" @click="$router.back()">返回</el-button>
        <h2>代付订单详情</h2>
      </div>
      <div class="header-actions">
        <el-button
          v-if="canForward && order && (order.status === 'waiting_callback' || order.status === 'forward_failed')"
          type="primary"
          size="small"
          @click="openForwardDialog"
        >转发</el-button>
        <el-button
          v-if="canMarkSuccess && order?.status === 'forward_failed'"
          type="success"
          size="small"
          :loading="marking === 'success'"
          @click="handleMarkSuccess"
        >标记成功</el-button>
        <el-button
          v-if="canMarkFailed && order?.status === 'forward_failed'"
          type="danger"
          size="small"
          :loading="marking === 'failed'"
          @click="handleMarkFailed"
        >标记失败</el-button>
        <el-button
          v-if="canNotifyRetry && order?.notifyStatus !== 'success'"
          type="warning"
          size="small"
          :loading="retrying"
          @click="handleNotifyRetry"
        >重推回调</el-button>
      </div>
    </div>

    <div v-loading="loading" class="detail-content">
      <div v-if="order" class="detail-grid">
        <div class="detail-card">
          <div class="detail-card-title">订单信息</div>
          <div class="detail-rows">
            <div class="detail-row">
              <span class="label">平台订单号</span>
              <span class="value mono">{{ order.platformOrderNo }}</span>
            </div>
            <div class="detail-row">
              <span class="label">商户订单号</span>
              <span class="value mono">{{ order.merchantOrderNo }}</span>
            </div>
            <div class="detail-row">
              <span class="label">供应商单号</span>
              <span class="value mono">{{ order.supplierOrderNo || '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">订单状态</span>
              <span class="value"><StatusTag :status="order.status" /></span>
            </div>
            <div class="detail-row">
              <span class="label">通知状态</span>
              <el-tag
                v-if="order.notifyStatus"
                :type="order.notifyStatus === 'success' ? 'success' : order.notifyStatus === 'failed' ? 'danger' : 'info'"
                size="small"
              >{{ order.notifyStatusName || order.notifyStatus }}</el-tag>
              <span v-else class="text-muted">-</span>
            </div>
            <div v-if="order.failReason" class="detail-row">
              <span class="label">失败原因</span>
              <span class="value" style="color:#f87171">{{ order.failReason }}</span>
            </div>
            <div class="detail-row">
              <span class="label">订单类型</span>
              <el-tag :type="order.isTest ? 'warning' : 'success'" size="small">
                {{ order.isTest ? '测试单' : '正式单' }}
              </el-tag>
            </div>
            <div class="detail-row">
              <span class="label">代付金额</span>
              <span class="value amount">¥{{ order.amount?.toFixed(2) }}</span>
            </div>
            <div class="detail-row">
              <span class="label">创建时间</span>
              <span class="value">{{ order.createdAt }}</span>
            </div>
            <div class="detail-row">
              <span class="label">回调时间</span>
              <span class="value">{{ order.callbackAt || '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">更新时间</span>
              <span class="value">{{ order.updatedAt || '-' }}</span>
            </div>
          </div>
        </div>

        <div class="detail-card">
          <div class="detail-card-title">收款信息</div>
          <div class="detail-rows">
            <div class="detail-row">
              <span class="label">收款人</span>
              <span class="value">{{ order.accountName || '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">银行</span>
              <span class="value">{{ order.bankName || '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">账号</span>
              <span class="value mono">{{ order.accountNo || '-' }}</span>
            </div>
          </div>
        </div>

        <div class="detail-card">
          <div class="detail-card-title">关联信息</div>
          <div class="detail-rows">
            <div class="detail-row">
              <span class="label">商户</span>
              <span class="value">{{ order.merchantName || order.merchantId }}</span>
            </div>
            <div class="detail-row">
              <span class="label">产品</span>
              <span class="value">{{ order.productName || order.productId }}</span>
            </div>
            <div class="detail-row">
              <span class="label">供应商</span>
              <span class="value">{{ order.supplierName || order.supplierId }}</span>
            </div>
            <div class="detail-row">
              <span class="label">通道</span>
              <span class="value">{{ order.channelName || order.channelId }}</span>
            </div>
            <div class="detail-row">
              <span class="label">代理</span>
              <span class="value">{{ order.agentName || order.agentId || '-' }}</span>
            </div>
          </div>
        </div>

        <div class="detail-card">
          <div class="detail-card-title">费用信息</div>
          <div class="detail-rows">
            <div class="detail-row">
              <span class="label">商户费率</span>
              <span class="value">{{ order.merchantRate != null ? (order.merchantRate * 100).toFixed(3) + '%' : '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">手续费</span>
              <span class="value fee">{{ order.fee != null ? '¥' + order.fee.toFixed(2) : '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">通道成本</span>
              <span class="value cost">{{ order.cost != null ? '¥' + order.cost.toFixed(2) : '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">代理费率</span>
              <span class="value">{{ order.agentRate != null ? (order.agentRate * 100).toFixed(3) + '%' : '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">代理佣金</span>
              <span class="value cost">{{ order.agentCommission != null ? '¥' + order.agentCommission.toFixed(2) : '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">平台净收益</span>
              <span class="value income">{{ order.income != null ? '¥' + order.income.toFixed(2) : '-' }}</span>
            </div>
          </div>
        </div>

        <div v-if="order.requestPayload || order.callbackPayload" class="detail-card full-width">
          <div class="detail-card-title">原始报文</div>
          <div class="detail-rows">
            <div v-if="order.requestPayload" class="detail-row col">
              <span class="label">下单请求</span>
              <pre class="payload-pre">{{ formatJson(order.requestPayload) }}</pre>
            </div>
            <div v-if="order.callbackPayload" class="detail-row col">
              <span class="label">三方回调</span>
              <pre class="payload-pre">{{ formatJson(order.callbackPayload) }}</pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- 转发通道选择弹窗 -->
  <el-dialog v-model="forwardDialogVisible" title="手动转发订单" width="420px" :close-on-click-modal="false">
    <p class="dialog-tip">选择目标通道后提交，订单将重新提交至所选三方供应商。</p>
    <el-select
      v-model="forwardChannelId"
      placeholder="请选择目标通道"
      style="width: 100%"
      :loading="forwardChannelsLoading"
    >
      <el-option
        v-for="c in forwardChannels"
        :key="c.channelId"
        :label="`${c.channelName}（${c.supplierName}）`"
        :value="c.channelId"
      />
    </el-select>
    <p v-if="!forwardChannelsLoading && forwardChannels.length === 0" class="dialog-empty">暂无可用通道</p>
    <template #footer>
      <el-button @click="forwardDialogVisible = false">取消</el-button>
      <el-button
        type="primary"
        :disabled="!forwardChannelId || forwardChannels.length === 0"
        :loading="forwarding"
        @click="confirmForward"
      >确认转发</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { ArrowLeft } from '@element-plus/icons-vue'
import StatusTag from '@/views/pay/components/StatusTag.vue'
import { withdrawApi } from '@/api/withdraw'
import { useAuthStore } from '@/stores/auth'
import type { WithdrawOrder, AvailableChannel } from '@/types'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const loading = ref(false)
const order = ref<WithdrawOrder | null>(null)
const retrying = ref(false)
const marking = ref<'success' | 'failed' | null>(null)

const canNotifyRetry = computed(() => authStore.hasPermission('withdraw.order.notify_retry'))
const canForward = computed(() => authStore.hasPermission('withdraw.order.forward'))
const canMarkSuccess = computed(() => authStore.hasPermission('withdraw.order.mark_success'))
const canMarkFailed = computed(() => authStore.hasPermission('withdraw.order.mark_failed'))

const forwardDialogVisible = ref(false)
const forwardChannelId = ref<number | undefined>(undefined)
const forwardChannels = ref<AvailableChannel[]>([])
const forwardChannelsLoading = ref(false)
const forwarding = ref(false)

const platformOrderNo = route.params.platformOrderNo as string

async function loadData() {
  loading.value = true
  try {
    order.value = await withdrawApi.getOrderDetail(platformOrderNo)
  } catch {
    ElMessage.error('加载订单详情失败')
  } finally {
    loading.value = false
  }
}

async function handleNotifyRetry() {
  retrying.value = true
  try {
    await withdrawApi.notifyRetry(platformOrderNo)
    ElMessage.success('回调重推已触发，请稍后查看结果')
  } catch {
    ElMessage.error('重推失败，请稍后重试')
  } finally {
    retrying.value = false
  }
}

async function openForwardDialog() {
  forwardChannelId.value = undefined
  forwardChannels.value = []
  forwardDialogVisible.value = true
  forwardChannelsLoading.value = true
  try {
    forwardChannels.value = await withdrawApi.getAvailableChannels(platformOrderNo)
  } catch {
    ElMessage.error('获取可用通道失败')
  } finally {
    forwardChannelsLoading.value = false
  }
}

async function confirmForward() {
  if (!forwardChannelId.value) return
  forwarding.value = true
  try {
    await withdrawApi.forward(platformOrderNo, forwardChannelId.value)
    ElMessage.success('转发成功，订单已重新提交至三方')
    forwardDialogVisible.value = false
    loadData()
  } catch {
    ElMessage.error('转发失败，请稍后重试')
  } finally {
    forwarding.value = false
  }
}

async function handleMarkSuccess() {
  try {
    await ElMessageBox.confirm('确认将此订单标记为成功？此操作不可逆，商户将收到代付成功回调。', '标记成功', {
      type: 'warning',
      confirmButtonText: '确认标记',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  marking.value = 'success'
  try {
    await withdrawApi.markSuccess(platformOrderNo)
    ElMessage.success('已标记为成功')
    loadData()
  } catch {
    ElMessage.error('操作失败，请稍后重试')
  } finally {
    marking.value = null
  }
}

async function handleMarkFailed() {
  try {
    await ElMessageBox.confirm('确认将此订单标记为失败？此操作不可逆，商户余额将退还。', '标记失败', {
      type: 'error',
      confirmButtonText: '确认标记',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  marking.value = 'failed'
  try {
    await withdrawApi.markFailed(platformOrderNo)
    ElMessage.success('已标记为失败')
    loadData()
  } catch {
    ElMessage.error('操作失败，请稍后重试')
  } finally {
    marking.value = null
  }
}

function formatJson(raw: string | null | undefined): string {
  if (!raw) return ''
  try { return JSON.stringify(JSON.parse(raw), null, 2) } catch { return raw }
}

onMounted(loadData)
</script>

<style scoped>
.header-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.detail-content {
  min-height: 200px;
}

.detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.detail-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 24px;
}

.detail-card.full-width {
  grid-column: span 2;
}

.detail-card-title {
  font-size: 14px;
  font-weight: 600;
  color: #64748b;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid #f1f5f9;
}

.detail-rows {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.detail-row {
  display: flex;
  align-items: center;
  gap: 16px;
}

.label {
  font-size: 13px;
  color: #64748b;
  width: 90px;
  flex-shrink: 0;
}

.value {
  font-size: 13px;
  color: #1e293b;
}

.value.mono {
  font-family: 'Courier New', monospace;
  font-size: 12px;
  color: #64748b;
}

.value.amount {
  font-size: 20px;
  font-weight: 700;
  color: #2563eb;
}

.value.fee { color: #f59e0b; }
.value.cost { color: #f87171; }
.value.income { color: #10b981; font-weight: 600; }
.detail-row.col { flex-direction: column; align-items: flex-start; gap: 8px; }

.payload-pre {
  font-family: 'Courier New', monospace;
  font-size: 11px;
  color: #64748b;
  background: rgba(0,0,0,0.3);
  border-radius: 6px;
  padding: 12px;
  width: 100%;
  overflow-x: auto;
  white-space: pre-wrap;
  word-break: break-all;
  margin: 0;
}

.dialog-tip { color: #6b7280; font-size: 13px; margin-bottom: 12px; }
.dialog-empty { color: #f59e0b; font-size: 13px; margin-top: 8px; }
</style>
