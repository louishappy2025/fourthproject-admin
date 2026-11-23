<template>
  <el-dialog
    v-model="visible"
    title="审核支付凭证"
    width="640px"
    append-to-body
    :close-on-click-modal="false"
    destroy-on-close
    @closed="reset"
  >
    <div v-loading="loading" class="review-body">
      <template v-if="order">
        <div v-if="order.matchProofResubmittedAt" class="resubmit-tip">
          已重新提交凭证（{{ order.matchProofResubmittedAt }}）
        </div>
        <div class="review-row"><span>会员 ID</span><strong class="mono">{{ order.payerUserName || '-' }}</strong></div>
        <div class="review-row"><span>付款人</span><strong>{{ order.payerRealName || '-' }}</strong></div>
        <div v-if="order.payerStats" class="payer-stats">
          <div>充值次数 {{ order.payerStats.totalBuyCount }}</div>
          <div>近一个月 {{ order.payerStats.monthBuyCount }} / 今日 {{ order.payerStats.todayBuyCount }}</div>
          <div v-if="order.payerStats.maxBuyAmount != null">最高 {{ formatCnyYuan(order.payerStats.maxBuyAmount) }}</div>
          <div v-if="order.payerStats.avgBuyAmount != null">平均 {{ formatCnyYuan(order.payerStats.avgBuyAmount) }}</div>
        </div>
        <div class="review-row"><span>支付金额</span><strong>¥ {{ formatCnyYuan(order.amount) }}</strong></div>
        <div class="review-row">
          <span>代付单号</span>
          <strong class="mono">{{ order.withdrawOrderNo || '-' }}</strong>
        </div>
        <div v-if="withdrawSourceLabel(order, authStore.tenantId)" class="review-row">
          <span>代付来源</span>
          <strong>{{ withdrawSourceLabel(order, authStore.tenantId) }}</strong>
        </div>
        <div v-if="order.withdrawPaymentMethod" class="review-row"><span>收款方式</span><strong>{{ withdrawPayMethodLabel(order.withdrawPaymentMethod) }}</strong></div>
        <div v-if="order.withdrawAccountName" class="review-row"><span>收款户名</span><strong>{{ order.withdrawAccountName }}</strong></div>
        <div v-if="order.withdrawBankName" class="review-row"><span>收款银行</span><strong>{{ order.withdrawBankName }}</strong></div>
        <div v-if="order.withdrawAccountNo" class="review-row"><span>收款账号</span><strong class="mono">{{ order.withdrawAccountNo }}</strong></div>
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
        <div v-if="order.matchExpireAt" class="review-row"><span>凭证时限</span><strong>{{ order.matchExpireAt }}</strong></div>
        <div v-if="order.matchAbnormalRemark" class="abnormal-box">
          <p>已标记异常{{ order.matchAbnormalAt ? `（${order.matchAbnormalAt}）` : '' }}</p>
          <strong>{{ order.matchAbnormalRemark }}</strong>
        </div>
        <div class="proof-box">
          <p class="proof-label">转账凭证</p>
          <div v-if="proofUrls.length" class="proof-grid">
            <img v-for="url in proofUrls" :key="url" :src="url" alt="转账凭证" class="proof-img" @click="proofViewerRef?.open(proofUrls, url)">
          </div>
          <p v-else class="proof-empty">{{ order.matchProofPath ? '凭证加载失败' : '尚未上传凭证' }}</p>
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
          <el-button @click="visible = false">取消</el-button>
          <el-button v-if="canMarkAbnormal" type="warning" :loading="acting === 'abnormal'" @click="markAbnormal">异常</el-button>
          <el-button v-if="canReject" type="danger" :loading="acting === 'reject'" @click="reject">审核驳回</el-button>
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
import { computed, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { payApi, proofFileNames } from '@/api/pay'
import { cashierBlacklistApi } from '@/api/cashierBlacklist'
import { useAuthStore } from '@/stores/auth'
import { formatCnyYuan } from '@/utils/amountFormat'
import { hasMatchReviewAction, isOrderConcurrentConflict, isHttpLink, withdrawSourceLabel } from '@/utils/order'
import { withdrawPayMethodLabel } from '@/utils/product'
import CashierAbnormalReasonDialog from '@/components/order/CashierAbnormalReasonDialog.vue'
import CashierRejectDialog from '@/components/order/CashierRejectDialog.vue'
import ProofImageViewer from '@/components/order/ProofImageViewer.vue'
import type { CashierUserStats, PayOrder } from '@/types'

const emit = defineEmits<{ success: [] }>()

const authStore = useAuthStore()
const canBlacklistUser = computed(() => authStore.hasPermission('cashier.blacklist.manage'))
const canApprove = computed(() => !!order.value && hasMatchReviewAction(order.value, 'approve'))
const canReject = computed(() => !!order.value && hasMatchReviewAction(order.value, 'reject'))
const canMarkAbnormal = computed(() => !!order.value && hasMatchReviewAction(order.value, 'mark-abnormal'))

const visible = ref(false)
const loading = ref(false)
const blacklisting = ref(false)
const acting = ref<'approve' | 'reject' | 'abnormal' | null>(null)
const order = ref<PayOrder | null>(null)
const proofUrls = ref<string[]>([])
const abnormalReasonDialogRef = ref<InstanceType<typeof CashierAbnormalReasonDialog> | null>(null)
const rejectDialogRef = ref<InstanceType<typeof CashierRejectDialog> | null>(null)
const proofViewerRef = ref<InstanceType<typeof ProofImageViewer> | null>(null)

function revokeProof() {
  proofViewerRef.value?.close()
  for (const url of proofUrls.value) URL.revokeObjectURL(url)
  proofUrls.value = []
}

function reset() {
  order.value = null
  revokeProof()
}

function isImageBlob(blob: unknown): blob is Blob {
  return blob instanceof Blob && blob.size > 0 && blob.type !== 'application/json'
}

async function loadProof(platformOrderNo: string, proofPath?: string | null) {
  revokeProof()
  const names = proofFileNames(proofPath)
  const targets = names.length ? names : [undefined]
  const loaded = await Promise.all(targets.map(async (file) => {
    try {
      const blob = await payApi.getProofImage(platformOrderNo, file)
      if (isImageBlob(blob)) return URL.createObjectURL(blob)
    } catch { /* 单张 404 时继续展示其余凭证 */ }
    return ''
  }))
  proofUrls.value = loaded.filter(Boolean)
}

async function open(platformOrderNo: string, payerStats?: CashierUserStats | null) {
  visible.value = true
  loading.value = true
  reset()
  try {
    const detail = await payApi.getOrderDetail(platformOrderNo)
    order.value = { ...detail, payerStats: detail.payerStats ?? payerStats ?? null }
    if (detail.matchProofPath) await loadProof(platformOrderNo, detail.matchProofPath)
  } catch (err) {
    ElMessage.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || '加载审核信息失败')
    visible.value = false
  } finally {
    loading.value = false
  }
}

