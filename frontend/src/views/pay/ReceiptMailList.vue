<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>支付宝回单</h2>
    </div>

    <p class="page-desc">回单到达邮箱后，正常大约 15～30 秒内出结果，积压时可能要大约 2 分钟。「处理中」表示正在排队核对，本页会自动刷新。核对时先按付款人姓名找该会员的待审核订单，姓名比对会忽略空格和间隔点，再逐笔核对收款信息、付款时间，最后核对金额。转银行卡时，回单金额可以等于订单金额，也可以等于订单金额加上 0.1% 手续费（最低 0.10 元）。系统配置里设置了「回单金额允许少于订单」后，回单比订单少、少的不超过该值，且凭证 AI 识别出的优惠正好等于少付金额时也算一致，订单仍按订单金额入账。凭证没识别到优惠时不放宽。卡号尾号对得上时不再比较银行名称。自动审核通过后，订单备注会追加流水号、付款人、金额和付款时间，少付时还会写明少了多少。同一流水号重复发送，说明里会写明原因。回单与已经成功、驳回或释放的订单核对一致时，不再自动审核，说明里会写明该订单；这笔回单仍算会员发过回单，会计入最近3笔回单，订单上也会显示回单图标。付款人一致但其他信息不一致、且只对应一笔订单时，会把该订单标为异常并推送进审单列表，说明末尾会写明。核对通过但未开自动审核、或自动审核失败的，也会进入审单列表。</p>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="处理结果">
        <el-select v-model="query.result" placeholder="全部" clearable style="width: 160px">
          <el-option v-for="item in RESULT_OPTIONS" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="平台单号">
        <el-input v-model="query.payOrderNo" placeholder="命中的代收单号" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="支付宝流水号">
        <el-input v-model="query.tradeNo" placeholder="流水号" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="记录时间">
        <el-date-picker
          v-model="dateRange"
          type="datetimerange"
          :shortcuts="dateRangeShortcuts"
          :default-time="defaultDateRangeTime"
          :format="dateTimeDisplayFormat"
          range-separator="至"
          start-placeholder="开始"
          end-placeholder="结束"
          :value-format="dateTimeValueFormat"
          style="width: 420px"
        />
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="记录时间" prop="createdAt" min-width="160" />
        <el-table-column label="处理结果" min-width="130">
          <template #default="{ row }">
            <el-tooltip v-if="row.result === 'processing'" content="正在排队核对。正常大约 15～30 秒，积压时可能要大约 2 分钟" placement="top">
              <el-tag :type="resultTag(row.result)" size="small">{{ resultLabel(row.result) }}</el-tag>
            </el-tooltip>
            <el-tag v-else :type="resultTag(row.result)" size="small">{{ resultLabel(row.result) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="说明" prop="resultDetail" min-width="200" show-overflow-tooltip />
        <el-table-column label="平台单号" min-width="170" show-overflow-tooltip>
          <template #default="{ row }">
            <el-button v-if="row.payOrderNo && canViewOrder" text type="primary" size="small" @click="openOrder(row.payOrderNo)">{{ row.payOrderNo }}</el-button>
            <span v-else-if="row.payOrderNo" class="mono-text">{{ row.payOrderNo }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="支付宝流水号" min-width="170" show-overflow-tooltip>
          <template #default="{ row }"><span class="mono-text">{{ row.tradeNo || '-' }}</span></template>
        </el-table-column>
        <el-table-column label="付款人" prop="payerName" min-width="90" show-overflow-tooltip />
        <el-table-column label="金额" min-width="100" align="right">
          <template #default="{ row }">{{ row.amount == null ? '-' : formatCnyYuan(row.amount) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button text type="primary" size="small" @click="openDetail(row)">详情</el-button>
            <el-button text type="primary" size="small" :loading="pdfLoadingId === row.id" @click="openPdf(row)">原件</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="detailVisible" title="回单详情" width="640px">
      <div v-if="current" class="detail-rows">
        <div class="detail-row"><span>处理结果</span><strong>{{ resultLabel(current.result) }}</strong></div>
        <div class="detail-row"><span>说明</span><strong>{{ current.resultDetail || '-' }}</strong></div>
        <div class="detail-row"><span>平台单号</span><strong class="mono-text">{{ current.payOrderNo || '-' }}</strong></div>
        <div class="detail-row"><span>回单类型</span><strong>{{ receiptTypeLabel(current.receiptType) }}</strong></div>
        <div class="detail-row"><span>回单号</span><strong class="mono-text">{{ current.receiptNo || '-' }}</strong></div>
        <div class="detail-row"><span>支付宝流水号</span><strong class="mono-text">{{ current.tradeNo || '-' }}</strong></div>
        <div class="detail-row"><span>付款人</span><strong>{{ current.payerName || '-' }}</strong></div>
        <div class="detail-row"><span>付款账号</span><strong class="mono-text">{{ current.payerAccount || '-' }}</strong></div>
        <div class="detail-row"><span>付款时间</span><strong>{{ current.payTime || '-' }}</strong></div>
        <div class="detail-row"><span>收款人</span><strong>{{ current.payeeName || '-' }}</strong></div>
        <div class="detail-row"><span>收款账号</span><strong class="mono-text">{{ current.payeeAccount || '-' }}</strong></div>
        <div class="detail-row"><span>账户类型</span><strong>{{ accountTypeLabel(current.payeeAccountType) }}</strong></div>
        <div class="detail-row"><span>收款银行</span><strong>{{ current.payeeInstitution || '-' }}</strong></div>
        <div class="detail-row"><span>金额</span><strong>{{ current.amount == null ? '-' : formatCnyYuan(current.amount) }}</strong></div>
        <div class="detail-row"><span>发件人</span><strong>{{ current.mailFrom || '-' }}</strong></div>
        <div class="detail-row"><span>邮件主题</span><strong>{{ current.mailSubject || '-' }}</strong></div>
        <div class="detail-row"><span>收信时间</span><strong>{{ current.receivedAt || '-' }}</strong></div>
        <div class="detail-row"><span>附件</span><strong>{{ current.fileName || '-' }}</strong></div>
        <div v-if="current.authResults" class="detail-row"><span>校验信息</span><strong class="mono-text">{{ current.authResults }}</strong></div>
      </div>
    </el-dialog>

    <el-dialog v-model="pdfVisible" title="回单原件" width="860px" @closed="revokePdf">
      <iframe v-if="pdfUrl" :src="pdfUrl" class="pdf-frame" title="回单原件" />
    </el-dialog>

    <PayOrderDetail ref="detailDialogRef" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { runInBackground } from '@/api/http'
import { ElMessage } from 'element-plus'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import PayOrderDetail from './PayOrderDetail.vue'
import { receiptMailApi } from '@/api/receiptMail'
import { useAuthStore } from '@/stores/auth'
import { formatCnyYuan } from '@/utils/amountFormat'
import { dateRangeShortcuts, dateTimeDisplayFormat, dateTimeValueFormat, defaultDateRangeTime, normalizeRangeEnd, normalizeRangeStart, todayDateRange } from '@/utils/date'
import type { ReceiptMail, ReceiptMailQuery } from '@/types'

const RESULT_OPTIONS = [
  { value: 'processing', label: '处理中' },
  { value: 'approved', label: '已自动审核' },
  { value: 'matched', label: '核对通过待人工' },
  { value: 'no_match', label: '未匹配' },
  { value: 'multi_match', label: '多笔命中' },
  { value: 'duplicate_receipt', label: '重复回单' },
  { value: 'rejected_sender', label: '发件人不可信' },
  { value: 'parse_failed', label: '解析失败' },
  { value: 'approve_failed', label: '自动审核失败' },
]

const authStore = useAuthStore()
const canViewOrder = computed(() => authStore.hasPermission('pay.order.view'))
const list = ref<ReceiptMail[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive<ReceiptMailQuery>({ pageNumber: 1, pageSize: 20 })
const dateRange = ref<[string, string] | null>(todayDateRange())
const detailVisible = ref(false)
const current = ref<ReceiptMail | null>(null)
const pdfVisible = ref(false)
const pdfUrl = ref('')
const pdfLoadingId = ref<number | null>(null)
const detailDialogRef = ref<InstanceType<typeof PayOrderDetail> | null>(null)

watch(dateRange, (value) => {
  query.startTime = normalizeRangeStart(value?.[0])
  query.endTime = normalizeRangeEnd(value?.[1])
}, { immediate: true })

function resultLabel(result?: string | null) {
  return RESULT_OPTIONS.find(item => item.value === result)?.label || result || '-'
}

function resultTag(result?: string | null): 'success' | 'warning' | 'info' | 'danger' {
  if (result === 'approved') return 'success'
  if (result === 'matched' || result === 'multi_match' || result === 'duplicate_receipt') return 'warning'
  if (result === 'no_match' || result === 'rejected_sender' || result === 'parse_failed' || result === 'approve_failed') return 'danger'
  return 'info'
}

function receiptTypeLabel(value?: string | null) {
  if (value === 'voucher') return '电子凭证'
  if (value === 'transfer') return '转账电子回单'
  if (value === 'flow_proof') return '交易流水证明'
  return value || '-'
}

function accountTypeLabel(value?: string | null) {
  if (value === 'alipay') return '支付宝'
  if (value === 'bank_card') return '银行卡'
  return value || '-'
}

async function loadData(silent = false) {
  if (!silent) loading.value = true
  try {
    const res = await receiptMailApi.getList(query)
    list.value = res.records || []
    total.value = res.totalRow || 0
  } finally {
    if (!silent) loading.value = false
    scheduleProcessingPoll()
  }
}

let processingPoll: ReturnType<typeof setInterval> | null = null

function scheduleProcessingPoll() {
  const pending = list.value.some(row => row.result === 'processing')
  if (!pending) {
    if (processingPoll) clearInterval(processingPoll)
    processingPoll = null
    return
  }
  if (processingPoll) return
  processingPoll = setInterval(() => {
    if (document.visibilityState !== 'visible') return
    void runInBackground(() => loadData(true))
  }, 15000)
}

function onSearch() {
  query.pageNumber = 1
  loadData()
}

function onReset() {
  const today = todayDateRange()
  query.pageNumber = 1
  query.pageSize = 20
  query.result = undefined
  query.payOrderNo = ''
  query.tradeNo = ''
  query.startTime = normalizeRangeStart(today[0])
  query.endTime = normalizeRangeEnd(today[1])
  dateRange.value = today
  loadData()
}

function onPageChange(page: number, size: number) {
  query.pageNumber = page
  query.pageSize = size
  loadData()
}

function openDetail(row: ReceiptMail) {
  current.value = row
  detailVisible.value = true
}

function openOrder(payOrderNo: string) {
  detailDialogRef.value?.open(payOrderNo, { cashier: true })
}

function revokePdf() {
  if (pdfUrl.value) URL.revokeObjectURL(pdfUrl.value)
  pdfUrl.value = ''
}

async function blobMessage(error: unknown) {
  const data = (error as { response?: { data?: unknown } })?.response?.data
  if (data instanceof Blob) {
    try {
      const body = JSON.parse(await data.text()) as { message?: string }
      if (body.message) return body.message
    } catch {
      /* 非 JSON 错误体 */
    }
  }
  return '无法打开回单'
}

async function openPdf(row: ReceiptMail) {
  pdfLoadingId.value = row.id
  try {
    const blob = await receiptMailApi.pdf(row.id)
    if (!(blob instanceof Blob) || blob.size === 0 || blob.type.includes('json')) {
      let message = ''
      if (blob instanceof Blob && blob.type.includes('json')) {
        try {
          message = (JSON.parse(await blob.text()) as { message?: string }).message || ''
        } catch {
          message = ''
        }
      }
      ElMessage.warning(message || '邮件中没有 PDF 附件')
      return
    }
    revokePdf()
    pdfUrl.value = URL.createObjectURL(blob)
    pdfVisible.value = true
  } catch (error) {
    ElMessage.warning(await blobMessage(error))
  } finally {
    pdfLoadingId.value = null
  }
}

onMounted(loadData)
onUnmounted(() => {
  if (processingPoll) clearInterval(processingPoll)
})
</script>

<style scoped>
.page-desc { margin: 0 0 12px; color: #334155; font-size: 13px; line-height: 1.5; }
.detail-rows { display: flex; flex-direction: column; gap: 8px; }
.detail-row { display: grid; grid-template-columns: 96px 1fr; gap: 12px; font-size: 13px; line-height: 1.5; }
.detail-row span { color: #64748b; }
.detail-row strong { color: #1e293b; font-weight: 500; word-break: break-all; }
.pdf-frame { width: 100%; height: 70vh; border: 0; }
</style>
