<template>
  <el-dialog
    v-model="visible"
    title="审核支付凭证"
    width="min(1480px, 96vw)"
    top="4vh"
    append-to-body
    :fullscreen="appStore.isMobile"
    :close-on-click-modal="false"
    destroy-on-close
    @closed="reset"
  >
    <div v-loading="loading" class="review-body" :class="{ 'has-ai': order && showCashierAi(order) }">
      <template v-if="order">
        <div class="review-info">
          <div v-if="order.matchProofResubmittedAt" class="resubmit-tip">
            已重新提交凭证（{{ order.matchProofResubmittedAt }}）
          </div>
          <div class="review-row"><span>订单来源</span><strong>{{ order.merchantName || '-' }}</strong></div>
          <div class="review-row"><span>会员 ID</span><strong class="mono">{{ order.payerUserName || '-' }}</strong></div>
          <div v-if="order.cashierUrl" class="review-row">
            <span>收银台</span>
            <el-button link type="primary" @click="copyText(order.cashierUrl)">复制链接</el-button>
          </div>
          <div class="review-row">
            <span>付款人</span>
            <span class="payer-name-cell">
              <PayerNameBlacklistHint
                :name="order.payerRealName"
                :flagged="order.payerNameBlacklisted"
                :user-ids="order.payerNameBlacklistedUserIds"
              />
              <el-button v-if="canOperateOrders" link type="primary" size="small" :loading="renaming" @click="editPayerName">修改</el-button>
            </span>
          </div>
          <div v-if="order.payerStats" class="payer-stats">
            <div :class="{ 'payer-stats-zero': (order.payerStats.totalBuyCount ?? 0) === 0 }">充值次数 {{ order.payerStats.totalBuyCount }}</div>
            <div>近一个月 {{ order.payerStats.monthBuyCount }} / 今日 {{ order.payerStats.todayBuyCount }}</div>
            <div :class="{ 'payer-stats-recent': (order.payerStats.last30MinBuyCount ?? 0) > 0 }">近30分钟 {{ order.payerStats.last30MinBuyCount ?? 0 }} / 近60分钟 {{ order.payerStats.last60MinBuyCount ?? 0 }}</div>
            <div v-if="order.payerStats.maxBuyAmount != null">最高 {{ formatCnyYuan(order.payerStats.maxBuyAmount) }}</div>
            <div v-if="order.payerStats.avgBuyAmount != null">平均 {{ formatCnyYuan(order.payerStats.avgBuyAmount) }}</div>
            <div v-if="order.payerStats.firstSuccessAt">首次成功 {{ formatCashierStatsTime(order.payerStats.firstSuccessAt) }}</div>
          </div>
          <div class="review-row">
            <span>最近3笔回单</span>
            <strong><PayerRecentReceipts :uploaded="order.payerRecentReceiptUploaded" :orders="order.payerRecentOrders" /></strong>
          </div>
          <div class="review-row">
            <span>代付单号</span>
            <strong class="mono">{{ order.withdrawOrderNo || '-' }}</strong>
          </div>
          <div v-if="order.withdrawOrderStatus" class="review-row">
            <span>代付状态</span>
            <StatusTag :status="order.withdrawOrderStatus" />
          </div>
          <div v-if="withdrawSourceLabel(order)" class="review-row">
            <span>代付来源</span>
            <strong>{{ withdrawSourceLabel(order) }}</strong>
          </div>
          <div class="review-row amount-row"><span>支付金额</span><strong>{{ formatCnyYuan(order.amount) }}</strong></div>
          <div class="review-row"><span>代收订单号</span><strong class="mono">{{ order.platformOrderNo || '-' }}</strong></div>
          <div v-if="order.withdrawPaymentMethod" class="review-row"><span>收款方式</span><strong>{{ withdrawPayMethodLabel(order.withdrawPaymentMethod) }}</strong></div>
          <div v-if="order.withdrawAccountName" class="review-row"><span>收款户名</span><strong class="payee-emph">{{ order.withdrawAccountName }}</strong></div>
          <div v-if="order.withdrawBankName" class="review-row"><span>收款银行</span><strong>{{ order.withdrawBankName }}</strong></div>
          <div v-if="order.withdrawAccountNo" class="review-row"><span>收款账号</span><strong class="mono payee-emph">{{ order.withdrawAccountNo }}</strong></div>
          <div v-if="order.withdrawSubbranch" class="review-row">
            <span>{{ isHttpLink(order.withdrawSubbranch) ? '付款码' : '开户支行' }}</span>
            <a
              v-if="isHttpLink(order.withdrawSubbranch)"
              class="payee-link"
              :href="order.withdrawSubbranch"
              target="_blank"
              rel="noopener noreferrer"
            >{{ order.withdrawSubbranch }}</a>
            <strong v-else>{{ order.withdrawSubbranch }}</strong>
          </div>
          <div v-if="(order.withdrawCashierCancelCount ?? 0) > 0" class="review-row"><span>取消撮合</span><strong class="cancel-count">{{ order.withdrawCashierCancelCount }} 次</strong></div>
          <div v-if="order.createdAt" class="review-row"><span>创建时间</span><strong>{{ formatCashierStatsTime(order.createdAt) }}</strong></div>
          <div v-if="order.createdAt" class="review-row"><span>上传回单花费时间</span><strong>{{ proofSpend }}</strong></div>
          <div class="review-row"><span>上传凭证时间</span><strong>{{ order.matchProofAt ? formatCashierStatsTime(order.matchProofAt) : '未上传' }}</strong></div>
          <div v-if="order.behaviorHints?.length" class="review-row behavior-hints-row">
            <span>可疑行为</span>
            <CashierBehaviorHints :hints="order.behaviorHints" />
          </div>
          <div v-if="order.matchAbnormalRemark" class="abnormal-box">
            <p>已标记异常{{ order.matchAbnormalAt ? `（${order.matchAbnormalAt}）` : '' }}</p>
            <strong>{{ order.matchAbnormalRemark }}</strong>
            <p>显示上传回单：{{ order.matchAbnormalShowReceipt ? '是' : '否' }}</p>
            <p>禁止会员上传回单：{{ order.matchAbnormalForbidUpload ? '是' : '否' }}</p>
          </div>
          <div v-if="lastAbnormalRemark(order)" class="abnormal-box">
            <p>上次异常{{ order.matchLastAbnormalAt ? `（${order.matchLastAbnormalAt}）` : '' }}</p>
            <strong>{{ lastAbnormalRemark(order) }}</strong>
          </div>
        </div>
        <div class="review-proof">
          <div class="proof-head">
            <span>转账凭证</span>
            <span v-if="proofUrls.length > 1">{{ activeIndex + 1 }} / {{ proofUrls.length }}</span>
          </div>
          <div class="proof-stage">
            <p v-if="proofLoading && !activeUrl" class="proof-empty">凭证加载中</p>
            <template v-else-if="activeUrl">
              <button v-if="proofUrls.length > 1" type="button" class="proof-arrow prev" aria-label="上一张" @click="showProof(-1)">‹</button>
              <img
                :src="activeUrl"
                alt="转账凭证"
                class="proof-main"
                title="点击放大"
                referrerpolicy="no-referrer"
                decoding="async"
                @load="onProofImageLoad"
                @error="onProofImageError"
                @click="proofViewerRef?.open(proofUrls, activeUrl)"
              >
              <button v-if="proofUrls.length > 1" type="button" class="proof-arrow next" aria-label="下一张" @click="showProof(1)">›</button>
            </template>
            <p v-else class="proof-empty">{{ order.matchProofPath || order.matchProofImages?.length ? '凭证加载失败' : '尚未上传凭证' }}</p>
          </div>
          <div v-if="proofUrls.length > 1" class="proof-thumbs">
            <button
              v-for="(url, index) in proofUrls"
              :key="url"
              type="button"
              class="proof-thumb"
              :class="{ active: index === activeIndex }"
              @click="activeIndex = index"
            >
              <img :src="url" alt="" referrerpolicy="no-referrer">
            </button>
          </div>
        </div>
        <div v-if="showCashierAi(order)" class="review-ai">
          <CashierAiAnalysis
            :order="order"
            :can-retry="canRetryAi"
            :retrying="retryingAi"
            @retry="retryAi"
          />
        </div>
      </template>
    </div>
    <template #footer>
      <div class="review-footer">
        <el-tooltip
          v-if="canBlacklistUser && order"
          :disabled="!!order.payerUserName"
          content="该订单没有付款方标识，无法拉黑"
          placement="top"
        >
          <span class="review-tip">
            <el-button
              type="danger"
              plain
              :disabled="!order.payerUserName"
              :loading="blacklisting"
              @click="blacklistPayer"
            >拉黑付款方</el-button>
          </span>
        </el-tooltip>
        <div class="review-footer-actions">
          <el-button v-if="canReject" type="danger" :loading="acting === 'reject'" @click="reject">审核驳回</el-button>
          <el-button @click="visible = false">取消</el-button>
          <el-button v-if="canMarkAbnormal" type="warning" :loading="acting === 'abnormal'" @click="markAbnormal">异常</el-button>
          <el-button v-if="canApprove" type="success" :loading="acting === 'approve'" @click="approve">审核通过</el-button>
        </div>
      </div>
    </template>
  </el-dialog>
  <CashierAbnormalReasonDialog ref="abnormalReasonDialogRef" />
  <CashierRejectDialog ref="rejectDialogRef" />
  <ProofImageViewer ref="proofViewerRef" />
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { payApi } from '@/api/pay'
import {
  fetchProofBlobUrl,
  isDirectProofUrl,
  loadProofDisplayEntries,
  PROOF_DIRECT_TIMEOUT_MS,
  revokeProofUrls,
  type ProofDisplayEntry,
} from '@/utils/proofDisplay'
import { blacklistCashierPayer, cashierPayerBlacklistCloseHint } from '@/utils/cashierPayerBlacklist'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'
import { formatCnyYuan } from '@/utils/amountFormat'
import { copyText } from '@/utils/clipboard'
import { formatCashierStatsTime, hasMatchReviewAction, isOrderConcurrentConflict, isHttpLink, lastAbnormalRemark, matchApproveConfirmText, matchRejectHint, withdrawSourceLabel } from '@/utils/order'
import { canRetryCashierAi, showCashierAi } from '@/utils/cashierAi'
import { parseCstMs } from '@/utils/serverClock'
import StatusTag from '@/views/pay/components/StatusTag.vue'
import { withdrawPayMethodLabel } from '@/utils/product'
import CashierAbnormalReasonDialog from '@/components/order/CashierAbnormalReasonDialog.vue'
import CashierRejectDialog from '@/components/order/CashierRejectDialog.vue'
import PayerRecentReceipts from '@/components/order/PayerRecentReceipts.vue'
import PayerNameBlacklistHint from '@/components/order/PayerNameBlacklistHint.vue'
import CashierBehaviorHints from '@/components/order/CashierBehaviorHints.vue'
import ProofImageViewer from '@/components/order/ProofImageViewer.vue'
import CashierAiAnalysis from '@/components/order/CashierAiAnalysis.vue'
import type { CashierUserStats, PayOrder } from '@/types'

