<template>
  <div class="cashier-page">
    <div v-if="bootLoading" class="cashier-shell">
      <div class="state-block">
        <div class="state-icon is-muted">
          <el-icon class="spin" :size="28"><Loading /></el-icon>
        </div>
        <p>正在加载支付信息…</p>
      </div>
    </div>

    <div v-else-if="loadError" class="cashier-shell">
      <div class="state-block">
        <div class="state-icon is-warn">
          <el-icon :size="32"><WarningFilled /></el-icon>
        </div>
        <h2>链接无效</h2>
        <p>{{ loadError }}</p>
      </div>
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

      <div v-else class="cashier-shell">
        <header class="hero" :class="{ compact: isResultPhase }">
          <div class="hero-top">
            <span class="hero-brand">收银台</span>
            <span v-if="session.mchOrderNo" class="hero-order">{{ session.mchOrderNo }}</span>
          </div>
          <template v-if="session.phase === 'input_name'">
            <p class="hero-label">支付金额</p>
            <p class="hero-amount"><small>¥</small>{{ formatCnyYuan(session.amount) }}</p>
          </template>
          <template v-else-if="session.phase === 'matched'">
            <p class="hero-label">需转账金额</p>
            <p class="hero-amount"><small>¥</small>{{ formatCnyYuan(session.transferAmount ?? session.amount) }}</p>
            <div class="timer" :class="{ danger: matchTimedOut, warn: !matchTimedOut }">
              <el-icon :size="14"><Clock /></el-icon>
              <template v-if="!hasMatchDeadline">请尽快完成转账并上传凭证</template>
              <template v-else-if="matchRemainMs > 0">请在 <b>{{ matchCountdown }}</b> 内完成转账</template>
              <template v-else>时间已到，正在确认结果…</template>
            </div>
          </template>
        </header>

        <section v-if="session.phase === 'input_name'" class="panel">
          <template v-if="knownRealName && !useManualName">
            <div class="name-card">
              <p class="name-kicker">将使用以下姓名支付</p>
              <p class="name-value">{{ knownRealName }}</p>
            </div>
            <button class="cta" type="button" :disabled="submitting" @click="submitKnownName">
              {{ submitting ? '提交中…' : '确认支付' }}
            </button>
            <button class="text-link" type="button" @click="useManualName = true">不是我？更换姓名</button>
          </template>
          <template v-else>
            <label class="field-label" for="cashier-real-name">真实姓名</label>
            <input
              id="cashier-real-name"
              v-model="realName"
              class="name-input"
              maxlength="32"
              placeholder="请输入您的真实姓名"
              autocomplete="name"
              @keyup.enter="submitName"
            >
            <button class="cta" type="button" :disabled="submitting" @click="submitName">
              {{ submitting ? '提交中…' : '确认' }}
            </button>
            <button
              v-if="knownRealName"
              class="text-link"
              type="button"
              @click="useManualName = false"
            >返回使用「{{ knownRealName }}」</button>
          </template>
        </section>

        <section v-else-if="session.phase === 'matched'" class="panel">
          <div class="bank-card">
            <div class="bank-head">收款账户</div>
            <div class="bank-row">
              <span>收款银行</span>
              <strong>{{ session.bankName || '-' }}</strong>
            </div>
            <div class="bank-row">
              <span>收款户名</span>
              <button class="copy-val" type="button" @click="copyText(session.accountName || '')">
                <strong>{{ session.accountName || '-' }}</strong>
                <span>复制</span>
              </button>
            </div>
            <div class="bank-row">
              <span>收款卡号</span>
              <button class="copy-val" type="button" @click="copyText(session.accountNo || '')">
                <strong class="card-no">{{ session.accountNo || '-' }}</strong>
                <span>复制</span>
              </button>
            </div>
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

          <p class="upload-title">上传转账凭证</p>
          <div class="upload-grid">
            <button class="upload-tile" type="button" :disabled="uploading || matchTimedOut" @click="pickAlbum">
              <el-icon :size="22"><Picture /></el-icon>
              <span>{{ uploading ? '上传中…' : '选择照片' }}</span>
            </button>
            <button class="upload-tile" type="button" :disabled="uploading || matchTimedOut" @click="pickCamera">
              <el-icon :size="22"><Camera /></el-icon>
              <span>{{ uploading ? '上传中…' : '拍照' }}</span>
            </button>
          </div>
          <p class="hint">请按上方金额精确转账。支持 jpg / png / webp，不超过 5MB</p>
          <button
            class="text-link muted"
            type="button"
            :disabled="matchTimedOut || uploading || cancelling"
            @click="cancelPay"
          >{{ cancelling ? '取消中…' : '取消支付' }}</button>
        </section>

        <section v-else-if="session.phase === 'pending_review'" class="panel state-block">
          <div class="state-icon is-warn">
            <el-icon :size="32"><Clock /></el-icon>
          </div>
          <h2>凭证已提交</h2>
          <p>正在人工核实，请耐心等待<br>请勿关闭本页面</p>
        </section>

        <section v-else-if="session.phase === 'processing'" class="panel state-block">
          <div class="state-icon is-info">
            <el-icon class="spin" :size="30"><Loading /></el-icon>
          </div>
          <h2>正在处理</h2>
          <p>请稍候，不要关闭页面</p>
        </section>

        <section v-else-if="session.phase === 'success'" class="panel state-block">
          <div class="state-icon is-ok">
            <el-icon :size="36"><CircleCheck /></el-icon>
          </div>
          <h2>支付成功</h2>
          <p>感谢您的付款，可返回商户或关闭本页</p>
        </section>

        <section v-else-if="session.phase === 'failed'" class="panel state-block">
          <div class="state-icon is-bad">
            <el-icon :size="36"><CircleClose /></el-icon>
          </div>
          <h2>支付失败</h2>
          <p>请联系客服处理</p>
        </section>

        <section v-else-if="session.phase === 'expired'" class="panel state-block">
          <div class="state-icon is-muted">
            <el-icon :size="32"><WarningFilled /></el-icon>
          </div>
          <h2>链接已过期</h2>
          <p>请返回商户重新发起支付</p>
        </section>

        <section v-else-if="session.phase === 'cancelled'" class="panel state-block">
          <div class="state-icon is-muted">
            <el-icon :size="32"><WarningFilled /></el-icon>
          </div>
          <h2>已取消支付</h2>
          <p>请返回商户重新发起</p>
        </section>

        <section v-else class="panel state-block">
          <div class="state-icon is-muted">
            <el-icon class="spin" :size="28"><Loading /></el-icon>
          </div>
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
import { Camera, CircleCheck, CircleClose, Clock, Loading, Picture, WarningFilled } from '@element-plus/icons-vue'
import { publicApi } from '@/api/public'
import { formatCnyYuan } from '@/utils/amountFormat'
import type { CashierPhase, PublicCashierSession } from '@/types'

