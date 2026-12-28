<template>
  <el-dialog
    v-model="visible"
    title="对比相似凭证"
    width="min(1100px, 96vw)"
    top="4vh"
    append-to-body
    destroy-on-close
    @closed="reset"
  >
    <p class="compare-hint">相似只说明画面接近，请对照金额、时间和交易号再判断。</p>
    <div v-loading="loading" class="compare-grid">
      <section class="compare-col">
        <header>
          <strong>当前订单</strong>
          <span class="mono">{{ currentOrderNo || '-' }}</span>
        </header>
        <div v-if="currentUrls.length" class="compare-proofs">
          <img
            v-for="url in currentUrls"
            :key="url"
            :src="url"
            alt="当前订单凭证"
            referrerpolicy="no-referrer"
            decoding="async"
            @error="onProofError('current', url)"
            @click="viewerRef?.open(currentUrls, url)"
          >
        </div>
        <p v-else class="compare-empty">{{ loading ? '正在加载凭证' : '当前订单没有可展示的凭证' }}</p>
      </section>
      <section class="compare-col">
        <header>
          <strong>相似订单</strong>
          <span class="mono">{{ otherOrderNo || '-' }}</span>
        </header>
        <div v-if="otherUrls.length" class="compare-proofs">
          <img
            v-for="url in otherUrls"
            :key="url"
            :src="url"
            alt="相似订单凭证"
            referrerpolicy="no-referrer"
            decoding="async"
            @error="onProofError('other', url)"
            @click="viewerRef?.open(otherUrls, url)"
          >
        </div>
        <p v-else class="compare-empty">{{ loading ? '正在加载凭证' : otherError || '相似订单没有可展示的凭证' }}</p>
      </section>
    </div>
    <ProofImageViewer ref="viewerRef" />
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { payApi } from '@/api/pay'
import {
  fetchProofBlobUrl,
  isDirectProofUrl,
  loadProofDisplayEntries,
  PROOF_DIRECT_TIMEOUT_MS,
  revokeProofUrls,
  type ProofDisplayEntry,
} from '@/utils/proofDisplay'
import ProofImageViewer from '@/components/order/ProofImageViewer.vue'
import type { PayOrder } from '@/types'

const visible = ref(false)
const loading = ref(false)
const currentOrderNo = ref('')
const otherOrderNo = ref('')
const currentEntries = ref<ProofDisplayEntry[]>([])
const otherEntries = ref<ProofDisplayEntry[]>([])
const currentUrls = computed(() => currentEntries.value.map(item => item.url).filter(Boolean))
const otherUrls = computed(() => otherEntries.value.map(item => item.url).filter(Boolean))
const otherError = ref('')
const viewerRef = ref<InstanceType<typeof ProofImageViewer> | null>(null)
let loadSeq = 0
let proofDirectTimers: number[] = []

function clearProofDirectTimers() {
  for (const timer of proofDirectTimers) window.clearTimeout(timer)
  proofDirectTimers = []
}

function armProofDirectTimers() {
  clearProofDirectTimers()
  for (const entry of currentEntries.value) {
    if (!isDirectProofUrl(entry.url)) continue
    const url = entry.url
    proofDirectTimers.push(window.setTimeout(() => {
      void fallbackProof('current', url)
    }, PROOF_DIRECT_TIMEOUT_MS))
  }
  for (const entry of otherEntries.value) {
    if (!isDirectProofUrl(entry.url)) continue
    const url = entry.url
    proofDirectTimers.push(window.setTimeout(() => {
      void fallbackProof('other', url)
    }, PROOF_DIRECT_TIMEOUT_MS))
  }
}

async function loadProofs(detail: PayOrder): Promise<ProofDisplayEntry[]> {
  if (!detail.matchProofPath && !detail.matchProofImages?.length) return []
  return loadProofDisplayEntries({
    images: detail.matchProofImages,
    proofPath: detail.matchProofPath,
    fetchBlob: (file) => payApi.getProofImage(detail.platformOrderNo, file),
    fallbackFirst: true,
  })
}

async function loadOrderProofs(orderNo: string): Promise<ProofDisplayEntry[]> {
  const detail = await payApi.getOrderDetail(orderNo)
  return loadProofs(detail)
}

function onProofError(side: 'current' | 'other', url: string) {
  void fallbackProof(side, url)
}

async function fallbackProof(side: 'current' | 'other', url: string) {
  const entries = side === 'current' ? currentEntries : otherEntries
  const orderNo = side === 'current' ? currentOrderNo.value : otherOrderNo.value
  const current = entries.value.find(item => item.url === url)
  if (!current || !orderNo || !isDirectProofUrl(current.url)) return
  const seq = loadSeq
  const blobUrl = await fetchProofBlobUrl(
    (file) => payApi.getProofImage(orderNo, file),
    current.file,
  )
  if (seq !== loadSeq) {
    if (blobUrl) URL.revokeObjectURL(blobUrl)
    return
  }
  const latest = entries.value.findIndex(item => item.url === url)
  if (latest < 0) {
    if (blobUrl) URL.revokeObjectURL(blobUrl)
    return
  }
  if (!blobUrl) {
    entries.value = entries.value.filter((_, i) => i !== latest)
    return
  }
  const next = [...entries.value]
  next[latest] = { file: current.file, url: blobUrl }
  entries.value = next
}

async function open(currentNo: string, similarOrderNo: string) {
  const seq = ++loadSeq
  currentOrderNo.value = currentNo
  otherOrderNo.value = similarOrderNo
  otherError.value = ''
  visible.value = true
  loading.value = true
  clearProofDirectTimers()
  revokeProofUrls(currentEntries.value.map(item => item.url))
  revokeProofUrls(otherEntries.value.map(item => item.url))
  currentEntries.value = []
  otherEntries.value = []
  try {
    const [mine, theirs] = await Promise.all([
      loadOrderProofs(currentNo).catch(() => [] as ProofDisplayEntry[]),
      loadOrderProofs(similarOrderNo).catch(() => {
        otherError.value = '相似订单凭证加载失败'
        return [] as ProofDisplayEntry[]
      }),
    ])
    if (seq !== loadSeq) {
      revokeProofUrls(mine.map(item => item.url))
      revokeProofUrls(theirs.map(item => item.url))
      return
    }
    currentEntries.value = mine
    otherEntries.value = theirs
    armProofDirectTimers()
  } finally {
    if (seq === loadSeq) loading.value = false
  }
}

function reset() {
  loadSeq += 1
  loading.value = false
  clearProofDirectTimers()
  revokeProofUrls(currentEntries.value.map(item => item.url))
  revokeProofUrls(otherEntries.value.map(item => item.url))
  currentEntries.value = []
  otherEntries.value = []
  otherError.value = ''
}

defineExpose({ open })
</script>

<style scoped>
.compare-hint {
  margin: 0 0 12px;
  font-size: 13px;
  color: #475569;
  line-height: 1.5;
}
.compare-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  min-height: 240px;
}
.compare-col {
  min-width: 0;
  padding: 12px;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #f8fafc;
}
.compare-col header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
  font-size: 13px;
  color: #334155;
}
.compare-proofs {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.compare-proofs img {
  width: 100%;
  max-height: 62vh;
  object-fit: contain;
  background: #fff;
  border-radius: 8px;
  cursor: zoom-in;
}
.compare-empty {
  margin: 24px 0;
  text-align: center;
  color: #64748b;
  font-size: 13px;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
@media (max-width: 768px) {
  .compare-grid {
    grid-template-columns: 1fr;
  }
}
</style>
