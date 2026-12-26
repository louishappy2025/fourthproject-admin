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
import { ref } from 'vue'
import { payApi } from '@/api/pay'
import { loadProofDisplayUrls, revokeProofUrls } from '@/utils/proofDisplay'
import ProofImageViewer from '@/components/order/ProofImageViewer.vue'
import type { PayOrder } from '@/types'

const visible = ref(false)
const loading = ref(false)
const currentOrderNo = ref('')
const otherOrderNo = ref('')
const currentUrls = ref<string[]>([])
const otherUrls = ref<string[]>([])
const otherError = ref('')
const viewerRef = ref<InstanceType<typeof ProofImageViewer> | null>(null)
let loadSeq = 0

async function loadProofs(detail: PayOrder): Promise<string[]> {
  if (!detail.matchProofPath && !detail.matchProofImages?.length) return []
  return loadProofDisplayUrls({
    images: detail.matchProofImages,
    proofPath: detail.matchProofPath,
    fetchBlob: (file) => payApi.getProofImage(detail.platformOrderNo, file),
    fallbackFirst: true,
  })
}

async function loadOrderProofs(orderNo: string): Promise<string[]> {
  const detail = await payApi.getOrderDetail(orderNo)
  return loadProofs(detail)
}

async function open(currentNo: string, similarOrderNo: string) {
  const seq = ++loadSeq
  currentOrderNo.value = currentNo
  otherOrderNo.value = similarOrderNo
  otherError.value = ''
  visible.value = true
  loading.value = true
  revokeProofUrls(currentUrls.value)
  revokeProofUrls(otherUrls.value)
  currentUrls.value = []
  otherUrls.value = []
  try {
    const [mine, theirs] = await Promise.all([
      loadOrderProofs(currentNo).catch(() => [] as string[]),
      loadOrderProofs(similarOrderNo).catch(() => {
        otherError.value = '相似订单凭证加载失败'
        return [] as string[]
      }),
    ])
    if (seq !== loadSeq) {
      revokeProofUrls(mine)
      revokeProofUrls(theirs)
      return
    }
    currentUrls.value = mine
    otherUrls.value = theirs
  } finally {
    if (seq === loadSeq) loading.value = false
  }
}

function reset() {
  loadSeq += 1
  loading.value = false
  revokeProofUrls(currentUrls.value)
  revokeProofUrls(otherUrls.value)
  currentUrls.value = []
  otherUrls.value = []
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