const emit = defineEmits<{ success: [] }>()

const appStore = useAppStore()
const authStore = useAuthStore()
const canOperateOrders = computed(() => !authStore.isSuperAdmin)
const canBlacklistUser = computed(() => canOperateOrders.value && authStore.hasPermission('cashier.blacklist.manage'))
const canApprove = computed(() => canOperateOrders.value && !!order.value && hasMatchReviewAction(order.value, 'approve'))
const canReject = computed(() => canOperateOrders.value && !!order.value && hasMatchReviewAction(order.value, 'reject'))
const canMarkAbnormal = computed(() => canOperateOrders.value && !!order.value && hasMatchReviewAction(order.value, 'mark-abnormal'))
const canRetryAi = computed(() => canOperateOrders.value && !!order.value && authStore.hasPermission('pay.order.match_review') && canRetryCashierAi(order.value))

const visible = ref(false)
const loading = ref(false)
const blacklisting = ref(false)
const renaming = ref(false)
const acting = ref<'approve' | 'reject' | 'abnormal' | null>(null)
const retryingAi = ref(false)
const order = ref<PayOrder | null>(null)
const proofEntries = ref<ProofDisplayEntry[]>([])
const proofUrls = computed(() => proofEntries.value.map(item => item.url).filter(Boolean))
const proofLoading = ref(false)
const proofImageReady = ref(false)
const activeIndex = ref(0)
const activeUrl = computed(() => proofUrls.value[activeIndex.value] || '')
let proofLoadSeq = 0
let proofDirectTimer = 0
const abnormalReasonDialogRef = ref<InstanceType<typeof CashierAbnormalReasonDialog> | null>(null)
const rejectDialogRef = ref<InstanceType<typeof CashierRejectDialog> | null>(null)
const proofViewerRef = ref<InstanceType<typeof ProofImageViewer> | null>(null)
const proofSpend = computed(() => formatProofSpend(order.value?.createdAt, order.value?.matchProofAt))

