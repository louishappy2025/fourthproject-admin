<template>
  <el-dialog v-model="visible" title="支付宝回单" width="640px" append-to-body>
    <div v-loading="loading">
      <div v-if="mail" class="detail-rows">
        <div class="detail-row"><span>说明</span><strong>{{ mail.resultDetail || '-' }}</strong></div>
        <div class="detail-row"><span>支付宝流水号</span><strong class="mono-text">{{ mail.tradeNo || '-' }}</strong></div>
        <div class="detail-row"><span>付款人</span><strong>{{ mail.payerName || '-' }}</strong></div>
        <div class="detail-row"><span>付款账号</span><strong class="mono-text">{{ mail.payerAccount || '-' }}</strong></div>
        <div class="detail-row"><span>付款时间</span><strong>{{ mail.payTime || '-' }}</strong></div>
        <div class="detail-row"><span>收款人</span><strong>{{ mail.payeeName || '-' }}</strong></div>
        <div class="detail-row"><span>收款账号</span><strong class="mono-text">{{ mail.payeeAccount || '-' }}</strong></div>
        <div class="detail-row"><span>账户类型</span><strong>{{ accountTypeLabel(mail.payeeAccountType) }}</strong></div>
        <div class="detail-row"><span>收款银行</span><strong>{{ mail.payeeInstitution || '-' }}</strong></div>
        <div class="detail-row"><span>金额</span><strong>{{ mail.amount == null ? '-' : formatCnyYuan(mail.amount) }}</strong></div>
      </div>
      <p v-else-if="!loading" class="empty">没有查到已自动审核的回单解析信息，仍可查看原件。</p>
    </div>
    <template #footer>
      <el-button @click="visible = false">关闭</el-button>
      <el-button type="primary" :loading="pdfLoading" @click="openPdf">查看原件</el-button>
    </template>
  </el-dialog>

  <el-dialog v-model="pdfVisible" title="回单原件" width="860px" append-to-body @closed="revokePdf">
    <iframe v-if="pdfUrl" :src="pdfUrl" class="pdf-frame" title="回单原件" />
  </el-dialog>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { receiptMailApi } from '@/api/receiptMail'
import { formatCnyYuan } from '@/utils/amountFormat'
import type { ReceiptMail } from '@/types'

const visible = ref(false)
const loading = ref(false)
const mail = ref<ReceiptMail | null>(null)
const mailId = ref<number | null>(null)
const pdfVisible = ref(false)
const pdfUrl = ref('')
const pdfLoading = ref(false)

function accountTypeLabel(value?: string | null) {
  if (value === 'alipay') return '支付宝'
  if (value === 'bank_card') return '银行卡'
  return value || '-'
}

async function open(receiptMailId: number, payOrderNo: string) {
  mailId.value = receiptMailId
  mail.value = null
  visible.value = true
  loading.value = true
  try {
    const res = await receiptMailApi.getList({
      pageNumber: 1,
      pageSize: 20,
      payOrderNo,
      result: 'approved',
    })
    const records = res.records || []
    mail.value = records.find(item => item.id === receiptMailId) || records[0] || null
  } finally {
    loading.value = false
  }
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

async function openPdf() {
  if (mailId.value == null) return
  pdfLoading.value = true
  try {
    const blob = await receiptMailApi.pdf(mailId.value)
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
    pdfLoading.value = false
  }
}

onBeforeUnmount(revokePdf)

defineExpose({ open })
</script>

<style scoped>
.detail-rows { display: flex; flex-direction: column; gap: 8px; }
.detail-row { display: grid; grid-template-columns: 96px 1fr; gap: 12px; font-size: 13px; line-height: 1.5; }
.detail-row span { color: #64748b; }
.detail-row strong { color: #1e293b; font-weight: 500; word-break: break-all; }
.empty { margin: 0; color: #64748b; font-size: 13px; }
.pdf-frame { width: 100%; height: 70vh; border: 0; }
</style>
