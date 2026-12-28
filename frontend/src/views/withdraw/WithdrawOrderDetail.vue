<template>
  <el-dialog
    v-model="visible"
    title="代付订单详情"
    width="900px"
    :close-on-click-modal="false"
    destroy-on-close
    class="order-detail-dialog"
    @closed="revokeProof"
  >
    <div v-loading="loading" class="detail-body">
      <div v-if="order" class="detail-grid">
        <!-- 订单信息 -->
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
              <span class="label">订单状态</span>
              <div class="status-with-pause">
                <StatusTag :status="order.status" :status-name="order.statusName" :fail-reason="order.failReason" :split-summary="order.splitSummary" />
                <span v-if="order.matchPaused" class="match-paused">撮合与转发已暂停</span>
                <el-tooltip v-if="isUpstreamResultUnknown(order.failReason)" :content="upstreamResultUnknownText(order.failReason)" placement="top">
                  <span class="result-unknown">结果未知</span>
                </el-tooltip>
              </div>
            </div>
            <div class="detail-row">
              <span class="label">通知状态</span>
              <el-tag
                v-if="order.notifyStatus"
                :type="order.notifyStatus === 'success' ? 'success' : order.notifyStatus === 'failed' ? 'warning' : 'info'"
                size="small"
              >{{ order.notifyStatusName || order.notifyStatus }}</el-tag>
              <span v-else class="text-muted">-</span>
            </div>
            <div class="detail-row">
              <span class="label">订单类型</span>
              <el-tag :type="order.isTest ? 'warning' : 'success'" size="small">
                {{ order.isTest ? '测试单' : '正式单' }}
              </el-tag>
            </div>
            <div class="detail-row">
              <span class="label">代付金额</span>
              <span class="value amount">{{ formatCnyYuan(order.amount) }}</span>
            </div>
            <div class="detail-row">
              <span class="label">创建时间</span>
              <span class="value">{{ order.createdAt }}</span>
            </div>
            <div class="detail-row">
              <span class="label">转发时间</span>
              <span class="value">{{ order.forwardedAt || '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">完成时间</span>
              <span class="value">{{ order.finishedAt || '-' }}</span>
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

        <!-- 三方信息 -->
        <div class="detail-card">
          <div class="detail-card-title">三方信息</div>
          <div class="detail-rows">
            <div class="detail-row">
              <span class="label">供应商</span>
              <span class="value">{{ order.supplierName || order.supplierId || '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">通道</span>
              <span class="value">{{ order.channelName || order.channelId || '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">三方流水号</span>
              <span class="value mono">{{ order.supplierOrderNo || '-' }}</span>
            </div>
            <div v-if="order.parentOrderNo" class="detail-row">
              <span class="label">父单号</span>
              <span class="value mono">{{ order.parentOrderNo }}</span>
            </div>
            <div v-if="order.failReason && order.status !== 'forward_failed' && !isUpstreamResultUnknown(order.failReason)" class="detail-row">
              <span class="label">失败原因</span>
              <span class="value" style="color:#f87171">{{ order.failReason }}</span>
            </div>
            <div v-if="order.cancelReason" class="detail-row">
              <span class="label">取消原因</span>
              <span class="value">{{ order.cancelReason }}</span>
            </div>
            <div v-if="order.remark" class="detail-row">
              <span class="label">备注</span>
              <span class="value">{{ order.remark }}</span>
            </div>
          </div>
        </div>

        <!-- 收款信息 -->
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
            <div v-if="payeeExt?.bankCode" class="detail-row">
              <span class="label">银行代码</span>
              <span class="value mono">{{ payeeExt.bankCode }}</span>
            </div>
            <div v-if="payeeExt?.accountType" class="detail-row">
              <span class="label">账户类型</span>
              <span class="value">{{ payeeExt.accountType }}</span>
            </div>
            <div v-if="payeeExt?.idType" class="detail-row">
              <span class="label">证件类型</span>
              <span class="value">{{ payeeExt.idType }}</span>
            </div>
            <div v-if="payeeExt?.idNo" class="detail-row">
              <span class="label">证件号</span>
              <span class="value mono">{{ payeeExt.idNo }}</span>
            </div>
            <div v-if="payeeExt?.phone" class="detail-row">
              <span class="label">手机</span>
              <span class="value mono">{{ payeeExt.phone }}</span>
            </div>
            <div v-if="payeeExt?.email" class="detail-row">
              <span class="label">邮箱</span>
              <span class="value">{{ payeeExt.email }}</span>
            </div>
            <div v-if="(order.cashierCancelCount ?? 0) > 0" class="detail-row">
              <span class="label">取消撮合</span>
              <span class="value cancel-count">{{ order.cashierCancelCount }} 次</span>
            </div>
          </div>
        </div>

        <div v-if="order.matchProofPath" class="detail-card full-width">
          <div class="detail-card-title">支付凭证</div>
          <div class="detail-rows">
            <div v-if="order.matchPayOrderNo" class="detail-row">
              <span class="label">收银台单号</span>
              <span class="value mono">{{ order.matchPayOrderNo }}</span>
            </div>
            <div v-if="order.matchProofAt" class="detail-row">
              <span class="label">上传时间</span>
              <span class="value">{{ order.matchProofAt.replace('T', ' ').slice(0, 19) }}</span>
            </div>
            <div class="detail-row col">
              <span class="label">转账凭证</span>
              <div v-if="proofUrls.length" class="proof-grid">
                <img
                  v-for="(url, index) in proofUrls"
                  :key="`${url}-${index}`"
                  :src="url"
                  alt="转账凭证"
                  class="proof-img"
                  referrerpolicy="no-referrer"
                  decoding="async"
                  @error="onProofImageError(index)"
                  @click="proofViewerRef?.open(proofUrls, url)"
                >
              </div>
              <p v-else-if="proofLoading" class="proof-empty">凭证加载中</p>
              <p v-else class="proof-empty">凭证加载失败</p>
            </div>
          </div>
        </div>

        <!-- 关联信息 -->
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
              <span class="label">代理</span>
              <span class="value">{{ order.agentName || order.agentId || '-' }}</span>
            </div>
          </div>
        </div>

        <!-- 费用信息 -->
        <div class="detail-card">
          <div class="detail-card-title">费用信息</div>
          <div class="detail-rows">
            <div class="detail-row">
              <span class="label">商户费率</span>
              <span class="value">{{ order.merchantRate != null ? (order.merchantRate * 100).toFixed(3) + '%' : '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">单笔固定费</span>
              <span class="value">{{ order.singleFee != null && order.singleFee > 0 ? formatCnyYuan(order.singleFee) : '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">总手续费</span>
              <span class="value fee">{{ formatCnyYuan(order.fee) }}</span>
            </div>
            <div class="detail-row">
              <span class="label">通道单笔费</span>
              <span class="value">{{ order.channelSingleFee != null && order.channelSingleFee > 0 ? formatCnyYuan(order.channelSingleFee) : '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">通道成本</span>
              <span class="value cost">{{ formatCnyYuan(order.cost) }}</span>
            </div>
            <div class="detail-row">
              <span class="label">{{ order.agentCommissionMode === 'percent' ? '代理比例' : '代理费率' }}</span>
              <span class="value">{{ order.agentRate != null ? (order.agentRate * 100).toFixed(3) + '%' : '-' }}</span>
            </div>
            <div v-if="order.agentCommissionMode === 'percent'" class="detail-row">
              <span class="label">代理单笔费</span>
              <span class="value">{{ formatCnyYuan(order.agentSingleFee) }}</span>
            </div>
            <div class="detail-row">
              <span class="label">代理佣金</span>
              <span class="value cost">{{ formatCnyYuan(order.agentCommission) }}</span>
            </div>
            <div class="detail-row">
              <span class="label">平台净收益</span>
              <span class="value income">{{ formatCnyYuan(order.income) }}</span>
            </div>
          </div>
        </div>

        <!-- 原始报文 -->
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

    <template #footer>
      <div class="dialog-footer">
        <div class="action-btns">
          <el-button
            v-if="canMatchControl && order && withdrawMatchControlAction(order) === 'pause'"
            type="warning"
            plain
            :loading="matchControlling"
            @click="handleMatchControl('pause')"
          >暂停撮合</el-button>
          <el-button
            v-if="canMatchControl && order && withdrawMatchControlAction(order) === 'resume'"
            type="primary"
            plain
            :loading="matchControlling"
            @click="handleMatchControl('resume')"
          >恢复撮合</el-button>
          <el-button
            v-if="canForward && order && canShowOrderForward(order)"
            type="primary"
            popper-class="ch-dropdown"
          :loading="forwardChannelsLoading"
            @click="openForwardSubDialog"
          >转发</el-button>
          <!-- 成功：created / waiting_callback / forward_failed / matched；失败不含 matched -->
          <el-button
            v-if="canMarkSuccess && order && canShowWithdrawMarkSuccess(order)"
            type="success"
            :loading="marking === 'success'"
            @click="handleMarkSuccess"
          >成功</el-button>
          <el-button
            v-if="canMarkFailed && order && canShowWithdrawMarkFailed(order)"
            type="danger"
            :loading="marking === 'failed'"
            @click="handleMarkFailed"
          >失败</el-button>
          <!-- 父单拆单标记（status=split，notifyStatus=pending 时才显示，触发一次后隐藏） -->
          <el-button
            v-if="canSplitMarkSuccess && order?.status === 'split' && order?.parentOrderNo == null && order?.notifyStatus === 'pending'"
            type="success"
            :loading="marking === 'split_success'"
            @click="handleSplitMarkSuccess"
          >标记成功</el-button>
          <el-button
            v-if="canSplitMarkFailed && order?.status === 'split' && order?.parentOrderNo == null && order?.notifyStatus === 'pending'"
            type="danger"
            :loading="marking === 'split_failed'"
            @click="handleSplitMarkFailed"
          >标记失败</el-button>
          <el-button
            v-if="canSplit && order && canShowWithdrawSplit(order)"
            type="primary"
            plain
            @click="openSplitSubDialog"
          >拆单</el-button>
          <el-button
            v-if="canReverse && order?.status === 'success'"
            type="danger"
            :loading="reversing"
            @click="handleReverse"
          >冲正</el-button>
          <el-button
            v-if="canCompensateRefund && order && canShowWithdrawCompensateRefund(order)"
            type="danger"
            plain
            :loading="compensating"
            @click="handleCompensateRefund"
          >补偿退款</el-button>
          <!-- 重推回调：终态/父单已标记且 notifyStatus != success（见 docs 3.18） -->
          <el-button
            v-if="canNotifyRetry && order && canShowWithdrawNotifyRetry(order)"
            type="warning"
            :loading="retrying"
            @click="handleNotifyRetry"
          >重推回调</el-button>
          <el-button
            v-if="canUrgeReject && order && canShowWithdrawUrgeReject(order)"
            type="warning"
            plain
            :loading="urgingReject"
            @click="handleUrgeReject"
          >催驳回</el-button>
          <el-button
            v-if="canUrgeUrgent && order && canShowWithdrawUrgeUrgent(order)"
            type="warning"
            plain
            :loading="urgingUrgent"
            @click="handleUrgeUrgent"
          >催加急</el-button>
          <el-button
            v-if="canManage && order && canShowOrderRepair(order.status)"
            type="warning"
            plain
            :loading="repairing"
            @click="handleRepair"
          >人工补单</el-button>
          <el-button
            v-if="canViewRepairLog && platformOrderNo"
            type="info"
            plain
            @click="openRepairLogs"
          >补单记录</el-button>
          <el-button
            v-if="canOpLog && platformOrderNo"
            type="info"
            plain
            @click="openOpLogs"
          >操作记录</el-button>
        </div>
        <el-button @click="visible = false">关闭</el-button>
      </div>
    </template>
  </el-dialog>

  <!-- 转发通道选择子弹窗 -->
  <el-dialog v-model="forwardDialogVisible" title="手动转发订单" width="520px" :close-on-click-modal="false" append-to-body>
    <p class="dialog-tip">选择目标通道后提交，订单将重新提交至所选三方供应商。</p>
    <div class="fd-select-row">
      <el-select
        v-model="forwardChannelId"
        placeholder="请选择目标通道"
        style="flex:1"
        popper-class="ch-dropdown"
          :loading="forwardChannelsLoading"
      >
        <el-option v-for="c in forwardChannels" :key="c.id" :value="c.id"
            :label="`${c.channelName}（${c.supplierName}）费率${(c.rate * 100).toFixed(2)}% 余额${c.supplierBalance != null ? formatBackendCnyYuan(c.supplierBalance) : '未知'}`">
          <div class="ch-option">
            <span class="ch-name">{{ c.channelName }}（{{ c.supplierName }}）</span>
            <span class="ch-meta">费率{{ (c.rate * 100).toFixed(2) }}% · 余额<b :class="c.supplierBalance != null && c.supplierBalance < 1000 ? 'ch-low' : 'ch-ok'">{{ c.supplierBalance != null ? formatBackendCnyYuan(c.supplierBalance) : '未知' }}</b></span>
          </div>
        </el-option>
      </el-select>
      <el-button
        v-if="forwardChannelId"
        :loading="syncingForwardBalance"
        @click="syncForwardBalance"
        title="同步供应商余额"
      >查余额</el-button>
    </div>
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

  <!-- 拆单子对话框 -->
  <el-dialog v-model="splitSubDialogVisible" title="拆单操作" width="680px" :close-on-click-modal="false" append-to-body>
    <div class="split-header">
      <span>父单号：<b>{{ order?.platformOrderNo }}</b></span>
      <span style="margin-left:24px">金额：<b style="color:#2563eb">{{ formatCnyYuan(order?.amount) }}</b></span>
    </div>
    <div class="split-quick-btns">
      <span class="split-quick-label">快速分笔：</span>
      <el-button
        v-for="n in 9"
        :key="n"
        size="small"
        :type="splitItems.length === n ? 'primary' : 'default'"
        @click="setSplitCount(n)"
      >{{ n }}笔</el-button>
    </div>
    <div class="split-rows">
      <div v-for="(item, idx) in splitItems" :key="idx" class="split-row">
        <span class="split-index">{{ idx + 1 }}</span>
        <el-input-number
          v-model="item.amount"
          :min="0.01"
          :precision="2"
          :controls="false"
          placeholder="金额"
          style="width:130px"
          size="small"
          @change="onSplitAmountChange(idx)"
        />
        <el-select
          v-model="item.channelId"
          placeholder="选择通道"
          style="flex:1"
          size="small"
          popper-class="ch-dropdown"
          :loading="splitChannelsLoading"
        >
          <el-option v-for="c in splitChannels" :key="c.id" :value="c.id"
            :label="`${c.channelName}（${c.supplierName}）费率${(c.rate * 100).toFixed(2)}% 余额${c.supplierBalance != null ? formatBackendCnyYuan(c.supplierBalance) : '未知'}`">
            <div class="ch-option">
              <span class="ch-name">{{ c.channelName }}（{{ c.supplierName }}）</span>
              <span class="ch-meta">费率{{ (c.rate * 100).toFixed(2) }}% · 余额<b :class="c.supplierBalance != null && c.supplierBalance < 1000 ? 'ch-low' : 'ch-ok'">{{ c.supplierBalance != null ? formatBackendCnyYuan(c.supplierBalance) : '未知' }}</b></span>
            </div>
          </el-option>
        </el-select>
        <el-button
          v-if="item.channelId"
          size="small"
          :loading="syncingBalanceIdx === idx"
          @click="syncSplitBalance(idx)"
          title="同步供应商余额"
        >查余额</el-button>
        <el-button text type="danger" size="small" :disabled="splitItems.length <= 2" @click="removeSplitItem(idx)">删除</el-button>
      </div>
    </div>
    <div class="split-summary">
      <el-button size="small" @click="addSplitItem">+ 增加一笔</el-button>
      <div class="split-summary-nums">
        <span>已分配：<b style="color:#2563eb">{{ formatCalcCnyYuanOrDash(splitTotal) }}</b></span>
        <span :class="['split-remaining', Math.abs(splitRemaining) < 0.01 ? 'ok' : 'err']">
          剩余：{{ formatCalcCnyYuanOrDash(splitRemaining) }}
        </span>
      </div>
    </div>
    <template #footer>
      <el-button @click="splitSubDialogVisible = false">取消</el-button>
      <el-button type="primary" :disabled="!splitValid" :loading="splitting" @click="confirmSplitSub">确认拆单</el-button>
    </template>
  </el-dialog>

  <OrderOpLogsDialog ref="opLogsDialogRef" :fetch-logs="withdrawApi.getOpLogs" />
  <OrderRepairLogsDialog ref="repairLogsDialogRef" order-type="withdraw" />
  <ProofImageViewer ref="proofViewerRef" />
  <WithdrawFailReasonDialog ref="failReasonDialogRef" />
</template>

<script setup lang="ts">
import { ref, computed, onBeforeUnmount, type Ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import StatusTag from '@/views/pay/components/StatusTag.vue'
import OrderOpLogsDialog from '@/components/order/OrderOpLogsDialog.vue'
import OrderRepairLogsDialog from '@/components/order/OrderRepairLogsDialog.vue'
import WithdrawFailReasonDialog from '@/components/order/WithdrawFailReasonDialog.vue'
import ProofImageViewer from '@/components/order/ProofImageViewer.vue'
import { withdrawApi } from '@/api/withdraw'
import {
  fetchProofBlobUrl,
  isDirectProofUrl,
  loadProofDisplayEntries,
  PROOF_DIRECT_TIMEOUT_MS,
  revokeProofUrls,
  type ProofDisplayEntry,
} from '@/utils/proofDisplay'
import { withdrawSupplierApi } from '@/api/supplier'
import { useAuthStore } from '@/stores/auth'
import { parsePayeeExt } from '@/utils/payeeExt'
import type { WithdrawOrder, WithdrawOrderSplitItem, AvailableChannel } from '@/types'
import {
  canShowOrderForward,
  canShowWithdrawNotifyRetry,
  canShowWithdrawUrgeReject,
  canShowWithdrawUrgeUrgent,
  canShowWithdrawMarkSuccess,
  canShowWithdrawMarkFailed,
  withdrawMarkSuccessConfirm,
  canShowWithdrawSplit,
  canShowWithdrawCompensateRefund,
  canShowOrderRepair,
  confirmOrderRepair,
  withdrawMatchControlAction,
  isOrderConcurrentConflict,
  isWithdrawForwardStatusChanged,
  isWithdrawForwardPaused,
  isWithdrawForwardSameSupplierTried,
  alertWithdrawUpstreamAcceptedIfNeeded,
  alertWithdrawUpstreamResultUnknownIfNeeded,
  isUpstreamResultUnknown,
  upstreamResultUnknownText,
  confirmUpstreamResultUnknownFail,
} from '@/utils/order'
import { formatBackendCnyYuan, formatCalcCnyYuanOrDash, formatCnyYuan } from '@/utils/amountFormat'

const emit = defineEmits<{ refreshList: [] }>()

const authStore = useAuthStore()
const visible = ref(false)
const loading = ref(false)
const order = ref<WithdrawOrder | null>(null)
const payeeExt = computed(() => parsePayeeExt(order.value?.requestPayload))
const platformOrderNo = ref('')
const retrying = ref(false)
const urgingReject = ref(false)
const urgingUrgent = ref(false)
const marking = ref<'success' | 'failed' | 'split_success' | 'split_failed' | null>(null)
const reversing = ref(false)
const compensating = ref(false)

// 拆单子对话框
const splitSubDialogVisible = ref(false)
const splitChannels = ref<AvailableChannel[]>([])
const splitChannelsLoading = ref(false)
const splitting = ref(false)
const splitItems: Ref<WithdrawOrderSplitItem[]> = ref([
  { amount: 0, channelId: undefined },
  { amount: 0, channelId: undefined },
])
const splitTotal = computed(() => +splitItems.value.reduce((s, i) => s + (i.amount || 0), 0).toFixed(2))
const splitRemaining = computed(() => +((order.value?.amount ?? 0) - splitTotal.value).toFixed(2))
const splitValid = computed(() =>
  splitItems.value.length >= 2 &&
  Math.abs(splitRemaining.value) < 0.01 &&
  splitItems.value.every(i => i.amount > 0 && !!i.channelId),
)

/** 向上取整平均分：前 n-1 条各 ceil(total/n)，最后一条是精确余数 */
function distributeEvenly(total: number, count: number): number[] {
  if (count <= 0) return []
  if (count === 1) return [Math.max(0, +total.toFixed(2))]
  const perItem = Math.ceil(total / count)
  const result: number[] = Array(count - 1).fill(perItem)
  result.push(Math.max(0, +(total - perItem * (count - 1)).toFixed(2)))
  return result
}

/** 初始化/重置所有子单金额（均分） */
function initSplitAmounts() {
  const amounts = distributeEvenly(order.value?.amount ?? 0, splitItems.value.length)
  splitItems.value.forEach((item, i) => { item.amount = amounts[i] ?? 0 })
}

/** 用户改了第 changedIdx 条后，重新分配后续条目 */
function onSplitAmountChange(changedIdx: number) {
  const fixed = splitItems.value.slice(0, changedIdx + 1).reduce((s, i) => s + (i.amount || 0), 0)
  const remaining = +((order.value?.amount ?? 0) - fixed).toFixed(2)
  const tail = splitItems.value.slice(changedIdx + 1)
  if (tail.length === 0) return
  const amounts = distributeEvenly(remaining, tail.length)
  tail.forEach((item, i) => { item.amount = amounts[i] ?? 0 })
}

const canOperateOrders = computed(() => !authStore.isSuperAdmin)
const canNotifyRetry = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.notify_retry'))
const canUrgeReject = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.urge_reject'))
const canUrgeUrgent = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.urge_urgent'))
const canForward = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.forward'))
const canMatchControl = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.match_control'))
const canMarkSuccess = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.mark_success'))
const canMarkFailed = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.mark_failed'))
const canReverse = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.reverse'))
const canCompensateRefund = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.compensate_refund'))
const canSplit = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.split'))
const canSplitMarkSuccess = computed(() =>
  canOperateOrders.value && (
    authStore.hasPermission('withdraw.order.split_mark_success') ||
    authStore.hasPermission('withdraw.order.mark_success')
  ),
)
const canSplitMarkFailed = computed(() =>
  canOperateOrders.value && (
    authStore.hasPermission('withdraw.order.split_mark_failed') ||
    authStore.hasPermission('withdraw.order.mark_failed')
  ),
)
const canOpLog = computed(() => authStore.hasPermission('withdraw.order.op_log'))
const canManage = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.manage'))
const canViewRepairLog = computed(() => authStore.hasPermission('withdraw.order.view'))

const opLogsDialogRef = ref<InstanceType<typeof OrderOpLogsDialog> | null>(null)
const repairLogsDialogRef = ref<InstanceType<typeof OrderRepairLogsDialog> | null>(null)
const repairing = ref(false)
const proofViewerRef = ref<InstanceType<typeof ProofImageViewer> | null>(null)
const proofEntries = ref<ProofDisplayEntry[]>([])
const proofUrls = computed(() => proofEntries.value.map(item => item.url).filter(Boolean))
const proofLoading = ref(false)
let proofLoadSeq = 0
let proofDirectTimers: number[] = []
const failReasonDialogRef = ref<InstanceType<typeof WithdrawFailReasonDialog> | null>(null)
const forwardDialogVisible = ref(false)
const forwardChannelId = ref<number | undefined>(undefined)
const forwardChannels = ref<AvailableChannel[]>([])
const forwardChannelsLoading = ref(false)
const forwarding = ref(false)
const matchControlling = ref(false)
const syncingForwardBalance = ref(false)
const syncingBalanceIdx = ref<number | null>(null)

const selectedForwardChannel = computed(() =>
  forwardChannels.value.find(c => c.id === forwardChannelId.value),
)

async function syncForwardBalance() {
  const ch = selectedForwardChannel.value
  if (!ch) return
  syncingForwardBalance.value = true
  try {
    const balance = await withdrawSupplierApi.syncBalance(ch.supplierId)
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

async function syncSplitBalance(idx: number) {
  const ch = splitChannels.value.find(c => c.id === splitItems.value[idx]?.channelId)
  if (!ch) return
  syncingBalanceIdx.value = idx
  try {
    const balance = await withdrawSupplierApi.syncBalance(ch.supplierId)
    splitChannels.value = splitChannels.value.map(c =>
      c.supplierId === ch.supplierId ? { ...c, supplierBalance: balance } : c,
    )
    ElMessage.success(`余额已同步：${formatBackendCnyYuan(Number(balance))}`)
  } catch {
    ElMessage.error('余额同步失败')
  } finally {
    syncingBalanceIdx.value = null
  }
}

function openOpLogs() {
  if (platformOrderNo.value) opLogsDialogRef.value?.open(platformOrderNo.value)
}

function openRepairLogs() {
  if (platformOrderNo.value) repairLogsDialogRef.value?.open(platformOrderNo.value)
}

async function handleRepair() {
  if (!order.value || !canShowOrderRepair(order.value.status)) return
  repairing.value = true
  try {
    if (await confirmOrderRepair('withdraw', order.value.platformOrderNo)) reload()
  } finally {
    repairing.value = false
  }
}

function clearProofDirectTimers() {
  for (const timer of proofDirectTimers) window.clearTimeout(timer)
  proofDirectTimers = []
}

function revokeProof() {
  proofLoadSeq += 1
  clearProofDirectTimers()
  proofViewerRef.value?.close()
  revokeProofUrls(proofEntries.value.map(item => item.url))
  proofEntries.value = []
  proofLoading.value = false
}

function armProofDirectTimers() {
  clearProofDirectTimers()
  for (const entry of proofEntries.value) {
    if (!isDirectProofUrl(entry.url)) continue
    const url = entry.url
    proofDirectTimers.push(window.setTimeout(() => {
      void fallbackProofByUrl(url)
    }, PROOF_DIRECT_TIMEOUT_MS))
  }
}

function onProofImageError(index: number) {
  const url = proofEntries.value[index]?.url
  if (url) void fallbackProofByUrl(url)
}

async function fallbackProofByUrl(url: string) {
  const current = proofEntries.value.find(item => item.url === url)
  const orderNo = order.value?.platformOrderNo
  if (!current || !orderNo || !isDirectProofUrl(current.url)) return
  const seq = proofLoadSeq
  const blobUrl = await fetchProofBlobUrl(
    (file) => withdrawApi.getProofImage(orderNo, file),
    current.file,
  )
  if (seq !== proofLoadSeq) {
    if (blobUrl) URL.revokeObjectURL(blobUrl)
    return
  }
  const latest = proofEntries.value.findIndex(item => item.url === url)
  if (latest < 0) {
    if (blobUrl) URL.revokeObjectURL(blobUrl)
    return
  }
  if (!blobUrl) {
    proofEntries.value = proofEntries.value.filter((_, i) => i !== latest)
    return
  }
  const next = [...proofEntries.value]
  next[latest] = { file: current.file, url: blobUrl }
  proofEntries.value = next
}

async function loadProof(detail: WithdrawOrder) {
  revokeProof()
  if (!detail.matchProofPath && !detail.matchProofImages?.length) return
  const seq = proofLoadSeq
  proofLoading.value = true
  try {
    const entries = await loadProofDisplayEntries({
      images: detail.matchProofImages,
      proofPath: detail.matchProofPath,
      fetchBlob: (file) => withdrawApi.getProofImage(detail.platformOrderNo, file),
    })
    if (seq !== proofLoadSeq) {
      revokeProofUrls(entries.map(item => item.url))
      return
    }
    proofEntries.value = entries
    armProofDirectTimers()
  } finally {
    if (seq === proofLoadSeq) proofLoading.value = false
  }
}

onBeforeUnmount(() => { revokeProof() })

async function open(orderNo: string) {
  platformOrderNo.value = orderNo
  order.value = null
  revokeProof()
  visible.value = true
  loading.value = true
  try {
    order.value = await withdrawApi.getOrderDetail(orderNo)
    if (order.value) {
      if (order.value.matchProofPath || order.value.matchProofImages?.length) proofLoading.value = true
      void loadProof(order.value)
    }
  } catch {
    ElMessage.error('加载订单详情失败')
  } finally {
    loading.value = false
  }
}

async function handleNotifyRetry() {
  retrying.value = true
  try {
    await withdrawApi.notifyRetry(platformOrderNo.value)
    ElMessage.success('回调重推已触发，请稍后查看结果')
    reload()
  } catch {
    ElMessage.error('重推失败，请稍后重试')
  } finally {
    retrying.value = false
  }
}

async function handleUrgeReject() {
  urgingReject.value = true
  try {
    await withdrawApi.urgeReject(platformOrderNo.value)
    ElMessage.success('催驳回消息已发送')
    reload()
  } catch {
    // HTTP 拦截器已展示后端 message（如状态已变更）
    reload()
  } finally {
    urgingReject.value = false
  }
}

async function handleUrgeUrgent() {
  urgingUrgent.value = true
  try {
    await withdrawApi.urgeUrgent(platformOrderNo.value)
    ElMessage.success('催加急消息已发送')
    reload()
  } catch {
    reload()
  } finally {
    urgingUrgent.value = false
  }
}

async function openForwardSubDialog() {
  forwardChannelId.value = undefined
  forwardChannels.value = []
  forwardDialogVisible.value = true
  forwardChannelsLoading.value = true
  try {
    forwardChannels.value = await withdrawApi.getAvailableChannels(platformOrderNo.value)
  } catch {
    ElMessage.error('获取可用通道失败')
  } finally {
    forwardChannelsLoading.value = false
  }
}

async function handleMatchControl(action: 'pause' | 'resume') {
  const pausing = action === 'pause'
  try {
    await ElMessageBox.confirm(
      pausing
        ? '暂停后，这笔订单不再参与新的收银台撮合，延迟自动转发和手动转发也会停掉。已经撮合上的订单会保留当前关系，付款和审核不受影响。'
        : '恢复后，这笔订单可以再次参与收银台撮合。若已配置延迟转发且尚未出款，会按剩余时间自动转发；时间已到则立即转发。',
      pausing ? '暂停撮合' : '恢复撮合',
      { type: 'warning', confirmButtonText: pausing ? '确认暂停' : '确认恢复', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  matchControlling.value = true
  try {
    if (pausing) await withdrawApi.matchPause(platformOrderNo.value)
    else await withdrawApi.matchResume(platformOrderNo.value)
    ElMessage.success(pausing ? '已暂停撮合' : '已恢复撮合')
    reload()
  } catch {
    reload()
  } finally {
    matchControlling.value = false
  }
}

async function confirmForward() {
  if (!forwardChannelId.value) return
  forwarding.value = true
  try {
    await withdrawApi.forward(platformOrderNo.value, forwardChannelId.value, order.value?.status)
    ElMessage.success('转发成功，订单已重新提交至三方')
    forwardDialogVisible.value = false
    reload()
  } catch (err) {
    if (await alertWithdrawUpstreamResultUnknownIfNeeded(err)) reload()
    else if (await alertWithdrawUpstreamAcceptedIfNeeded(err)) reload()
    else if (isWithdrawForwardSameSupplierTried(err)) {
      // 状态不变，保留弹窗，方便改选其他供应商
    } else if (isWithdrawForwardStatusChanged(err) || isWithdrawForwardPaused(err)) {
      forwardDialogVisible.value = false
      reload()
    } else if (isOrderConcurrentConflict(err)) reload()
    else ElMessage.error('转发失败，请稍后重试')
  } finally {
    forwarding.value = false
  }
}

async function handleMarkSuccess() {
  try {
    await ElMessageBox.confirm(withdrawMarkSuccessConfirm(order.value ?? {}), '标记成功', {
      type: 'warning',
      confirmButtonText: '确认标记',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  marking.value = 'success'
  try {
    await withdrawApi.markSuccess(platformOrderNo.value, order.value?.status)
    ElMessage.success('已标记为成功')
    reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) reload()
    else ElMessage.error('操作失败，请稍后重试')
  } finally {
    marking.value = null
  }
}

async function handleMarkFailed() {
  if (isUpstreamResultUnknown(order.value?.failReason) && !await confirmUpstreamResultUnknownFail()) return
  const reason = await failReasonDialogRef.value?.prompt({ child: order.value?.parentOrderNo != null })
  if (!reason) return
  marking.value = 'failed'
  try {
    await withdrawApi.markFailed(platformOrderNo.value, reason, order.value?.status)
    ElMessage.success('已标记为失败')
    reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) reload()
  } finally {
    marking.value = null
  }
}

async function handleSplitMarkSuccess() {
  try {
    await ElMessageBox.confirm(
      '子单结果不一致时，确认按成功通知商户？全成功或全失败由系统自动处理，无需手动标记。',
      '父单标记成功',
      { type: 'warning', confirmButtonText: '确认', cancelButtonText: '取消' },
    )
  } catch { return }
  marking.value = 'split_success'
  try {
    await withdrawApi.splitMarkSuccess(platformOrderNo.value)
    ElMessage.success('已标记成功，商户回调已触发')
    reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) reload()
    else ElMessage.error('操作失败，请确认所有子单已处于终态后重试')
  } finally {
    marking.value = null
  }
}

async function handleSplitMarkFailed() {
  try {
    await ElMessageBox.confirm(
      '子单结果不一致时，确认按失败通知商户并退回余额？全成功或全失败由系统自动处理，无需手动标记。',
      '父单标记失败',
      { type: 'error', confirmButtonText: '确认', cancelButtonText: '取消' },
    )
  } catch { return }
  marking.value = 'split_failed'
  try {
    await withdrawApi.splitMarkFailed(platformOrderNo.value)
    ElMessage.success('已标记失败，商户回调已触发')
    reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) reload()
    else ElMessage.error('操作失败，请确认所有子单已处于终态后重试')
  } finally {
    marking.value = null
  }
}

async function openSplitSubDialog() {
  splitItems.value = [
    { amount: 0, channelId: undefined },
    { amount: 0, channelId: undefined },
  ]
  initSplitAmounts()
  splitSubDialogVisible.value = true
  splitChannelsLoading.value = true
  splitChannels.value = []
  try {
    splitChannels.value = await withdrawApi.getAvailableChannels(platformOrderNo.value)
  } catch {
    ElMessage.error('获取可用通道失败')
  } finally {
    splitChannelsLoading.value = false
  }
}

function setSplitCount(n: number) {
  const current = splitItems.value.length
  if (n === current) return
  if (n > current) {
    for (let i = current; i < n; i++) splitItems.value.push({ amount: 0, channelId: undefined })
  } else {
    splitItems.value.splice(n)
  }
  initSplitAmounts()
}

function addSplitItem() {
  splitItems.value.push({ amount: 0, channelId: undefined })
  initSplitAmounts()
}

function removeSplitItem(idx: number) {
  if (splitItems.value.length > 2) {
    splitItems.value.splice(idx, 1)
    initSplitAmounts()
  }
}

async function confirmSplitSub() {
  if (!splitValid.value) return
  splitting.value = true
  try {
    await withdrawApi.split(platformOrderNo.value, { splits: splitItems.value }, order.value?.status)
    ElMessage.success('拆单成功，子单已提交三方')
    splitSubDialogVisible.value = false
    reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) reload()
    else ElMessage.error('拆单失败，请稍后重试')
  } finally {
    splitting.value = false
  }
}

async function handleReverse() {
  try {
    await ElMessageBox.confirm(
      '确认对此订单执行冲正？\n操作不可逆：订单将进入终态「已冲正」，商户本金及手续费将退还，代理佣金将扣回。',
      '代付冲正',
      { type: 'error', confirmButtonText: '确认冲正', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  reversing.value = true
  try {
    await withdrawApi.reverse(platformOrderNo.value, order.value?.status)
    ElMessage.success('冲正成功')
    reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) reload()
    else ElMessage.error('冲正失败，请稍后重试')
  } finally {
    reversing.value = false
  }
}

async function handleCompensateRefund() {
  try {
    await ElMessageBox.confirm(
      '仅在账本流水中确认该订单号缺少「代付退款」条目时使用。\n若已有退款记录，继续操作可能导致双重退款。\n确认执行补偿退款？',
      '补偿退款',
      { type: 'error', confirmButtonText: '确认补偿', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  compensating.value = true
  try {
    await withdrawApi.compensateRefund(platformOrderNo.value, order.value?.status)
    ElMessage.success('补偿退款成功')
    reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) reload()
    else ElMessage.error('补偿退款失败，请确认账本是否已有退款记录')
  } finally {
    compensating.value = false
  }
}

async function reload() {
  loading.value = true
  try {
    order.value = await withdrawApi.getOrderDetail(platformOrderNo.value)
    if (order.value) {
      if (order.value.matchProofPath || order.value.matchProofImages?.length) proofLoading.value = true
      void loadProof(order.value)
    }
    emit('refreshList')
  } catch {
    // ignore
  } finally {
    loading.value = false
  }
}

function formatJson(raw: string | null | undefined): string {
  if (!raw) return ''
  try { return JSON.stringify(JSON.parse(raw), null, 2) } catch { return raw }
}

defineExpose({ open })
</script>

<style scoped>
.detail-body {
  max-height: 65vh;
  overflow-y: auto;
  padding-right: 4px;
}

.detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.detail-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 18px 20px;
}

.detail-card.full-width {
  grid-column: span 2;
}

.detail-card-title {
  font-size: 13px;
  font-weight: 600;
  color: #334155;
  margin-bottom: 14px;
  padding-bottom: 10px;
  border-bottom: 1px solid #e2e8f0;
}

.detail-rows {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.detail-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.label {
  font-size: 12px;
  color: #334155;
  width: 80px;
  flex-shrink: 0;
}

.value {
  font-size: 13px;
  color: #1e293b;
}
.value.cancel-count { color: #b45309; font-weight: 600; }

.value.mono {
  font-family: 'Courier New', monospace;
  font-size: 12px;
  color: #475569;
  word-break: break-all;
}

.value.amount {
  font-size: 18px;
  font-weight: 700;
  color: #2563eb;
}

.value.fee  { color: #f59e0b; font-weight: 600; }
.value.cost { color: #f87171; font-weight: 600; }
.value.income { color: #10b981; font-weight: 600; }
.text-muted { color: #334155; font-size: 13px; }

.detail-row.col {
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}

.proof-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 8px;
  width: 100%;
}

.proof-img {
  display: block;
  width: 100%;
  height: 180px;
  object-fit: contain;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  cursor: zoom-in;
}

.proof-empty { margin: 0; color: #334155; font-size: 13px; }
.match-paused { display: block; margin-top: 4px; font-size: 12px; font-weight: 600; color: #b45309; line-height: 1.4; }
.result-unknown { display: block; margin-top: 4px; font-size: 12px; font-weight: 600; color: #b45309; line-height: 1.4; cursor: help; }
.status-with-pause { display: inline-flex; flex-direction: column; align-items: flex-start; }

.detail-row.col {
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}

.payload-pre {
  font-family: 'Courier New', monospace;
  font-size: 11px;
  color: #334155;
  background: #0f172a;
  border-radius: 6px;
  padding: 12px;
  width: 100%;
  overflow-x: auto;
  white-space: pre-wrap;
  word-break: break-all;
  margin: 0;
}

.dialog-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.action-btns {
  display: flex;
  gap: 8px;
}

.dialog-tip  { color: #334155; font-size: 13px; margin-bottom: 12px; }
.dialog-empty { color: #f59e0b; font-size: 13px; margin-top: 8px; }
.fd-select-row { display: flex; gap: 8px; align-items: center; }
.ch-option { display: flex; flex-direction: column; gap: 1px; padding: 2px 0; }
.ch-name { font-size: 13px; color: #1e293b; }
.ch-meta { font-size: 11px; color: #334155; }
.ch-ok { color: #16a34a; font-weight: 600; }
.ch-low { color: #dc2626; font-weight: 600; }

.split-header { font-size: 13px; color: #475569; margin-bottom: 12px; }
.split-quick-btns {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 14px;
  padding: 8px 10px;
  background: #f8fafc;
  border-radius: 6px;
}
.split-quick-label { font-size: 12px; color: #334155; white-space: nowrap; }
.split-rows { display: flex; flex-direction: column; gap: 10px; }
.split-row { display: flex; align-items: center; gap: 8px; }
.split-index { width: 20px; text-align: center; font-size: 12px; color: #334155; flex-shrink: 0; }
.split-summary {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid #f1f5f9;
}
.split-summary-nums { display: flex; gap: 20px; font-size: 13px; }
.split-remaining.ok { color: #10b981; font-weight: 600; }
.split-remaining.err { color: #f87171; font-weight: 600; }

@media (max-width: 768px) {
  .detail-grid {
    grid-template-columns: 1fr;
  }
  .detail-card.full-width {
    grid-column: auto;
  }
  .dialog-footer,
  .action-btns {
    flex-wrap: wrap;
    gap: 8px;
  }
}
</style>