const PROOF_MAX_BYTES = 5 * 1024 * 1024
const PROOF_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const RESULT_PHASES: CashierPhase[] = ['pending_review', 'processing', 'success', 'failed', 'expired', 'cancelled']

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
const isResultPhase = computed(() => !!session.value && RESULT_PHASES.includes(session.value.phase))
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

async function copyText(text: string) {
  const value = text.trim()
  if (!value) return
  try {
    await navigator.clipboard.writeText(value)
    ElMessage.success('已复制')
  } catch {
    ElMessage.warning('复制失败，请长按手动复制')
  }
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
  min-height: 100dvh;
  background: #e8eef7;
  display: flex;
  justify-content: center;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Noto Sans SC', sans-serif;
}

.cashier-shell {
  width: 100%;
  max-width: 430px;
  min-height: 100vh;
  min-height: 100dvh;
  margin: 0 auto;
  background: #f4f6fb;
  display: flex;
  flex-direction: column;
}

.hero {
  padding: calc(18px + env(safe-area-inset-top)) 20px 28px;
  background: linear-gradient(160deg, #1d4ed8 0%, #2563eb 52%, #3b82f6 100%);
  color: #fff;
}

.hero.compact {
  padding-bottom: 36px;
}

.hero-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 18px;
}

.hero-brand {
  font-size: 15px;
  font-weight: 650;
  letter-spacing: 0.08em;
}