function clearProofDirectTimer() {
  if (proofDirectTimer) window.clearTimeout(proofDirectTimer)
  proofDirectTimer = 0
}

function revokeProof() {
  proofLoadSeq += 1
  clearProofDirectTimer()
  proofViewerRef.value?.close()
  revokeProofUrls(proofEntries.value.map(item => item.url))
  proofEntries.value = []
  proofLoading.value = false
  proofImageReady.value = false
  activeIndex.value = 0
}

function armProofDirectTimer() {
  clearProofDirectTimer()
  const url = activeUrl.value
  if (!url || !isDirectProofUrl(url) || proofImageReady.value) return
  proofDirectTimer = window.setTimeout(() => {
    void fallbackActiveProof()
  }, PROOF_DIRECT_TIMEOUT_MS)
}

function onProofImageLoad() {
  proofImageReady.value = true
  clearProofDirectTimer()
}

function onProofImageError() {
  proofImageReady.value = false
  void fallbackActiveProof()
}

async function fallbackActiveProof() {
  const current = proofEntries.value[activeIndex.value]
  const orderNo = order.value?.platformOrderNo
  if (!current || !orderNo || !isDirectProofUrl(current.url)) {
    proofImageReady.value = false
    return
  }
  const seq = proofLoadSeq
  const blobUrl = await fetchProofBlobUrl(
    (file) => payApi.getProofImage(orderNo, file),
    current.file,
  )
  if (seq !== proofLoadSeq) {
    if (blobUrl) URL.revokeObjectURL(blobUrl)
    return
  }
  if (!blobUrl) {
    proofEntries.value = proofEntries.value.filter((_, index) => index !== activeIndex.value)
    if (activeIndex.value >= proofEntries.value.length) activeIndex.value = 0
    proofImageReady.value = false
    return
  }
  const next = [...proofEntries.value]
  next[activeIndex.value] = { file: current.file, url: blobUrl }
  proofEntries.value = next
  proofImageReady.value = false
}

