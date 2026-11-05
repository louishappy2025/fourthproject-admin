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
      <div class="cashier-shell" :class="{ 'has-footer': showFooter }">
        <section v-if="showIframePay" class="page-body page-iframe">
          <iframe
            class="pay-iframe"
            :src="session.payUrl || ''"
            allow="payment *; fullscreen"
            allowfullscreen
            title="支付页面"
          />
        </section>

        <section v-else-if="session.phase === 'input_name'" class="page-body">
          <p class="amount">{{ formatCnyYuan(session.amount) }}</p>
          <p v-if="displayOrderNo" class="order-line">
            订单号 {{ displayOrderNo }}
            <button type="button" class="copy-link" @click="copyText(displayOrderNo)">复制</button>
          </p>
          <div v-if="userStats" class="stats-card">
            <div class="stats-row"><span>充值次数</span><strong>{{ userStats.totalBuyCount }}</strong></div>
            <div class="stats-row"><span>近一个月买币次数</span><strong>{{ userStats.monthBuyCount }}</strong></div>
            <div class="stats-row"><span>今日买币次数</span><strong>{{ userStats.todayBuyCount }}</strong></div>
            <div v-if="userStats.maxBuyAmount != null" class="stats-row"><span>历史最高金额</span><strong>{{ formatCnyYuan(userStats.maxBuyAmount) }}</strong></div>
            <div v-if="userStats.avgBuyAmount != null" class="stats-row"><span>平均金额</span><strong>{{ formatCnyYuan(userStats.avgBuyAmount) }}</strong></div>
          </div>
          <div class="name-panel">
            <template v-if="knownRealName && !useManualName">
              <p class="field-label">确认以「{{ knownRealName }}」身份支付</p>
              <p class="name-value">{{ knownRealName }}</p>
              <button class="cta" type="button" :disabled="submitting" @click="submitKnownName">
                {{ submitting ? '提交中…' : '确认' }}
              </button>
              <button class="text-link" type="button" @click="useManualName = true">不是我？更换姓名</button>
            </template>
            <template v-else>
              <label class="field-label" for="cashier-real-name">请输入真实姓名</label>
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
          </div>
        </section>

        <section v-else-if="session.phase === 'matched'" class="page-body page-pay">
          <p class="amount">{{ formatCnyYuan(payAmount) }}</p>
          <p class="order-line">
            订单号 {{ displayOrderNo || '-' }}
            <button
              v-if="displayOrderNo"
              type="button"
              class="copy-link"
              @click="copyText(displayOrderNo)"
            >复制</button>
          </p>
          <div v-if="userStats" class="stats-card">
            <div class="stats-row"><span>充值次数</span><strong>{{ userStats.totalBuyCount }}</strong></div>
            <div class="stats-row"><span>近一个月买币次数</span><strong>{{ userStats.monthBuyCount }}</strong></div>
            <div class="stats-row"><span>今日买币次数</span><strong>{{ userStats.todayBuyCount }}</strong></div>
            <div v-if="userStats.maxBuyAmount != null" class="stats-row"><span>历史最高金额</span><strong>{{ formatCnyYuan(userStats.maxBuyAmount) }}</strong></div>
            <div v-if="userStats.avgBuyAmount != null" class="stats-row"><span>平均金额</span><strong>{{ formatCnyYuan(userStats.avgBuyAmount) }}</strong></div>
          </div>

          <div class="rules">
            <p>1.付款完成后，请及时截图付款明细并上传截图。</p>
            <p>2.请在拉单成功后尽快完成付款。</p>
            <p>3.重复支付，修改金额，超时支付将不予退款或补款。</p>
            <p>4.已支付，取消订单不予退款或补款。</p>
            <p>5.禁止充话费</p>
          </div>

          <div class="info-card">
            <div class="step-title"><span class="step-no">1</span>付款信息</div>
            <div class="kv">
              <span>收款姓名</span>
              <button type="button" class="copy-val" @click="copyText(session.accountName || '')">
                <strong>{{ session.accountName || '-' }}</strong><em>复制</em>
              </button>
            </div>
            <div class="kv">
              <span>收款账户</span>
              <button type="button" class="copy-val" @click="copyText(session.accountNo || '')">
                <strong class="card-no">{{ session.accountNo || '-' }}</strong><em>复制</em>
              </button>
            </div>
            <div class="kv">
              <span>收款银行</span>
              <button type="button" class="copy-val" @click="copyText(session.bankName || '')">
                <strong>{{ session.bankName || '-' }}</strong><em>复制</em>
              </button>
            </div>
            <div class="kv">
              <span>订单金额</span>
              <button type="button" class="copy-val" @click="copyText(String(payAmount))">
                <strong>{{ formatCnyYuan(payAmount) }}</strong><em>复制</em>
              </button>
            </div>
            <p class="pay-tip">请按金额精确转账，否则可能无法到账</p>
          </div>

          <div class="info-card upload-card">
            <div class="step-title"><span class="step-no">2</span>付款成功后，截图明细，点击上传截图</div>
            <button class="upload-box" :class="{ 'has-preview': !!proofPreviewUrl }" type="button" :disabled="uploading || matchTimedOut" @click="pickAlbum">
              <img v-if="proofPreviewUrl" :src="proofPreviewUrl" class="upload-preview" alt="付款截图">
              <template v-else>
                <el-icon :size="22"><Upload /></el-icon>
                <span>{{ uploading ? '上传中…' : '点击上传付款截图' }}</span>
              </template>
            </button>
            <p v-if="proofPreviewUrl" class="reupload-hint">点击图片可重新上传覆盖</p>
          </div>
        </section>

        <section v-else-if="showPayLink" class="page-body page-pay">
          <p class="amount">{{ formatCnyYuan(payAmount) }}</p>
          <p class="order-line">
            订单号 {{ displayOrderNo || '-' }}
            <button
              v-if="displayOrderNo"
              type="button"
              class="copy-link"
              @click="copyText(displayOrderNo)"
            >复制</button>
          </p>
          <div v-if="userStats" class="stats-card">
            <div class="stats-row"><span>充值次数</span><strong>{{ userStats.totalBuyCount }}</strong></div>
            <div class="stats-row"><span>近一个月买币次数</span><strong>{{ userStats.monthBuyCount }}</strong></div>
            <div class="stats-row"><span>今日买币次数</span><strong>{{ userStats.todayBuyCount }}</strong></div>
            <div v-if="userStats.maxBuyAmount != null" class="stats-row"><span>历史最高金额</span><strong>{{ formatCnyYuan(userStats.maxBuyAmount) }}</strong></div>
            <div v-if="userStats.avgBuyAmount != null" class="stats-row"><span>平均金额</span><strong>{{ formatCnyYuan(userStats.avgBuyAmount) }}</strong></div>
          </div>
          <div class="name-panel">
            <p class="field-label">请点击下方按钮完成支付</p>
            <a
              class="cta"
              :class="{ 'is-disabled': !session.payUrl }"
              :href="session.payUrl || undefined"
              target="_blank"
              rel="noopener noreferrer"
              @click="onPayLinkClick"
            >立即支付</a>
            <p class="pay-tip">支付完成后请返回本页上传付款截图，否则可能无法到账</p>
          </div>
          <div class="info-card upload-card">
            <div class="step-title"><span class="step-no">2</span>付款成功后，截图明细，点击上传截图</div>
            <button class="upload-box" :class="{ 'has-preview': showProofEcho }" type="button" :disabled="uploading" @click="pickAlbum">
              <img v-if="proofPreviewUrl" :src="proofPreviewUrl" class="upload-preview" alt="付款截图">
              <template v-else>
                <el-icon :size="22"><Upload /></el-icon>
                <span>{{ payLinkUploadLabel }}</span>
              </template>
            </button>
            <p v-if="showProofEcho" class="reupload-hint">点击可重新上传覆盖</p>
          </div>
        </section>

        <section v-else-if="session.phase === 'pending_review'" class="page-body state-block">
          <div class="state-icon is-warn"><el-icon :size="32"><Clock /></el-icon></div>
          <h2>凭证已提交</h2>
          <p>正在人工核实，请耐心等待<br>请勿关闭本页面</p>
          <img v-if="proofPreviewUrl" :src="proofPreviewUrl" class="proof-echo" alt="已上传凭证">
        </section>

        <section v-else-if="session.phase === 'processing'" class="page-body state-block">
          <div class="state-icon is-info"><el-icon class="spin" :size="30"><Loading /></el-icon></div>
          <h2>正在处理</h2>
          <p>请稍候，不要关闭页面</p>
        </section>

        <section v-else-if="session.phase === 'success'" class="page-body state-block">
          <div class="state-icon is-ok"><el-icon :size="36"><CircleCheck /></el-icon></div>
          <h2>支付成功</h2>
          <p>感谢您的付款，可返回商户或关闭本页</p>
        </section>

        <section v-else-if="session.phase === 'failed'" class="page-body state-block">
          <div class="state-icon is-bad"><el-icon :size="36"><CircleClose /></el-icon></div>
          <h2>支付失败</h2>
          <p>请联系客服处理</p>
        </section>

        <section v-else-if="session.phase === 'expired'" class="page-body state-block">
          <div class="state-icon is-muted"><el-icon :size="32"><WarningFilled /></el-icon></div>
          <h2>链接已过期</h2>
          <p>请返回商户重新发起支付</p>
        </section>

        <section v-else-if="session.phase === 'cancelled'" class="page-body state-block">
          <div class="state-icon is-muted"><el-icon :size="32"><WarningFilled /></el-icon></div>
          <h2>已取消支付</h2>
          <p>请返回商户重新发起</p>
        </section>

        <section v-else class="page-body state-block">
          <div class="state-icon is-muted"><el-icon class="spin" :size="28"><Loading /></el-icon></div>
          <p>正在处理…</p>
        </section>

        <div v-if="showFooter" class="pay-dock">
          <div v-if="showIframePay && showProofEcho" class="proof-strip" @click="pickAlbum">
            <img v-if="proofPreviewUrl" :src="proofPreviewUrl" class="proof-echo-sm" alt="已上传凭证">
            <p>{{ proofPreviewUrl ? '已上传付款截图，点击可重新上传覆盖' : '已上传付款截图，可重新上传覆盖' }}</p>
          </div>
          <div v-if="session.phase === 'matched' || showIframePay || showPayLink" class="fast-bar">
            <div class="fast-badge">传</div>
            <p>
              已付款？上传付款截图后，资金方可到账！
              <br>
              请在规定时间内前完成上传，避免到账延迟。
            </p>
            <div class="fast-actions">
              <span v-if="hasMatchDeadline && matchRemainMs > 0" class="fast-count">{{ matchCountdown }}</span>
              <span v-else-if="matchTimedOut" class="fast-count">00:00</span>
              <button type="button" :disabled="uploading || (session.phase === 'matched' && matchTimedOut)" @click="pickAlbum">{{ showProofEcho && (showIframePay || showPayLink) ? '重新上传' : '立即上传图片' }}</button>
            </div>
          </div>
          <footer class="foot-bar">
            <button type="button" class="foot-cancel" :disabled="!canCancel" @click="cancelPay">
              {{ cancelling ? '取消中…' : '取消订单' }}
            </button>
            <button type="button" class="foot-ok" :disabled="!canUpload" @click="onPaidUpload">
              {{ uploading ? '上传中…' : '我已付款，上传截图快速到账' }}
            </button>
          </footer>
        </div>

        <input
          ref="albumInputRef"
          class="file-input"
          type="file"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          @change="onFileChange"
        >

        <div v-if="showIntro" class="overlay overlay-intro">
          <div class="intro-dialog" role="dialog" aria-label="付款说明">
            <div class="intro-banner">
              <strong>重要提示</strong>
              <p>付款后，请上传转账截图（账单），否则无法到账！</p>
              <p>转账截图（账单）示例如下</p>
            </div>
            <img class="intro-sample" src="/cashier/proof-example.png" alt="转账截图示例">
            <button type="button" class="intro-ok" @click="dismissIntro">我已知晓</button>
          </div>
        </div>

        <div v-if="showRemind" class="overlay overlay-remind">
          <div class="remind-card">
            <h3>付款完成了吗？请上传付款截图核实到账</h3>
            <p>已付款请立即上传付款截图，未上传可能无法到账</p>
            <div class="remind-actions">
              <button type="button" class="remind-no" @click="showRemind = false">还未付款</button>
              <button type="button" class="remind-yes" @click="confirmPaidUpload">上传付款截图</button>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { CircleCheck, CircleClose, Clock, Loading, Upload, WarningFilled } from '@element-plus/icons-vue'
