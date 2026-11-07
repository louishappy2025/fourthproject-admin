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
        <div class="review-row"><span>会员 ID</span><strong class="mono">{{ order.payerUserName || '-' }}</strong></div>
        <div class="review-row"><span>付款人</span><strong>{{ order.payerRealName || '-' }}</strong></div>
        <template v-if="order.payerStats">
          <div class="review-row"><span>充值次数</span><strong>{{ order.payerStats.totalBuyCount }}</strong></div>
          <div class="review-row"><span>近一个月买币次数</span><strong>{{ order.payerStats.monthBuyCount }}</strong></div>
          <div class="review-row"><span>今日买币次数</span><strong>{{ order.payerStats.todayBuyCount }}</strong></div>
          <div v-if="order.payerStats.maxBuyAmount != null" class="review-row"><span>历史最高金额</span><strong>{{ formatCnyYuan(order.payerStats.maxBuyAmount) }}</strong></div>
          <div v-if="order.payerStats.avgBuyAmount != null" class="review-row"><span>平均金额</span><strong>{{ formatCnyYuan(order.payerStats.avgBuyAmount) }}</strong></div>
        </template>
        <div class="review-row"><span>支付金额</span><strong>¥ {{ formatCnyYuan(order.amount) }}</strong></div>
        <div class="review-row">
          <span>代付单号</span>
          <strong class="mono">{{ order.withdrawOrderNo || '-' }}</strong>
        </div>
        <template v-if="withdrawOrder">
          <div class="review-row"><span>收款银行</span><strong>{{ withdrawOrder.bankName || '-' }}</strong></div>
          <div class="review-row"><span>收款户名</span><strong>{{ withdrawOrder.accountName || '-' }}</strong></div>
          <div class="review-row"><span>收款卡号</span><strong class="mono">{{ withdrawOrder.accountNo || '-' }}</strong></div>
        </template>
        <div v-if="order.matchExpireAt" class="review-row"><span>凭证时限</span><strong>{{ order.matchExpireAt }}</strong></div>
        <div v-if="order.matchAbnormalRemark" class="abnormal-box">
          <p>已标记异常{{ order.matchAbnormalAt ? `（${order.matchAbnormalAt}）` : '' }}</p>
          <strong>{{ order.matchAbnormalRemark }}</strong>
        </div>
        <div class="proof-box">
          <p class="proof-label">转账凭证</p>
          <img v-if="proofUrl" :src="proofUrl" alt="转账凭证" class="proof-img" @click="preview">
          <p v-else class="proof-empty">{{ order.matchProofPath ? '凭证加载失败' : '尚未上传凭证' }}</p>
        </div>
      </template>
    </div>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="warning" :loading="acting === 'abnormal'" :disabled="!order" @click="markAbnormal">异常</el-button>
      <el-button type="danger" :loading="acting === 'reject'" :disabled="!order" @click="reject">审核驳回</el-button>
      <el-button type="success" :loading="acting === 'approve'" :disabled="!order" @click="approve">审核通过</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { payApi } from '@/api/pay'
import { withdrawApi } from '@/api/withdraw'
import { formatCnyYuan } from '@/utils/amountFormat'
import { isOrderConcurrentConflict } from '@/utils/order'
import type { PayOrder, WithdrawOrder } from '@/types'

const emit = defineEmits<{ success: [] }>()

const visible = ref(false)
const loading = ref(false)
const acting = ref<'approve' | 'reject' | 'abnormal' | null>(null)
const order = ref<PayOrder | null>(null)
const withdrawOrder = ref<WithdrawOrder | null>(null)
const proofUrl = ref('')

function revokeProof() {
  if (proofUrl.value) URL.revokeObjectURL(proofUrl.value)
  proofUrl.value = ''
}

function reset() {
  order.value = null
  withdrawOrder.value = null
  revokeProof()
}

async function loadProof(platformOrderNo: string) {
  revokeProof()
  try {
    const blob = await payApi.getProofImage(platformOrderNo)
    if (blob instanceof Blob && blob.size > 0 && blob.type !== 'application/json') {
      proofUrl.value = URL.createObjectURL(blob)
    }
  } catch { /* 404 时详情仍可审核说明 */ }
}

async function open(platformOrderNo: string) {
  visible.value = true
  loading.value = true
  reset()
  try {
    const detail = await payApi.getOrderDetail(platformOrderNo)
    order.value = detail
    if (detail.withdrawOrderNo) {
      try {
        withdrawOrder.value = await withdrawApi.getOrderDetail(detail.withdrawOrderNo)
      } catch { /* 无代付查看权限时只展示单号 */ }
    }
    if (detail.matchProofPath) await loadProof(platformOrderNo)
  } catch (err) {
    ElMessage.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || '加载审核信息失败')
    visible.value = false
  } finally {
    loading.value = false
  }
}

function preview() {
  if (proofUrl.value) window.open(proofUrl.value, '_blank')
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
  let reason = ''
  try {
    const { value } = await ElMessageBox.prompt(
      '请输入驳回原因。代收单将失败，对应代付单会恢复可撮合。',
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
  acting.value = 'reject'
  try {
    await payApi.matchReject(order.value.platformOrderNo, reason, order.value.status)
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

async function markAbnormal() {
  if (!order.value) return
  let remark = ''
  try {
    const { value } = await ElMessageBox.prompt(
      '异常说明会展示给付款方，请勿填写内部信息。订单仍为待审核，之后仍可通过或驳回。',
      '标记异常',
      {
        inputPlaceholder: '请输入异常说明（不超过 200 字）',
        inputValue: order.value.matchAbnormalRemark || '',
        confirmButtonText: '确认标记',
        cancelButtonText: '取消',
        type: 'warning',
        inputValidator: (v) => {
          const text = v?.trim() ?? ''
          if (!text) return '异常说明不能为空'
          if (text.length > 200) return '异常说明不能超过200个字'
          return true
        },
      },
    )
    remark = value?.trim() ?? ''
  } catch {
    return
  }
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
.review-row { display: flex; justify-content: space-between; gap: 16px; font-size: 13px; color: #64748b; }
.review-row strong { color: #0f172a; text-align: right; word-break: break-all; }
.mono { font-family: 'Courier New', monospace; }
.proof-box { margin-top: 8px; }
.proof-label { margin: 0 0 8px; font-size: 13px; color: #64748b; }
.proof-img { display: block; width: 100%; max-height: 420px; object-fit: contain; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; cursor: zoom-in; }
.proof-empty { margin: 0; padding: 24px; text-align: center; color: #94a3b8; background: #f8fafc; border-radius: 8px; }
.abnormal-box {
  padding: 10px 12px;
  border-radius: 8px;
  background: #fff7e6;
  color: #d46b08;
}
.abnormal-box p { margin: 0 0 4px; font-size: 12px; }
.abnormal-box strong { font-size: 13px; word-break: break-all; }
</style>