function showProof(step: number) {
  const total = proofUrls.value.length
  if (total <= 1) return
  activeIndex.value = (activeIndex.value + step + total) % total
}

watch(activeUrl, () => {
  proofImageReady.value = false
  armProofDirectTimer()
})

function onProofKey(event: KeyboardEvent) {
  if (!visible.value || proofUrls.value.length < 2) return
  if (document.querySelector('.el-message-box')) return
  const tag = (event.target as HTMLElement | null)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA') return
  if (event.key === 'ArrowLeft') {
    event.preventDefault()
    showProof(-1)
  } else if (event.key === 'ArrowRight') {
    event.preventDefault()
    showProof(1)
  }
}

let aiPollTimer: ReturnType<typeof setInterval> | null = null

function stopAiPoll() {
  if (aiPollTimer) {
    clearInterval(aiPollTimer)
    aiPollTimer = null
  }
}

function startAiPoll() {
  stopAiPoll()
  if (!visible.value || order.value?.matchAiStatus !== 'pending') return
  aiPollTimer = setInterval(() => { void refreshAi() }, 5000)
}

async function refreshAi() {
  if (!visible.value || !order.value || order.value.matchAiStatus !== 'pending') {
    stopAiPoll()
    return
  }
  try {
    const detail = await payApi.getOrderDetail(order.value.platformOrderNo)
    if (!visible.value || !order.value) return
    order.value = { ...detail, payerStats: detail.payerStats ?? order.value.payerStats }
    if (detail.matchAiStatus !== 'pending') stopAiPoll()
  } catch { /* 分析中刷新失败时保留当前结果，下次再试 */ }
}

watch(visible, (open) => {
  if (open) window.addEventListener('keydown', onProofKey)
  else {
    window.removeEventListener('keydown', onProofKey)
    stopAiPoll()
  }
})