import { publicApi } from '@/api/public'
import { formatCnyYuan } from '@/utils/amountFormat'
import type { CashierPhase, CashierUserStats, PublicCashierSession } from '@/types'

const PROOF_MAX_BYTES = 5 * 1024 * 1024
const PROOF_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const PAY_PHASES: CashierPhase[] = ['input_name', 'matched', 'pay_link', 'iframe']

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
const showIntro = ref(false)
const showRemind = ref(false)
const albumInputRef = ref<HTMLInputElement | null>(null)
const proofPreviewUrl = ref('')
const knownRealName = computed(() => session.value?.knownRealName?.trim() || '')
const showPayLink = computed(() => {
  const s = session.value
  if (!s) return false
  return s.phase === 'pay_link' || (s.phase === 'iframe' && s.channelType === 'native')
})
const showIframePay = computed(() => {
  const s = session.value
  return !!s && s.phase === 'iframe' && !!s.payUrl && s.channelType !== 'native'
})
const displayOrderNo = computed(() => {
  const s = session.value
  return (s?.mchOrderNo || s?.platformOrderNo || s?.orderNo || '').trim()
})
const payAmount = computed(() => session.value?.transferAmount ?? session.value?.amount ?? 0)
function readStatNumber(raw: Record<string, unknown>, camel: string, snake: string): number | null {
  const value = raw[camel] ?? raw[snake]
  if (value == null || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function normalizeUserStats(raw: unknown): CashierUserStats | null {
  if (raw == null || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  return {
    totalBuyCount: readStatNumber(o, 'totalBuyCount', 'total_buy_count') ?? 0,
    monthBuyCount: readStatNumber(o, 'monthBuyCount', 'month_buy_count') ?? 0,
    todayBuyCount: readStatNumber(o, 'todayBuyCount', 'today_buy_count') ?? 0,
    maxBuyAmount: readStatNumber(o, 'maxBuyAmount', 'max_buy_amount'),
    avgBuyAmount: readStatNumber(o, 'avgBuyAmount', 'avg_buy_amount'),
  }
}

const userStats = computed(() => {
  const s = session.value as (PublicCashierSession & { user_stats?: unknown }) | null
  return normalizeUserStats(s?.userStats ?? s?.user_stats ?? null)
})
const proofUploaded = computed(() => session.value?.proofUploaded === true)
const showProofEcho = computed(() => !!proofPreviewUrl.value || proofUploaded.value)
const payLinkUploadLabel = computed(() => {
  if (uploading.value) return '上传中…'
  if (proofUploaded.value && !proofPreviewUrl.value) return '已上传，点击可重新上传'
  return '点击上传付款截图'
})
const showFooter = computed(() => {
  if (showPayLink.value || showIframePay.value) return true
  return !!session.value && PAY_PHASES.includes(session.value.phase)
})
const canCancel = computed(() => {
  if (cancelling.value || uploading.value) return false
  if (showPayLink.value || showIframePay.value) return true
  return session.value?.phase === 'matched'
})
const canUpload = computed(() => {
  if (uploading.value) return false
  if (showPayLink.value || showIframePay.value) return true
  return session.value?.phase === 'matched' && !matchTimedOut.value
})
const nowMs = ref(Date.now())
let pollTimer: ReturnType<typeof setInterval> | null = null
let tickTimer: ReturnType<typeof setInterval> | null = null
let remindTimer: ReturnType<typeof setInterval> | null = null

function introStorageKey() {
  return `cashier-intro-${token.value}`
}

function maybeShowIntro() {
  const phase = session.value?.phase
  if (!phase || (!PAY_PHASES.includes(phase) && !showPayLink.value && !showIframePay.value)) {
    showIntro.value = false
    return
  }
  showIntro.value = sessionStorage.getItem(introStorageKey()) !== '1'
}

function dismissIntro() {
  sessionStorage.setItem(introStorageKey(), '1')
  showIntro.value = false
}

function parseDateMs(value?: string | null): number | null {
  if (!value) return null
  const iso = value.includes('T') ? value.trim() : value.trim().replace(' ', 'T')
  if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(iso)) {
    const parsed = Date.parse(iso)
    return Number.isNaN(parsed) ? null : parsed
  }
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})/)
  if (!m) return null
  // 接口时间为东八区；拦截器会去掉时区，按本地时区解析会多/少几小时
  return Date.UTC(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]) - 8,
    Number(m[5]),
    Number(m[6]),
  )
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

