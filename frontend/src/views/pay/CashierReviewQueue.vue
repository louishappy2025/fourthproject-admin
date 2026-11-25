<template>
  <div class="page-container">
    <div class="page-title-bar">
      <div class="page-title-text">
        <h2>实时审单</h2>
        <span class="page-title-hint">只看待审核订单，最早提交凭证的排在最前</span>
      </div>
      <div class="page-title-bar-actions">
        <span class="voice-toggle">
          语音提示
          <el-switch v-model="voiceEnabled" size="small" @change="onVoiceToggle" />
        </span>
        <span class="link-state" :class="`link-state--${linkState}`">{{ linkStateLabel }}</span>
        <el-button type="primary" :icon="Refresh" @click="loadData()">刷新</el-button>
      </div>
    </div>

    <div class="table-card">
      <PageTable
        :data="list"
        :total="total"
        :loading="loading"
        :page="pageNumber"
        :size="pageSize"
        @page-change="onPageChange"
      >
        <el-table-column label="排队" width="72" align="center">
          <template #default="{ $index }">{{ (pageNumber - 1) * pageSize + $index + 1 }}</template>
        </el-table-column>
        <el-table-column label="已等待" min-width="110">
          <template #default="{ row }">
            <span class="wait-time" :class="waitClass(waitedSeconds(row))">{{ formatWait(waitedSeconds(row)) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="订单号" min-width="220">
          <template #default="{ row }">
            <div class="order-nos">
              <span class="order-no-platform">{{ row.platformOrderNo }}</span>
              <span class="order-no-sub">商户 {{ row.merchantOrderNo || '-' }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="订单金额" min-width="100" align="right">
          <template #default="{ row }">
            <span class="amount-text">{{ formatCnyYuan(row.amount) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="会员" min-width="220">
          <template #default="{ row }">
            <div class="order-nos">
              <span class="order-no-platform">{{ row.payerUserName || '-' }}</span>
              <span class="order-no-sub">付款人 {{ row.payerRealName || '-' }}</span>
              <div v-if="row.payerStats" class="payer-stats">
                <div>充值次数 {{ row.payerStats.totalBuyCount }}</div>
                <div>近一个月 {{ row.payerStats.monthBuyCount }} / 今日 {{ row.payerStats.todayBuyCount }}</div>
                <div v-if="row.payerStats.maxBuyAmount != null">最高 {{ formatCnyYuan(row.payerStats.maxBuyAmount) }}</div>
                <div v-if="row.payerStats.avgBuyAmount != null">平均 {{ formatCnyYuan(row.payerStats.avgBuyAmount) }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="凭证时间" min-width="170">
          <template #default="{ row }">{{ formatProofTime(row.matchProofAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="100" fixed="right" align="center">
          <template #default="{ row }">
            <el-button
              v-if="canShowPayMatchReview(row)"
              text
              type="primary"
              size="small"
              @click="openReview(row)"
            >审核</el-button>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <PayMatchReviewDialog ref="matchReviewRef" @success="loadData()" />
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'PayCashierReview' })
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import PageTable from '@/components/common/PageTable.vue'
import PayMatchReviewDialog from '@/components/order/PayMatchReviewDialog.vue'
import { payApi } from '@/api/pay'
import type { PayOrder } from '@/types'
import { canShowPayMatchReview } from '@/utils/order'
import { formatCnyYuan } from '@/utils/amountFormat'
import { nowMsWithSkew, parseCstMs, syncServerClock } from '@/utils/serverClock'

const list = ref<PayOrder[]>([])
const total = ref(0)
const loading = ref(false)
const pageNumber = ref(1)
const pageSize = ref(20)
const nowMs = ref(Date.now())
const linkState = ref<'connecting' | 'live' | 'reconnecting'>('connecting')
const matchReviewRef = ref<InstanceType<typeof PayMatchReviewDialog> | null>(null)
const VOICE_KEY = 'cashier-review-voice'
const voiceEnabled = ref(localStorage.getItem(VOICE_KEY) === '1')

let baselineServerNow: number | null = null
let tickTimer: ReturnType<typeof setInterval> | null = null
let pollTimer: ReturnType<typeof setInterval> | null = null
let reloadTimer: ReturnType<typeof setTimeout> | null = null
let retryTimer: ReturnType<typeof setTimeout> | null = null
let streamAbort: AbortController | null = null
let stopped = false
let streamGeneration = 0
let retryMs = 1000
let audioCtx: AudioContext | null = null
let voiceBuffer: AudioBuffer | null = null
let voiceLoading: Promise<AudioBuffer | null> | null = null
let voiceSource: AudioBufferSourceNode | null = null
let voicePlaying = false
let voiceQueued = 0
let voiceGen = 0
let voiceArmed = false

const linkStateLabel = computed(() => {
  if (linkState.value === 'live') return '实时连接'
  if (linkState.value === 'reconnecting') return '正在重连'
  return '正在连接'
})

function formatProofTime(value?: string | null) {
  if (!value) return '-'
  return value.replace('T', ' ').slice(0, 19)
}

function waitedSeconds(row: PayOrder) {
  void nowMs.value
  const base = Math.max(0, Number(row.reviewWaitingSeconds ?? 0))
  if (baselineServerNow == null) return base
  const extra = Math.floor((nowMsWithSkew() - baselineServerNow) / 1000)
  return Math.max(0, base + extra)
}

function formatWait(total: number) {
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const p = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`
}

function waitClass(total: number) {
  if (total >= 900) return 'wait-late'
  if (total >= 300) return 'wait-warn'
  return ''
}

function applyServerNow(serverNow: string | null | undefined, sentAt: number, receivedAt: number) {
  syncServerClock(serverNow, sentAt, receivedAt)
  const ms = parseCstMs(serverNow)
  if (ms != null) baselineServerNow = ms
}

async function loadData(opts?: { silent?: boolean }) {
  const silent = !!opts?.silent
  if (!silent) loading.value = true
  const sentAt = Date.now()
  try {
    const res = await payApi.getCashierReviewQueue(pageNumber.value, pageSize.value, silent)
    applyServerNow(res.serverNow, sentAt, Date.now())
    list.value = res.records || []
    total.value = res.totalRow || 0
  } finally {
    if (!silent) loading.value = false
  }
}

function onPageChange(page: number, size: number) {
  pageNumber.value = page
  pageSize.value = size
  loadData()
}

function openReview(row: PayOrder) {
  matchReviewRef.value?.open(row.platformOrderNo, row.payerStats)
}

function scheduleReload() {
  if (reloadTimer) clearTimeout(reloadTimer)
  reloadTimer = setTimeout(() => {
    reloadTimer = null
    pageNumber.value = 1
    void loadData({ silent: true })
  }, 300)
}

function handleSseFrame(raw: string) {
  let eventName = 'message'
  const dataLines: string[] = []
  for (const line of raw.split('\n')) {
    if (!line || line.startsWith(':')) continue
    if (line.startsWith('event:')) eventName = line.slice(6).trim()
    else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim())
  }
  if (eventName === 'connected') {
    try {
      const body = JSON.parse(dataLines.join('\n')) as { serverNow?: string }
      const now = Date.now()
      applyServerNow(body.serverNow, now, now)
    } catch {
      /* 连接事件解析失败时，等待时长仍按队列响应递增 */
    }
    return
  }
  if (eventName === 'added') playVoiceAlert()
  if (eventName === 'added' || eventName === 'updated' || eventName === 'removed') {
    scheduleReload()
  }
}

function ensureAudioCtx() {
  if (audioCtx) return audioCtx
  const Ctx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null
  audioCtx = new Ctx()
  return audioCtx
}

function loadVoiceBuffer(ctx: AudioContext) {
  if (voiceBuffer) return Promise.resolve(voiceBuffer)
  if (!voiceLoading) {
    voiceLoading = fetch('/sounds/review-alert.mp3')
      .then((res) => {
        if (!res.ok) throw new Error(`review alert ${res.status}`)
        return res.arrayBuffer()
      })
      .then((buf) => ctx.decodeAudioData(buf))
      .then((decoded) => {
        voiceBuffer = decoded
        if (voiceArmed && voiceEnabled.value && !stopped) {
          voiceArmed = false
          startVoice()
        }
        return decoded
      })
      .catch(() => null)
  }
  return voiceLoading
}

/** 开关点击或页面上的第一次操作会解开浏览器的自动播放限制。 */
function unlockVoice() {
  const ctx = ensureAudioCtx()
  if (!ctx) return
  const pending = ctx.state === 'suspended' ? ctx.resume() : Promise.resolve()
  void pending.then(() => loadVoiceBuffer(ctx))
}

function stopVoice() {
  voiceGen += 1
  voiceQueued = 0
  voiceArmed = false
  voicePlaying = false
  const source = voiceSource
  voiceSource = null
  try { source?.stop() } catch { /* 已经播放结束 */ }
}

function startVoice() {
  if (!voiceEnabled.value || !audioCtx || audioCtx.state !== 'running' || !voiceBuffer) return
  if (voicePlaying) {
    voiceQueued = Math.min(voiceQueued + 1, 3)
    return
  }
  const gen = ++voiceGen
  const source = audioCtx.createBufferSource()
  source.buffer = voiceBuffer
  source.connect(audioCtx.destination)
  voiceSource = source
  voicePlaying = true
  source.onended = () => {
    if (gen !== voiceGen) return
    voicePlaying = false
    voiceSource = null
    if (voiceQueued > 0 && voiceEnabled.value) {
      voiceQueued -= 1
      startVoice()
    }
  }
  source.start()
}

function playVoiceAlert() {
  if (!voiceEnabled.value || stopped) return
  const ctx = audioCtx
  if (!ctx || ctx.state !== 'running' || !voiceBuffer) {
    if (ctx) voiceArmed = true
    return
  }
  startVoice()
}

function onVoiceToggle(value: string | number | boolean) {
  const on = value === true
  localStorage.setItem(VOICE_KEY, on ? '1' : '0')
  if (on) unlockVoice()
  else stopVoice()
}

function onVoiceGesture() {
  if (voiceEnabled.value) unlockVoice()
}

async function readReviewEvents(signal: AbortSignal) {
  const token = localStorage.getItem('token')
  const base = import.meta.env.VITE_API_BASE_URL ?? ''
  const res = await fetch(`${base}/api/pay/cashier-orders/review-events`, {
    headers: {
      Accept: 'text/event-stream',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    signal,
  })
  if (res.status === 401 || res.status === 403) {
    stopped = true
    linkState.value = 'reconnecting'
    return
  }
  if (!res.ok || !res.body) throw new Error(`review events ${res.status}`)
  linkState.value = 'live'
  retryMs = 1000
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  while (!stopped) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true }).replace(/\r/g, '')
    const frames = buffer.split(/\n\n/)
    buffer = frames.pop() ?? ''
    for (const frame of frames) handleSseFrame(frame)
  }
}

function scheduleReconnect() {
  if (stopped) return
  linkState.value = 'reconnecting'
  retryTimer = setTimeout(() => {
    retryTimer = null
    void connectReviewEvents()
  }, retryMs)
  retryMs = Math.min(retryMs * 2, 15000)
}

async function connectReviewEvents() {
  if (stopped) return
  const generation = ++streamGeneration
  streamAbort?.abort()
  const controller = new AbortController()
  streamAbort = controller
  try {
    await readReviewEvents(controller.signal)
  } catch (err) {
    if (stopped || generation !== streamGeneration) return
    if (err instanceof DOMException && err.name === 'AbortError') return
  }
  if (stopped || generation !== streamGeneration) return
  scheduleReconnect()
}

onMounted(() => {
  void loadData()
  tickTimer = setInterval(() => { nowMs.value = Date.now() }, 1000)
  pollTimer = setInterval(() => { void loadData({ silent: true }) }, 30000)
  void connectReviewEvents()
  window.addEventListener('pointerdown', onVoiceGesture)
})

onUnmounted(() => {
  stopped = true
  window.removeEventListener('pointerdown', onVoiceGesture)
  stopVoice()
  void audioCtx?.close()
  audioCtx = null
  streamAbort?.abort()
  if (tickTimer) clearInterval(tickTimer)
  if (pollTimer) clearInterval(pollTimer)
  if (reloadTimer) clearTimeout(reloadTimer)
  if (retryTimer) clearTimeout(retryTimer)
})
</script>

<style scoped>
.page-title-text {
  display: flex;
  align-items: baseline;
  gap: 12px;
  min-width: 0;
}

.page-title-hint {
  font-size: 13px;
  font-weight: 500;
  color: #334155;
}

.voice-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #334155;
  white-space: nowrap;
}

.link-state {
  font-size: 13px;
  color: #334155;
}

.link-state--live {
  color: #15803d;
}

.link-state--reconnecting {
  color: #b45309;
}

.wait-time {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: #1e293b;
}

.wait-warn {
  color: #d97706;
}

.wait-late {
  color: #dc2626;
}

.text-muted {
  color: #334155;
}

.amount-text {
  color: #60a5fa;
  font-weight: 600;
}

.payer-stats {
  font-size: 12px;
  line-height: 1.45;
  color: #1e293b;
}
</style>