async function approve() {
  if (!order.value) return
  try {
    await ElMessageBox.confirm('确认审核通过？代收与对应代付订单将同时标记成功。', '审核通过', {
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
  const input = await rejectDialogRef.value?.prompt()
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
  const payer = order.value?.payerUserName?.trim()
  const platformOrderNo = order.value?.platformOrderNo
  if (!payer || !platformOrderNo || blacklisting.value) return
  let reason = ''
  try {
    const { value } = await ElMessageBox.prompt(
      `确认将付款方「${payer}」加入黑名单？之后该付款方在此商户下无法继续支付。`,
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
  } catch {
    return
  }
  blacklisting.value = true
  try {
    await cashierBlacklistApi.blacklistFromOrder(platformOrderNo, reason || undefined)
    ElMessage.success(`已将 ${payer} 加入黑名单`)
  } finally {
    blacklisting.value = false
  }
}

async function markAbnormal() {
  if (!order.value) return
  const remark = (await abnormalReasonDialogRef.value?.prompt(order.value.matchAbnormalRemark || ''))?.trim() ?? ''
  if (!remark) return
  acting.value = 'abnormal'
  try {
    await payApi.matchAbnormal(order.value.platformOrderNo, remark, order.value.status)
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
.review-body { min-height: 180px; display: flex; flex-direction: column; gap: 10px; }
.resubmit-tip {
  padding: 8px 12px;
  border-radius: 8px;
  background: #fff7e6;
  color: #ad6800;
  font-size: 13px;
  font-weight: 600;
}
.payer-stats {
  padding: 8px 10px;
  border-radius: 8px;
  background: #f8fafc;
  font-size: 13px;
  line-height: 1.55;
  color: #1e293b;
}
.review-row { display: flex; justify-content: space-between; gap: 16px; font-size: 13px; color: #334155; }
.review-row strong { color: #0f172a; text-align: right; word-break: break-all; }
.mono { font-family: 'Courier New', monospace; }
.proof-box { margin-top: 8px; }
.proof-label { margin: 0 0 8px; font-size: 13px; color: #334155; }
.proof-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; }
.proof-img { display: block; width: 100%; height: 180px; object-fit: contain; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; cursor: zoom-in; }
.proof-empty { margin: 0; padding: 24px; text-align: center; color: #334155; background: #f8fafc; border-radius: 8px; }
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
.abnormal-box p { margin: 0 0 4px; font-size: 12px; }
.abnormal-box strong { font-size: 13px; word-break: break-all; }
</style>