function stopRemind() {
  if (remindTimer) {
    clearInterval(remindTimer)
    remindTimer = null
  }
}

function startPoll(intervalMs: number) {
  if (pollTimer) return
  pollTimer = setInterval(() => {
    refresh().catch(() => {})
  }, intervalMs)
}

function startRemind() {
  stopRemind()
  remindTimer = setInterval(() => {
    if (session.value?.phase !== 'matched' || showIntro.value || matchTimedOut.value || uploading.value) return
    showRemind.value = true
  }, 60_000)
}

function pollIntervalMs(phase: CashierPhase): number | null {
  if (phase === 'pending_review') return 5000
  if (phase === 'processing' || phase === 'iframe' || phase === 'pay_link') return 3000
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
  const prev = session.value
  session.value = {
    ...prev,
    ...next,
    mchOrderNo: next.mchOrderNo || prev?.mchOrderNo || '',
    platformOrderNo: next.platformOrderNo || prev?.platformOrderNo,
    orderNo: next.orderNo || prev?.orderNo,
    userStats: next.userStats === undefined ? prev?.userStats : next.userStats,
    proofUploaded: next.proofUploaded === true,
  }
  stopPoll()
  stopTick()
  maybeShowIntro()
  if (next.phase !== 'matched') showRemind.value = false
  if (next.phase === 'matched') {
    syncMatchedTimers()
    return
  }
  const interval = pollIntervalMs(next.phase)
  if (interval) startPoll(interval)
}

