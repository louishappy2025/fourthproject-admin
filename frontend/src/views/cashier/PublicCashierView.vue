<template>
  <div class="cashier-page">
    <div v-if="bootLoading" class="cashier-card state-card">
      <el-icon class="spin" :size="28"><Loading /></el-icon>
      <p>正在加载支付信息…</p>
    </div>

    <div v-else-if="loadError" class="cashier-card state-card">
      <h2>链接无效</h2>
      <p>{{ loadError }}</p>
    </div>

    <template v-else-if="session">
      <iframe
        v-if="session.phase === 'iframe' && session.payUrl"
        class="pay-iframe"
        :src="session.payUrl"
        allow="payment *; fullscreen"
        allowfullscreen
        title="支付页面"
      />

      <div v-else class="cashier-card">
        <header class="cashier-head">
          <p class="cashier-kicker">收银台</p>
          <p v-if="session.mchOrderNo" class="cashier-order">单号 {{ session.mchOrderNo }}</p>
        </header>

        <section v-if="session.phase === 'input_name'" class="cashier-body">
          <p class="amount-label">支付金额</p>
          <p class="amount-value">¥ {{ formatCnyYuan(session.amount) }}</p>
          <template v-if="knownRealName && !useManualName">
            <p class="known-name">确认以「{{ knownRealName }}」身份支付</p>
            <el-button type="primary" size="large" class="full-btn" :loading="submitting" @click="submitKnownName">确认</el-button>
            <el-button text type="primary" class="change-name-btn" @click="useManualName = true">不是我？更换姓名</el-button>
          </template>
          <template v-else>
            <el-input
              v-model="realName"
              maxlength="32"
              placeholder="请输入您的真实姓名"
              size="large"
              @keyup.enter="submitName"
            />
            <el-button type="primary" size="large" class="full-btn" :loading="submitting" @click="submitName">确认</el-button>
            <el-button
              v-if="knownRealName"
              text
              type="primary"
              class="change-name-btn"
              @click="useManualName = false"
            >返回使用「{{ knownRealName }}」</el-button>
          </template>
        </section>

        <section v-else-if="session.phase === 'matched'" class="cashier-body">
          <p class="hint-strong">
            <template v-if="!hasMatchDeadline">请尽快完成转账并上传凭证</template>
            <template v-else-if="matchRemainMs > 0">请在 <strong>{{ matchCountdown }}</strong> 内完成转账并上传凭证</template>
            <template v-else>时间已到，正在确认结果…</template>
          </p>
          <p class="amount-label">需转账金额</p>
          <p class="amount-value">¥ {{ formatCnyYuan(session.transferAmount ?? session.amount) }}</p>
          <div class="bank-box">
            <div class="bank-row"><span>收款银行</span><strong>{{ session.bankName || '-' }}</strong></div>
            <div class="bank-row"><span>收款户名</span><strong>{{ session.accountName || '-' }}</strong></div>
            <div class="bank-row"><span>收款卡号</span><strong class="card-no">{{ session.accountNo || '-' }}</strong></div>
          </div>
          <input
            ref="albumInputRef"
            class="file-input"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/*"
            @change="onFileChange"
          >
          <input
            ref="cameraInputRef"
            class="file-input"
            type="file"
            accept="image/*"
            capture="environment"
            @change="onFileChange"
          >
          <el-button type="primary" size="large" class="full-btn" :loading="uploading" :disabled="matchTimedOut" @click="pickAlbum">选择照片</el-button>
          <el-button size="large" class="full-btn" :loading="uploading" :disabled="matchTimedOut" @click="pickCamera">拍照</el-button>
          <el-button
            text
            type="info"
            class="cancel-pay-btn"
            :loading="cancelling"
            :disabled="matchTimedOut || uploading"
            @click="cancelPay"
          >取消支付</el-button>
          <p class="hint">优先从相册选择转账截图，也可现场拍照。支持 jpg / png / webp，不超过 5MB</p>
        </section>

        <section v-else-if="session.phase === 'pending_review'" class="cashier-body state-card">
          <el-icon :size="36" color="#f59e0b"><Clock /></el-icon>
          <h2>凭证已提交，正在人工核实，请耐心等待</h2>
          <p>请勿关闭本页面</p>
        </section>

        <section v-else-if="session.phase === 'processing'" class="cashier-body state-card">
          <el-icon class="spin" :size="32"><Loading /></el-icon>
          <h2>正在处理</h2>
          <p>请稍候，不要关闭页面</p>
        </section>

        <section v-else-if="session.phase === 'success'" class="cashier-body state-card">
          <el-icon :size="42" color="#16a34a"><CircleCheck /></el-icon>
          <h2>支付成功</h2>
          <p>感谢您的付款，可返回商户或关闭本页</p>
        </section>

        <section v-else-if="session.phase === 'failed'" class="cashier-body state-card">
          <el-icon :size="42" color="#dc2626"><CircleClose /></el-icon>
          <h2>支付失败，请联系客服</h2>
        </section>

        <section v-else-if="session.phase === 'expired'" class="cashier-body state-card">
          <el-icon :size="42" color="#64748b"><WarningFilled /></el-icon>
          <h2>链接已过期</h2>
          <p>请返回商户重新发起支付</p>
        </section>

        <section v-else-if="session.phase === 'cancelled'" class="cashier-body state-card">
          <el-icon :size="42" color="#64748b"><WarningFilled /></el-icon>
          <h2>已取消支付</h2>
          <p>请返回商户重新发起</p>
        </section>

        <section v-else class="cashier-body state-card">
          <el-icon class="spin" :size="28"><Loading /></el-icon>
          <p>正在处理…</p>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { CircleCheck, CircleClose, Clock, Loading, WarningFilled } from '@element-plus/icons-vue'
import { publicApi } from '@/api/public'
import { formatCnyYuan } from '@/utils/amountFormat'
import type { CashierPhase, PublicCashierSession } from '@/types'

const PROOF_MAX_BYTES = 5 * 1024 * 1024
const PROOF_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

const route = useRoute()
const token = computed(() => String(route.params.token || ''))

const bootLoading = ref(true)
const loadError = ref('')
const session = ref<PublicCashierSession | null>(null)
const realName = ref('')
const useManualName = ref(false)
const submitting = ref(false)
const uploading = ref(false)
const cancelling = ref(false)
const albumInputRef = ref<HTMLInputElement | null>(null)
const cameraInputRef = ref<HTMLInputElement | null>(null)
const knownRealName = computed(() => session.value?.knownRealName?.trim() || '')
const nowMs = ref(Date.now())
let pollTimer: ReturnType<typeof setInterval> | null = null
let tickTimer: ReturnType<typeof setInterval> | null = null

function parseDateMs(value?: string | null): number | null {
  if (!value) return null
  const iso = value.includes('T') ? value : value.replace(' ', 'T')
  const parsed = Date.parse(iso)
  if (!Number.isNaN(parsed)) return parsed
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/)
  if (!m) return null
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6])).getTime()
}

const matchExpireMs = computed(() => parseDateMs(session.value?.matchExpireAt))
const hasMatchDeadline = computed(() => matchExpireMs.value != null)
const matchRemainMs = computed(() => {
  if (matchExpireMs.value == null) return 0
  return matchExpireMs.value - nowMs.value
})
const matchTimedOut = computed(() => hasMatchDeadline.value && matchRemainMs.value <= 0)
const matchCountdown = computed(() => {
  const totalSec = Math.max(0, Math.ceil(matchRemainMs.value / 1000))
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
})

function stopPoll() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

function stopTick() {
  if (tickTimer) {
    clearInterval(tickTimer)
    tickTimer = null
  }
}

function startPoll(intervalMs: number) {
  if (pollTimer) return
  pollTimer = setInterval(() => {
    refresh().catch(() => {})
  }, intervalMs)
}

function pollIntervalMs(phase: CashierPhase): number | null {
  if (phase === 'pending_review') return 5000
  if (phase === 'processing') return 3000
  return null
}

function syncMatchedTimers() {
  stopTick()
  nowMs.value = Date.now()
  tickTimer = setInterval(() => {
    nowMs.value = Date.now()
    if (matchTimedOut.value) startPoll(3000)
  }, 1000)
  if (matchTimedOut.value) startPoll(3000)
}

function applySession(next: PublicCashierSession) {
  session.value = next
  stopPoll()
  stopTick()
  if (next.phase === 'matched') {
    syncMatchedTimers()
    return
  }
  const interval = pollIntervalMs(next.phase)
  if (interval) startPoll(interval)
}

function axiosMessage(err: unknown, fallback: string): string {
  const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
  return typeof msg === 'string' && msg.trim() ? msg.trim() : fallback
}

async function refresh() {
  const data = await publicApi.getCashier(token.value)
  applySession(data)
}

async function boot() {
  if (!token.value) {
    loadError.value = '收银台链接无效或已过期'
    bootLoading.value = false
    return
  }
  bootLoading.value = true
  loadError.value = ''
  try {
    await refresh()
  } catch (err) {
    loadError.value = axiosMessage(err, '收银台链接无效或已过期')
  } finally {
    bootLoading.value = false
  }
}

async function startWithName(name?: string) {
  submitting.value = true
  try {
    const data = await publicApi.startCashier(token.value, name)
    applySession(data)
  } catch (err) {
    ElMessage.error(axiosMessage(err, '提交失败，请重试'))
  } finally {
    submitting.value = false
  }
}

function submitKnownName() {
  void startWithName()
}

function submitName() {
  const name = realName.value.trim()
  if (!name) {
    ElMessage.warning('请输入您的真实姓名')
    return
  }
  void startWithName(name)
}

async function cancelPay() {
  try {
    await ElMessageBox.confirm('确认取消本次支付？取消后需返回商户重新发起。', '取消支付', {
      type: 'warning',
      confirmButtonText: '确认取消',
      cancelButtonText: '继续支付',
    })
  } catch {
    return
  }
  cancelling.value = true
  try {
    const res = await publicApi.cancelCashier(token.value)
    const phase = (res?.phase || 'cancelled') as CashierPhase
    applySession({ ...(session.value as PublicCashierSession), phase })
  } catch (err) {
    ElMessage.error(axiosMessage(err, '取消失败，请刷新页面'))
    refresh().catch(() => {})
  } finally {
    cancelling.value = false
  }
}

function pickAlbum() {
  albumInputRef.value?.click()
}

function pickCamera() {
  cameraInputRef.value?.click()
}

async function onFileChange(ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (!PROOF_TYPES.has(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
    ElMessage.warning('仅支持 jpg、png、webp 格式的图片')
    return
  }
  if (file.size > PROOF_MAX_BYTES) {
    ElMessage.warning('凭证图片大小不能超过 5MB')
    return
  }
  uploading.value = true
  try {
    const res = await publicApi.uploadCashierProof(token.value, file)
    if (res?.phase) {
      applySession({ ...(session.value as PublicCashierSession), phase: res.phase as CashierPhase })
    }
    await refresh()
  } catch (err) {
    ElMessage.error(axiosMessage(err, '上传失败，请重试'))
  } finally {
    uploading.value = false
  }
}

onMounted(boot)
onBeforeUnmount(() => {
  stopPoll()
  stopTick()
})
</script>

<style scoped>
.cashier-page {
  min-height: 100vh;
  background: #0f172a;
  display: flex;
  justify-content: center;
  align-items: stretch;
  padding: 0;
}

.cashier-card {
  width: 100%;
  max-width: 480px;
  min-height: 100vh;
  margin: 0 auto;
  background: #fff;
  padding: 28px 20px 40px;
  box-sizing: border-box;
}

.cashier-head {
  margin-bottom: 24px;
}

.cashier-kicker {
  margin: 0;
  font-size: 13px;
  color: #64748b;
  letter-spacing: 0.08em;
}

.cashier-order {
  margin: 6px 0 0;
  font-size: 12px;
  color: #94a3b8;
  word-break: break-all;
}

.cashier-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.amount-label {
  margin: 0;
  font-size: 14px;
  color: #64748b;
}

.amount-value {
  margin: 0;
  font-size: 36px;
  font-weight: 700;
  color: #0f172a;
  letter-spacing: 0.02em;
}

.known-name {
  margin: 4px 0 0;
  font-size: 18px;
  font-weight: 600;
  color: #0f172a;
  line-height: 1.5;
}

.change-name-btn {
  height: auto;
  padding: 0;
  font-size: 13px;
}

.cancel-pay-btn {
  height: auto;
  padding: 4px 0;
  font-size: 14px;
  color: #64748b;
}

.hint-strong {
  margin: 0;
  padding: 10px 12px;
  border-radius: 10px;
  background: #fff7ed;
  color: #c2410c;
  font-size: 14px;
  line-height: 1.5;
}

.hint-strong strong {
  font-size: 20px;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.04em;
}

.hint {
  margin: 0;
  font-size: 12px;
  color: #94a3b8;
  text-align: center;
}

.bank-box {
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 8px 14px;
}

.bank-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid #f1f5f9;
  font-size: 14px;
  color: #64748b;
}

.bank-row:last-child {
  border-bottom: 0;
}

.bank-row strong {
  color: #0f172a;
  text-align: right;
  word-break: break-all;
}

.card-no {
  font-size: 20px;
  letter-spacing: 0.04em;
}

.full-btn {
  width: 100%;
  height: 48px;
  font-size: 16px;
}

.file-input {
  display: none;
}

.state-card {
  align-items: center;
  text-align: center;
  padding-top: 48px;
}

.state-card h2 {
  margin: 8px 0 0;
  font-size: 20px;
  color: #0f172a;
}

.state-card p {
  margin: 8px 0 0;
  color: #64748b;
  font-size: 14px;
}

.pay-iframe {
  width: 100%;
  height: 100vh;
  border: 0;
  background: #fff;
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

@media (min-width: 520px) {
  .cashier-page {
    align-items: center;
    padding: 24px 12px;
    background: linear-gradient(180deg, #0f172a, #1e293b);
  }
  .cashier-card {
    min-height: auto;
    border-radius: 16px;
    box-shadow: 0 16px 40px rgba(15, 23, 42, 0.28);
  }
  .pay-iframe {
    max-width: 480px;
    height: min(100vh, 820px);
    border-radius: 16px;
  }
}
</style>