onUnmounted(() => {
  window.removeEventListener('keydown', onProofKey)
  stopAiPoll()
  clearProofDirectTimer()
})

function formatProofSpend(createdAt?: string | null, proofAt?: string | null): string {
  const start = parseCstMs(createdAt)
  const end = parseCstMs(proofAt)
  if (start == null || end == null) return '-'
  const minutes = Math.floor(Math.max(0, end - start) / 60_000)
  if (minutes < 1) return '不到 1 分钟'
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const remain = minutes % 60
  if (days > 0) return hours > 0 ? `${days} 天 ${hours} 小时` : `${days} 天`
  if (hours > 0) return remain > 0 ? `${hours} 小时 ${remain} 分` : `${hours} 小时`
  return `${minutes} 分钟`
}

function reset() {
  order.value = null
  retryingAi.value = false
  revokeProof()
}

async function retryAi() {
  if (!order.value || retryingAi.value) return
  retryingAi.value = true
  try {
    await payApi.retryAiReview(order.value.platformOrderNo)
    ElMessage.success('已重新提交分析')
    const detail = await payApi.getOrderDetail(order.value.platformOrderNo)
    if (!visible.value || !order.value) return
    order.value = { ...detail, payerStats: detail.payerStats ?? order.value.payerStats }
    startAiPoll()
    emit('success')
  } catch {
    if (!visible.value || !order.value) return
    try {
      const detail = await payApi.getOrderDetail(order.value.platformOrderNo)
      if (!visible.value || !order.value) return
      order.value = { ...detail, payerStats: detail.payerStats ?? order.value.payerStats }
      startAiPoll()
    } catch { /* 刷新失败时保留当前结果 */ }
  } finally {
    retryingAi.value = false
  }
}

async function loadProof(detail: PayOrder) {
  revokeProof()
  const seq = proofLoadSeq
  proofLoading.value = true
  try {
    const entries = await loadProofDisplayEntries({
      images: detail.matchProofImages,
      proofPath: detail.matchProofPath,
      fetchBlob: (file) => payApi.getProofImage(detail.platformOrderNo, file),
      fallbackFirst: true,
    })
    if (seq !== proofLoadSeq) {
      revokeProofUrls(entries.map(item => item.url))
      return
    }
    proofEntries.value = entries
    proofImageReady.value = false
    armProofDirectTimer()
  } finally {
    if (seq === proofLoadSeq) proofLoading.value = false
  }
}

async function open(platformOrderNo: string, payerStats?: CashierUserStats | null) {
  visible.value = true
  loading.value = true
  reset()
  try {
    const detail = await payApi.getOrderDetail(platformOrderNo)
    order.value = { ...detail, payerStats: detail.payerStats ?? payerStats ?? null }
    startAiPoll()
    if (detail.matchProofPath || detail.matchProofImages?.length) {
      proofLoading.value = true
      void loadProof(detail)
    }
  } catch (err) {
    ElMessage.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || '加载审核信息失败')
    visible.value = false
  } finally {
    loading.value = false
  }
}

async function editPayerName() {
  if (!order.value || renaming.value) return
  let realName = ''
  try {
    const { value } = await ElMessageBox.prompt(
      '按转账凭证填写正确的付款人姓名。保存后，该会员下次下单会自动带出新姓名。',
      '修改付款人',
      {
        inputValue: order.value.payerRealName || '',
        inputPlaceholder: '付款人真实姓名',
        confirmButtonText: '保存',
        cancelButtonText: '取消',
        inputValidator: (val) => {
          const name = val.trim()
          if (!name) return '请填写付款人真实姓名'
          if (name.length > 60) return '付款人真实姓名不能超过 60 个字符'
          return true
        },
      },
    )
    realName = value.trim()
  } catch {
    return
  }
  if (realName === (order.value.payerRealName || '').trim()) return
  renaming.value = true
  try {
    await payApi.updatePayerRealName(order.value.platformOrderNo, realName)
    const detail = await payApi.getOrderDetail(order.value.platformOrderNo)
    order.value = { ...detail, payerStats: detail.payerStats ?? order.value.payerStats ?? null }
    ElMessage.success('已修改付款人姓名')
    emit('success')
  } finally {
    renaming.value = false
  }
}