watch(
  () => [session.value?.phase, showIntro.value] as const,
  ([phase, intro]) => {
    if (phase === 'matched' && !intro) startRemind()
    else stopRemind()
  },
)

function axiosMessage(err: unknown, fallback: string): string {
  const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
  return typeof msg === 'string' && msg.trim() ? msg.trim() : fallback
}

function httpStatus(err: unknown): number | undefined {
  return (err as { response?: { status?: number } })?.response?.status
}

async function handleStartError(err: unknown) {
  const status = httpStatus(err)
  const msg = axiosMessage(err, '提交失败，请重试')
  if (status === 409 && msg.includes('正在进行中')) {
    await refresh().catch(() => {})
    return
  }
  if (status === 400 && (msg.includes('已过期') || msg.includes('无效'))) {
    loadError.value = msg
    return
  }
  ElMessage.error(msg)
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

function onPaidUpload() {
  if (session.value?.phase !== 'matched' && !showPayLink.value && !showIframePay.value) {
    ElMessage.warning('请先填写真实姓名')
    return
  }
  pickAlbum()
}

function onPayLinkClick(ev: MouseEvent) {
  const url = session.value?.payUrl?.trim()
  if (!url) {
    ev.preventDefault()
    ElMessage.warning('支付链接无效，请刷新页面')
  }
}

function confirmPaidUpload() {
  showRemind.value = false
  pickAlbum()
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

async function startWithName(name?: string): Promise<boolean> {
  submitting.value = true
  try {
    const data = await publicApi.startCashier(token.value, name)
    applySession(data)
    return true
  } catch (err) {
    await handleStartError(err)
    return false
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
    await ElMessageBox.confirm('确认取消本次支付？取消后需返回商户重新发起。', '取消订单', {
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

function setProofPreview(file: File) {
  if (proofPreviewUrl.value) URL.revokeObjectURL(proofPreviewUrl.value)
  proofPreviewUrl.value = URL.createObjectURL(file)
}

function clearProofPreview() {
  if (proofPreviewUrl.value) URL.revokeObjectURL(proofPreviewUrl.value)
  proofPreviewUrl.value = ''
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
  showRemind.value = false
  setProofPreview(file)
  try {
    const res = await publicApi.uploadCashierProof(token.value, file)
    if (res?.phase) {
      applySession({ ...(session.value as PublicCashierSession), phase: res.phase as CashierPhase })
    }
    await refresh()
  } catch (err) {
    if (!proofUploaded.value) clearProofPreview()
    ElMessage.error(axiosMessage(err, '上传失败，请重试'))
  } finally {
    uploading.value = false
  }
}

onMounted(boot)
onBeforeUnmount(() => {
  stopPoll()
  stopTick()
  stopRemind()
  clearProofPreview()
})
</script>

<style scoped>
.cashier-page {
  min-height: 100vh;
  min-height: 100dvh;
  background: #f2f3f5;
  display: flex;
  justify-content: center;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Noto Sans SC', sans-serif;
  color: #111;
}

.cashier-shell {
  position: relative;
  width: 100%;
  max-width: 430px;
  height: 100vh;
  height: 100dvh;
  margin: 0 auto;
  background: #f2f3f5;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.page-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: calc(6px + env(safe-area-inset-top)) 12px 8px;
}

.page-pay {
  display: flex;
  flex-direction: column;
}

.page-iframe {
  flex: 1;
  min-height: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.amount {
  margin: 2px 0 2px;
  text-align: center;
  font-size: 28px;
  font-weight: 720;
  font-variant-numeric: tabular-nums;
}

.order-line {
  margin: 0 0 8px;
  text-align: center;
  font-size: 12px;
  color: #8a8f99;
  word-break: break-all;
}

.stats-card {
  background: #fff;
  border-radius: 12px;
  padding: 4px 14px;
  margin: 0 0 12px;
}

.stats-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid #f5f5f5;
  font-size: 14px;
  color: #8a8f99;
}

.stats-row:last-child { border-bottom: 0; }

.stats-row strong {
  color: #111;
  font-weight: 650;
}

.copy-link,
.copy-val,
.cta,
.text-link,
.foot-cancel,
.foot-ok,
.intro-ok,
.remind-no,
.remind-yes,
.upload-box,
.fast-bar button {
  border: 0;
  cursor: pointer;
  background: transparent;
}

.copy-link {
  margin-left: 6px;
  color: #1677ff;
  font-size: 12px;
}

.rules {
  background: #fff1f0;
  border: 1px solid #ffccc7;
  border-radius: 8px;
  padding: 6px 10px;
  color: #cf1322;
  font-size: 11px;
  line-height: 1.45;
  margin-bottom: 8px;
  flex-shrink: 0;
}

.rules p { margin: 0; }

.info-card,
.name-panel {
  background: #fff;
  border-radius: 12px;
  padding: 8px 12px;
  margin-bottom: 8px;
}

.page-pay .info-card {
  flex-shrink: 0;
}

.page-pay .upload-card {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  margin-bottom: 0;
}

.name-panel {
  padding: 14px;
}

.step-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 650;
  margin-bottom: 4px;
}

.step-no {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #52c41a;
  color: #fff;
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.kv {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 7px 0;
  border-bottom: 1px solid #f5f5f5;
  font-size: 13px;
  color: #8a8f99;
}

.kv:last-of-type { border-bottom: 0; }

.kv strong {
  color: #111;
  text-align: right;
  word-break: break-all;
}

.card-no {
  font-size: 15px;
  letter-spacing: 0.03em;
  font-variant-numeric: tabular-nums;
}

.copy-val {
  display: flex;
  align-items: center;
  gap: 6px;
}

.copy-val em {
  font-style: normal;
  flex-shrink: 0;
  font-size: 12px;
  color: #1677ff;
}

.cta {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 46px;
  margin-top: 8px;
  border-radius: 8px;
  background: #1677ff;
  color: #fff;
  font-size: 16px;
  font-weight: 650;
  text-decoration: none;
  box-sizing: border-box;
}

.cta:disabled,
.cta.is-disabled,
.foot-ok:disabled,
.foot-cancel:disabled,
.upload-box:disabled,
.fast-bar button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  pointer-events: none;
}

.pay-tip {
  margin: 6px 0 0;
  padding: 5px 8px;
  text-align: center;
  color: #cf1322;
  font-size: 11px;
  background: #fff1f0;
  border-radius: 6px;
}

.upload-box {
  width: 100%;
  flex: 1 1 auto;
  min-height: 52px;
  max-height: 88px;
  border: 1px dashed #91caff;
  border-radius: 10px;
  background: #f7fbff;
  color: #1677ff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 13px;
}

.upload-box.has-preview {
  max-height: 180px;
  padding: 6px;
}

.upload-preview {
  width: 100%;
  max-height: 168px;
  object-fit: contain;
}

.proof-echo {
  display: block;
  width: min(100%, 280px);
  max-height: 280px;
  margin: 16px auto 0;
  object-fit: contain;
  border-radius: 8px;
  background: #fff;
}

.reupload-hint {
  margin: 6px 0 0;
  text-align: center;
  font-size: 11px;
  color: #8a8f99;
}

.proof-strip {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  padding: 8px;
  background: #f6ffed;
  border: 1px solid #b7eb8f;
  border-radius: 10px;
  cursor: pointer;
}

.proof-echo-sm {
  width: 48px;
  height: 48px;
  object-fit: cover;
  border-radius: 6px;
  background: #fff;
  flex-shrink: 0;
}

.proof-strip p {
  flex: 1;
  margin: 0;
  font-size: 12px;
  color: #389e0d;
  line-height: 1.4;
}

.pay-dock {
  flex-shrink: 0;
  padding: 8px 12px calc(8px + env(safe-area-inset-bottom));
  background: #fff;
  box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.06);
}

.fast-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #fff7e6;
  border: 1px solid #ffd591;
  border-radius: 10px;
  padding: 8px;
  margin-bottom: 8px;
}

.fast-badge {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: #fa8c16;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
}

.fast-bar p {
  flex: 1;
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  font-family: 'Heiti SC', 'STHeiti', 'SimHei', 'PingFang SC', 'Noto Sans SC', sans-serif;
  color: #ad4e00;
  line-height: 1.4;
}

.fast-actions {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 88px;
}

.fast-count {
  font-size: 16px;
  font-weight: 800;
  color: #fa541c;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  letter-spacing: 0.04em;
}

.fast-bar button {
  background: #fa8c16;
  color: #fff;
  border-radius: 8px;
  padding: 7px 10px;
  font-size: 12px;
  font-weight: 650;
}

.field-label {
  display: block;
  margin-bottom: 8px;
  font-size: 13px;
  color: #8a8f99;
}

.name-value {
  margin: 0 0 12px;
  font-size: 22px;
  font-weight: 700;
}

.name-input {
  width: 100%;
  height: 48px;
  border: 1px solid #d9d9d9;
  border-radius: 8px;
  padding: 0 12px;
  font-size: 16px;
  box-sizing: border-box;
}

.name-input:focus {
  outline: none;
  border-color: #1677ff;
}

.text-link {
  display: block;
  width: 100%;
  margin-top: 8px;
  color: #1677ff;
  font-size: 13px;
  text-align: center;
}

.foot-bar {
  display: flex;
  gap: 10px;
  padding: 0;
  background: transparent;
  box-shadow: none;
}

.foot-cancel {
  flex: 0 0 96px;
  height: 44px;
  border-radius: 8px;
  border: 1px solid #ff4d4f !important;
  color: #ff4d4f;
  background: #fff;
  font-size: 14px;
}

.foot-ok {
  flex: 1;
  height: 44px;
  border-radius: 8px;
  background: #1677ff;
  color: #fff;
  font-size: 14px;
  font-weight: 650;
}

.overlay {
  position: fixed;
  inset: 0;
  z-index: 40;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  justify-content: center;
  align-items: center;
}

.overlay-intro {
  padding: 10px 10px max(12px, env(safe-area-inset-bottom));
}

.overlay-remind {
  padding: 24px 16px;
}

.intro-dialog {
  width: 100%;
  max-width: 400px;
  height: min(88vh, 760px);
  max-height: calc(100% - 8px);
  overflow: hidden;
  background: #fff;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.2);
}

.intro-banner {
  flex-shrink: 0;
  background: #fff1f0;
  padding: 12px 12px 10px;
  text-align: center;
}

.intro-banner strong {
  display: block;
  color: #cf1322;
  font-size: 18px;
  font-weight: 800;
  letter-spacing: 0.04em;
}

.intro-banner p {
  margin: 8px 0 0;
  color: #cf1322;
  font-size: 15px;
  font-weight: 700;
  line-height: 1.5;
}

.intro-sample {
  flex: 1 1 auto;
  min-height: 0;
  width: 100%;
  object-fit: contain;
  object-position: top;
  background: #f7f8fa;
}

.intro-ok {
  flex-shrink: 0;
  width: calc(100% - 24px);
  height: 44px;
  margin: 10px 12px 12px;
  border-radius: 8px;
  background: #1677ff;
  color: #fff;
  font-size: 16px;
  font-weight: 650;
}

.remind-card {
  width: calc(100% - 48px);
  max-width: 360px;
  margin: 0;
  background: #fff;
  border-radius: 14px;
  padding: 22px 16px 16px;
  text-align: center;
}

.remind-card h3 {
  margin: 0;
  font-size: 17px;
  color: #fa8c16;
  line-height: 1.4;
}

.remind-card p {
  margin: 10px 0 18px;
  font-size: 13px;
  color: #595959;
}

.remind-actions {
  display: flex;
  gap: 10px;
}

.remind-no,
.remind-yes {
  flex: 1;
  height: 42px;
  border-radius: 8px;
  font-size: 14px;
}

.remind-no {
  background: #f5f5f5;
  color: #595959;
}

.remind-yes {
  background: #fa8c16;
  color: #fff;
  font-weight: 650;
}

.file-input { display: none; }

.state-block {
  text-align: center;
  padding-top: 48px;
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

.state-block h2 { margin: 8px 0 0; font-size: 22px; }
.state-block p { margin: 8px 0 0; color: #8a8f99; font-size: 14px; line-height: 1.6; }

.pay-iframe {
  flex: 1;
  width: 100%;
  min-height: 0;
  border: 0;
  background: #fff;
}

.spin { animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

@media (min-width: 520px) {
  .cashier-page {
    align-items: center;
    padding: 24px 12px;
    background: #1f2937;
  }
  .cashier-shell {
    height: calc(100dvh - 48px);
    max-height: calc(100dvh - 48px);
    border-radius: 20px;
    overflow: hidden;
  }
  .overlay-intro { padding: 24px 16px; }
}
</style>