.hero-order {
  font-size: 11px;
  opacity: 0.78;
  max-width: 58%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hero-label {
  margin: 0;
  font-size: 13px;
  opacity: 0.82;
}

.hero-amount {
  margin: 6px 0 0;
  font-size: 40px;
  font-weight: 720;
  letter-spacing: 0.02em;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}

.hero-amount small {
  margin-right: 4px;
  font-size: 22px;
  font-weight: 600;
}

.timer {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 14px;
  padding: 7px 12px;
  border-radius: 999px;
  font-size: 13px;
  line-height: 1.3;
}

.timer.warn {
  background: rgba(255, 255, 255, 0.16);
}

.timer.danger {
  background: #fef2f2;
  color: #b91c1c;
}

.timer b {
  font-size: 16px;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.04em;
}

.panel {
  flex: 1;
  margin-top: -16px;
  padding: 20px 16px calc(24px + env(safe-area-inset-bottom));
  background: #f4f6fb;
  border-radius: 20px 20px 0 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.name-card,
.bank-card {
  background: #fff;
  border-radius: 16px;
  padding: 16px;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
}

.name-kicker,
.bank-head,
.field-label,
.upload-title {
  margin: 0;
  font-size: 13px;
  color: #64748b;
}

.name-value {
  margin: 8px 0 0;
  font-size: 24px;
  font-weight: 700;
  color: #0f172a;
}

.name-input {
  width: 100%;
  height: 52px;
  border: 1px solid #dbe3ef;
  border-radius: 14px;
  padding: 0 14px;
  font-size: 16px;
  background: #fff;
  box-sizing: border-box;
}

.name-input:focus {
  outline: none;
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
}

.bank-head {
  margin-bottom: 4px;
  font-weight: 600;
}

.bank-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid #f1f5f9;
  font-size: 13px;
  color: #64748b;
}

.bank-row:last-child {
  border-bottom: 0;
  padding-bottom: 2px;
}

.bank-row strong {
  color: #0f172a;
  text-align: right;
  word-break: break-all;
  font-size: 15px;
}

.card-no {
  font-size: 18px;
  letter-spacing: 0.06em;
  font-variant-numeric: tabular-nums;
}

.copy-val {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  border: 0;
  padding: 0;
  background: transparent;
  cursor: pointer;
}

.copy-val span {
  font-size: 11px;
  color: #2563eb;
}

.cta,
.upload-tile {
  border: 0;
  cursor: pointer;
}

.cta {
  width: 100%;
  height: 50px;
  border-radius: 14px;
  background: #2563eb;
  color: #fff;
  font-size: 16px;
  font-weight: 650;
}

.cta:disabled,
.upload-tile:disabled,
.text-link:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.upload-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.upload-tile {
  height: 84px;
  border-radius: 16px;
  background: #fff;
  color: #1e3a8a;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
}

.text-link {
  border: 0;
  background: transparent;
  color: #2563eb;
  font-size: 13px;
  padding: 6px 0;
  cursor: pointer;
}

.text-link.muted {
  color: #94a3b8;
  text-align: center;
}

.hint {
  margin: 0;
  font-size: 12px;
  color: #94a3b8;
  text-align: center;
  line-height: 1.5;
}

.file-input {
  display: none;
}

.state-block {
  align-items: center;
  text-align: center;
  padding-top: 28px;
}

.state-icon {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 8px;
}

.state-icon.is-ok { background: #dcfce7; color: #16a34a; }
.state-icon.is-bad { background: #fee2e2; color: #dc2626; }
.state-icon.is-warn { background: #ffedd5; color: #ea580c; }
.state-icon.is-info { background: #dbeafe; color: #2563eb; }
.state-icon.is-muted { background: #e2e8f0; color: #64748b; }

.state-block h2 {
  margin: 8px 0 0;
  font-size: 22px;
  color: #0f172a;
}

.state-block p {
  margin: 8px 0 0;
  color: #64748b;
  font-size: 14px;
  line-height: 1.6;
}

.pay-iframe {
  width: 100%;
  height: 100vh;
  height: 100dvh;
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
    padding: 28px 12px;
    background: linear-gradient(180deg, #0f172a, #1e3a8a);
  }
  .cashier-shell {
    min-height: auto;
    border-radius: 24px;
    overflow: hidden;
    box-shadow: 0 24px 60px rgba(15, 23, 42, 0.35);
  }
  .hero {
    padding-top: 22px;
  }
  .pay-iframe {
    max-width: 430px;
    height: min(100vh, 820px);
    border-radius: 24px;
  }
}
</style>