async function approve() {
  if (!order.value) return
  try {
    await ElMessageBox.confirm(matchApproveConfirmText(order.value), '审核通过', {
      type: 'warning',
      confirmButtonText: '确认通过',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  acting.value = 'approve'
  try {
    await payApi.matchApprove(order.value.platformOrderNo, order.value.status)
    ElMessage.success('审核已通过')
    visible.value = false
    emit('success')
  } catch (err) {
    if (isOrderConcurrentConflict(err)) {
      visible.value = false
      emit('success')
    }
  } finally {
    acting.value = null
  }
}

async function reject() {
  if (!order.value) return
  const input = await rejectDialogRef.value?.prompt(matchRejectHint(order.value))
  if (!input?.reason) return
  acting.value = 'reject'
  try {
    await payApi.matchReject(order.value.platformOrderNo, input.reason, order.value.status, input.remark)
    ElMessage.success('已驳回')
    visible.value = false
    emit('success')
  } catch (err) {
    if (isOrderConcurrentConflict(err)) {
      visible.value = false
      emit('success')
    }
  } finally {
    acting.value = null
  }
}

async function blacklistPayer() {
  const current = order.value
  const payer = current?.payerUserName?.trim()
  const platformOrderNo = current?.platformOrderNo
  if (!current || !payer || !platformOrderNo || blacklisting.value) return
  let reason = ''
  try {
    if (current.payerBlacklisted) {
      await ElMessageBox.confirm(
        `该用户已在黑名单，确定关闭本单？${cashierPayerBlacklistCloseHint}。`,
        '拉黑付款方',
        { type: 'warning', confirmButtonText: '确定', cancelButtonText: '取消' },
      )
    } else {
      const { value } = await ElMessageBox.prompt(
        `确认将付款方「${payer}」加入黑名单？之后该付款方在此商户下无法继续支付。${cashierPayerBlacklistCloseHint}。`,
        '拉黑付款方',
        {
          inputPlaceholder: '拉黑原因（可选）',
          confirmButtonText: '确认拉黑',
          cancelButtonText: '取消',
          type: 'warning',
          inputValidator: () => true,
        },
      )
      reason = value?.trim() ?? ''
    }
  } catch {
    return
  }
  blacklisting.value = true
  try {
    const closed = await blacklistCashierPayer(current, reason || undefined)
    if (!closed) return
    if (closed.cancelled.includes(platformOrderNo)) {
      visible.value = false
      emit('success')
    } else if (closed.cancelled.length) {
      emit('success')
    }
  } finally {
    blacklisting.value = false
  }
}

async function markAbnormal() {
  if (!order.value) return
  const input = await abnormalReasonDialogRef.value?.prompt(order.value.matchAbnormalRemark || '', !!order.value.matchAbnormalShowReceipt, !!order.value.matchAbnormalForbidUpload)
  const remark = input?.remark.trim() ?? ''
  if (!remark) return
  acting.value = 'abnormal'
  try {
    await payApi.matchAbnormal(order.value.platformOrderNo, remark, order.value.status, input?.showReceiptUpload, input?.note, input?.forbidMemberUpload)
    ElMessage.success('已标记异常')
    visible.value = false
    emit('success')
  } catch (err) {
    if (isOrderConcurrentConflict(err)) {
      visible.value = false
      emit('success')
    }
  } finally {
    acting.value = null
  }
}

defineExpose({ open })
</script>

<style scoped>
.review-body {
  height: calc(100vh - 4vh - 168px);
  min-height: 320px;
  display: grid;
  grid-template-columns: minmax(280px, 360px) minmax(0, 1fr);
  gap: 16px;
  align-items: stretch;
}
.review-body.has-ai {
  grid-template-columns: minmax(260px, 340px) minmax(0, 1fr) minmax(280px, 360px);
}
.review-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  overflow: auto;
  padding-right: 4px;
}
.resubmit-tip {
  padding: 10px 12px;
  border-radius: 8px;
  background: #fff7e6;
  color: #ad6800;
  font-size: 15px;
  font-weight: 600;
}
.payer-name-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.payer-name-cell .emph { min-width: 0; }
.payer-stats {
  padding: 10px 12px;
  border-radius: 8px;
  background: #f8fafc;
  font-size: 15px;
  line-height: 1.6;
  color: #1e293b;
}
.payer-stats-recent { color: #b45309; font-weight: 650; }
.payer-stats-zero { color: #dc2626; font-weight: 650; }
.review-row {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 12px;
  align-items: baseline;
  font-size: 15px;
  line-height: 1.45;
  color: #334155;
}
.review-row > span { white-space: nowrap; }
.behavior-hints-row { align-items: flex-start; }
.review-row strong { color: #0f172a; font-size: 16px; font-weight: 650; word-break: break-all; }
.review-row strong.cancel-count { color: #b45309; }
.review-row .emph { font-size: 18px; font-weight: 700; }
.review-row .payee-emph { color: #e02020; font-size: 22px; font-weight: 800; }
.amount-row strong { font-size: 26px; font-weight: 700; color: #b45309; letter-spacing: 0.02em; }
.mono { font-family: 'Courier New', monospace; }
.payee-link { color: #1d4ed8; word-break: break-all; }
.review-proof {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  height: 100%;
}
.review-ai {
  min-width: 0;
  min-height: 0;
  overflow: auto;
}
.review-ai :deep(.cashier-ai-analysis) {
  margin-top: 0;
}
.proof-head {
  flex: none;
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 8px;
  font-size: 15px;
  font-weight: 650;
  color: #0f172a;
}
.proof-stage {
  position: relative;
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 0;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  overflow: hidden;
}
.proof-main {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  cursor: zoom-in;
}
.proof-arrow {
  position: absolute;
  top: 50%;
  z-index: 1;
  transform: translateY(-50%);
  width: 40px;
  height: 40px;
  border: none;
  border-radius: 50%;
  background: rgba(15, 23, 42, 0.55);
  color: #fff;
  font-size: 28px;
  line-height: 1;
  cursor: pointer;
}
.proof-arrow.prev { left: 12px; }
.proof-arrow.next { right: 12px; }
.proof-arrow:hover { background: rgba(15, 23, 42, 0.75); }
.proof-thumbs {
  flex: none;
  display: flex;
  gap: 8px;
  margin-top: 10px;
  overflow-x: auto;
}
.proof-thumb {
  flex: 0 0 72px;
  width: 72px;
  height: 72px;
  padding: 0;
  border: 2px solid #e2e8f0;
  border-radius: 8px;
  overflow: hidden;
  background: #f8fafc;
  cursor: pointer;
}
.proof-thumb.active { border-color: #16a34a; }
.proof-thumb img { display: block; width: 100%; height: 100%; object-fit: cover; }
.proof-empty {
  margin: 0;
  padding: 24px;
  text-align: center;
  color: #334155;
  font-size: 15px;
}
.abnormal-box {
  padding: 10px 12px;
  border-radius: 8px;
  background: #fff7e6;
  color: #d46b08;
}
.review-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.review-footer-actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}
.review-tip { display: inline-flex; }
.abnormal-box p { margin: 0 0 4px; font-size: 14px; }
.abnormal-box strong { font-size: 16px; word-break: break-all; }

@media (max-width: 1280px) {
  .review-body.has-ai {
    grid-template-columns: minmax(240px, 320px) minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr) auto;
  }
  .review-body.has-ai .review-info {
    grid-row: 1 / span 2;
  }
  .review-body.has-ai .review-proof {
    grid-column: 2;
    grid-row: 1;
  }
  .review-body.has-ai .review-ai {
    grid-column: 2;
    grid-row: 2;
    max-height: 320px;
  }
}

@media (max-width: 768px) {
  .review-body,
  .review-body.has-ai {
    height: auto;
    min-height: 0;
    grid-template-columns: 1fr;
    gap: 12px;
  }
  .review-proof {
    order: -1;
    height: auto;
  }
  .review-body.has-ai .review-info,
  .review-body.has-ai .review-proof,
  .review-body.has-ai .review-ai {
    grid-column: auto;
    grid-row: auto;
  }
  .review-ai {
    order: 0;
    max-height: none;
  }
  .proof-stage {
    height: 46vh;
    min-height: 220px;
  }
  .review-footer {
    flex-direction: column;
    align-items: stretch;
  }
  .review-footer-actions {
    width: 100%;
    margin-left: 0;
    flex-direction: column;
  }
  .review-footer :deep(.el-button) {
    width: 100%;
    height: 40px;
    margin-left: 0;
  }
  .review-tip {
    display: flex;
    width: 100%;
  }
}
</style>
