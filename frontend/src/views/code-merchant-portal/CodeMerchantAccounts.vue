<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>收款号</h2>
      <el-button type="primary" :icon="Plus" @click="openForm(null)">新增{{ currentType.name }}</el-button>
    </div>

    <el-tabs v-model="activeType" @tab-change="load">
      <el-tab-pane v-for="item in CODE_TYPES" :key="item.code" :label="item.name" :name="item.code" />
    </el-tabs>

    <div class="table-card">
      <el-table :data="list" v-loading="loading">
        <el-table-column label="名称" prop="accountName" min-width="110" />
        <el-table-column label="账号" min-width="150" show-overflow-tooltip>
          <template #default="{ row }">{{ row.accountNo || '-' }}</template>
        </el-table-column>
        <el-table-column v-if="currentType.bank" label="银行" min-width="110" show-overflow-tooltip>
          <template #default="{ row }">{{ row.bankName || '-' }}</template>
        </el-table-column>
        <el-table-column v-if="currentType.qr" label="收款码" min-width="110">
          <template #default="{ row }">
            <el-button v-if="row.qrImageId" text type="primary" size="small" @click="previewQr(row.qrImageId)">查看原图</el-button>
            <span v-else-if="row.qrLink" class="sub">链接</span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column v-if="currentType.auth.length" label="授权" min-width="110">
          <template #default="{ row }">{{ row.authModeName || authLabel(row.authMode) }}</template>
        </el-table-column>
        <el-table-column v-if="currentType.aa" label="实际 / 匹配" min-width="150">
          <template #default="{ row }">{{ formatCnyYuan(row.aaActualAmount) }} / {{ formatCnyYuan(row.aaMatchAmount) }}</template>
        </el-table-column>
        <el-table-column v-if="!currentType.aa" label="单笔范围" min-width="140">
          <template #default="{ row }">{{ limitAmount(row.minAmount) }} ~ {{ limitAmount(row.maxAmount) }}</template>
        </el-table-column>
        <el-table-column label="日限额" min-width="140">
          <template #default="{ row }">
            <div>{{ limitAmount(row.dailyAmountLimit) }}</div>
            <div class="sub">{{ limitCount(row.dailyCountLimit) }} 笔</div>
          </template>
        </el-table-column>
        <el-table-column label="今日成功" min-width="120">
          <template #default="{ row }">{{ row.todaySuccessCount ?? 0 }} / {{ formatCnyYuan(row.todaySuccessAmount) }}</template>
        </el-table-column>
        <el-table-column label="连续失败" min-width="100" align="center">
          <template #default="{ row }">{{ row.failStreak ?? 0 }} / {{ row.maxFailStreak || '不限' }}</template>
        </el-table-column>
        <el-table-column label="接单" width="88" align="center">
          <template #default="{ row }">
            <el-switch
              :model-value="row.acceptStatus"
              :active-value="1"
              :inactive-value="0"
              :loading="togglingId === row.id"
              @change="(v: number | string | boolean) => toggleAccept(row, Number(v))"
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button text type="warning" size="small" @click="openForm(row)">编辑</el-button>
            <el-button text type="danger" size="small" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <el-dialog v-model="visible" :title="editing ? `编辑${typeOf(form.codeType).name}` : `新增${typeOf(form.codeType).name}`" width="560px" @closed="revokePreview">
      <el-form ref="formRef" :model="form" label-width="120px">
        <el-form-item label="类型">
          <el-select v-model="form.codeType" style="width: 100%">
            <el-option v-for="item in CODE_TYPES" :key="item.code" :label="item.name" :value="item.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="名称" required>
          <el-input v-model="form.accountName" maxlength="64" />
        </el-form-item>
        <el-form-item :label="typeMeta.bank ? '银行卡号' : '收款账号'" :required="typeMeta.accountRequired">
          <el-input v-model="form.accountNo" maxlength="64" :placeholder="typeMeta.accountRequired ? '' : '选填'" />
        </el-form-item>
        <el-form-item v-if="typeMeta.bank" label="银行名称" required>
          <el-input v-model="form.bankName" maxlength="64" />
        </el-form-item>
        <template v-if="typeMeta.qr">
          <el-form-item label="收款码" required>
            <el-radio-group v-model="form.qrSource">
              <el-radio value="image">上传原图</el-radio>
              <el-radio value="link">复制码链接</el-radio>
              <el-radio value="parse">解析二维码</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item v-if="form.qrSource === 'image'" label="原图">
            <input type="file" accept="image/jpeg,image/png,image/webp" @change="onUploadImage">
            <img v-if="previewUrl" class="qr-preview" :src="previewUrl" alt="收款码">
            <div v-else-if="form.qrImageId" class="sub">已有图片，不更换可直接保存</div>
          </el-form-item>
          <el-form-item v-if="form.qrSource === 'link'" label="码链接" required>
            <el-input v-model="form.qrLink" placeholder="http、https、alipay 或 alipays 开头" />
          </el-form-item>
          <el-form-item v-if="form.qrSource === 'parse'" label="二维码图片">
            <input type="file" accept="image/jpeg,image/png,image/webp" @change="onParseImage">
            <div v-if="form.qrLink" class="sub">{{ form.qrLink }}</div>
          </el-form-item>
        </template>
        <el-form-item v-if="typeMeta.auth.length" label="授权方式">
          <el-select v-model="form.authMode" style="width: 100%">
            <el-option v-for="mode in typeMeta.auth" :key="mode" :label="authLabel(mode)" :value="mode" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="needsUid" label="支付宝 UID" required>
          <el-input v-model="form.alipayUid" maxlength="64" />
        </el-form-item>
        <template v-if="needsOpenPlatform">
          <el-form-item label="APPID" required>
            <el-input v-model="form.alipayAppId" maxlength="32" placeholder="开放平台 APPID，8 到 32 位数字" />
          </el-form-item>
          <el-form-item label="支付宝公钥" required>
            <el-input v-model="form.alipayPublicKey" type="textarea" :rows="4" placeholder="开放平台的支付宝公钥，不是应用公钥" />
          </el-form-item>
        </template>
        <template v-if="typeMeta.aa">
          <el-form-item label="实际金额" required>
            <el-input-number v-model="form.aaActualAmount" :min="0" :precision="2" :value-on-clear="null" style="width: 100%" />
          </el-form-item>
          <el-form-item label="匹配金额" required>
            <el-input-number v-model="form.aaMatchAmount" :min="0" :precision="2" :value-on-clear="null" style="width: 100%" />
          </el-form-item>
        </template>
        <template v-if="!typeMeta.aa">
          <el-form-item label="单笔最小">
            <el-input-number v-model="form.minAmount" :min="0" :precision="2" :value-on-clear="null" placeholder="不填则不限" style="width: 100%" />
          </el-form-item>
          <el-form-item label="单笔最大">
            <el-input-number v-model="form.maxAmount" :min="0" :precision="2" :value-on-clear="null" placeholder="不填则不限" style="width: 100%" />
          </el-form-item>
        </template>
        <el-form-item label="日收金额">
          <el-input-number v-model="form.dailyAmountLimit" :min="0" :precision="2" :value-on-clear="null" placeholder="不填则不限" style="width: 100%" />
        </el-form-item>
        <el-form-item label="日收笔数">
          <el-input-number v-model="form.dailyCountLimit" :min="0" :precision="0" :value-on-clear="null" placeholder="不填则不限" style="width: 100%" />
        </el-form-item>
        <el-form-item label="累计笔数">
          <el-input-number v-model="form.totalCountLimit" :min="0" :precision="0" :value-on-clear="null" placeholder="不填则不限" style="width: 100%" />
        </el-form-item>
        <el-form-item label="连续失败上限">
          <el-input-number v-model="form.maxFailStreak" :min="0" :precision="0" :value-on-clear="null" placeholder="不填则不自动关闭" style="width: 100%" />
        </el-form-item>
        <el-form-item label="接单">
          <el-switch v-model="form.acceptStatus" :active-value="1" :inactive-value="0" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" maxlength="200" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="visible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="previewVisible" title="收款码" width="360px" @closed="revokePreview">
      <img v-if="previewUrl" class="qr-preview is-large" :src="previewUrl" alt="收款码">
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'CodeMerchantAccounts' })
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { codeMerchantPortalApi } from '@/api/codeMerchantPortal'
import type { CodeMerchantAccount, CodeMerchantAccountForm } from '@/types'
import { formatCnyYuan } from '@/utils/amountFormat'

const CODE_TYPES = [
  { code: 'alipay_transfer', name: '账号转账', accountRequired: true, qr: false, auth: [] as string[], bank: false, aa: false },
  { code: 'alipay_scan', name: '扫码付', accountRequired: false, qr: true, auth: ['authorized', 'basic'], bank: false, aa: false },
  { code: 'alipay_auto_copy', name: '自动复制', accountRequired: true, qr: false, auth: ['authorized', 'basic', 'cert'], bank: false, aa: false },
  { code: 'alipay_scan2', name: '扫码付2', accountRequired: false, qr: true, auth: ['authorized', 'basic'], bank: false, aa: false },
  { code: 'alipay_aa', name: 'AA收款', accountRequired: false, qr: true, auth: [] as string[], bank: false, aa: true },
  { code: 'bank_card', name: '银行卡', accountRequired: true, qr: false, auth: [] as string[], bank: true, aa: false },
]

const AUTH_LABEL: Record<string, string> = {
  authorized: '授权模式',
  basic: '基础模式',
  cert: '上传证书模式',
}

const activeType = ref(CODE_TYPES[0].code)
const currentType = computed(() => typeOf(activeType.value))
const loading = ref(false)
const saving = ref(false)
const list = ref<CodeMerchantAccount[]>([])
const visible = ref(false)
const editing = ref<CodeMerchantAccount | null>(null)
const togglingId = ref<number | null>(null)
const previewUrl = ref('')
const previewVisible = ref(false)

const form = reactive({
  codeType: CODE_TYPES[0].code,
  accountName: '',
  accountNo: '',
  bankName: '',
  qrSource: 'image',
  qrLink: '',
  qrImageId: null as number | null,
  authMode: 'authorized',
  alipayUid: '',
  alipayAppId: '',
  alipayPublicKey: '',
  aaActualAmount: null as number | null,
  aaMatchAmount: null as number | null,
  totalCountLimit: null as number | null,
  minAmount: null as number | null,
  maxAmount: null as number | null,
  dailyAmountLimit: null as number | null,
  dailyCountLimit: null as number | null,
  maxFailStreak: null as number | null,
  acceptStatus: 1,
  remark: '',
})

const typeMeta = computed(() => typeOf(form.codeType))
const needsUid = computed(() => form.codeType === 'alipay_auto_copy' && (form.authMode === 'basic' || form.authMode === 'cert'))
const needsOpenPlatform = computed(() => form.authMode === 'basic' && ['alipay_scan', 'alipay_scan2', 'alipay_auto_copy'].includes(form.codeType))

function typeOf(code?: string | null) {
  return CODE_TYPES.find((item) => item.code === code) || CODE_TYPES[0]
}
function authLabel(mode?: string | null) {
  if (!mode) return '-'
  return AUTH_LABEL[mode] || mode
}
function limitAmount(n?: number | null) {
  if (n == null || Number(n) === 0) return '不限'
  return formatCnyYuan(n)
}
function limitCount(n?: number | null) {
  if (n == null || Number(n) === 0) return '不限'
  return String(n)
}
function emptyNumber(n?: number | null) {
  if (n == null || Number(n) === 0) return null
  return Number(n)
}
function revokePreview() {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  previewUrl.value = ''
}
function validQrLink(link: string) {
  return /^(https?:\/\/|alipays?:\/\/)/i.test(link)
}
function validImage(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    ElMessage.warning('仅支持 jpg、png、webp 图片')
    return false
  }
  if (file.size > 2 * 1024 * 1024) {
    ElMessage.warning('图片不能超过 2MB')
    return false
  }
  return true
}

async function load() {
  loading.value = true
  try {
    list.value = await codeMerchantPortalApi.listAccounts(activeType.value)
  } finally {
    loading.value = false
  }
}

function openForm(row: CodeMerchantAccount | null) {
  revokePreview()
  editing.value = row
  form.codeType = row?.codeType || activeType.value
  form.accountName = row?.accountName || ''
  form.accountNo = row?.accountNo || ''
  form.bankName = row?.bankName || ''
  form.qrSource = row?.qrSource || 'image'
  form.qrLink = row?.qrLink || ''
  form.qrImageId = row?.qrImageId ?? null
  form.authMode = row?.authMode || 'authorized'
  form.alipayUid = row?.alipayUid || ''
  form.alipayAppId = row?.alipayAppId || ''
  form.alipayPublicKey = row?.alipayPublicKey || ''
  form.aaActualAmount = emptyNumber(row?.aaActualAmount)
  form.aaMatchAmount = emptyNumber(row?.aaMatchAmount)
  form.totalCountLimit = emptyNumber(row?.totalCountLimit)
  form.minAmount = emptyNumber(row?.minAmount)
  form.maxAmount = emptyNumber(row?.maxAmount)
  form.dailyAmountLimit = emptyNumber(row?.dailyAmountLimit)
  form.dailyCountLimit = emptyNumber(row?.dailyCountLimit)
  form.maxFailStreak = emptyNumber(row?.maxFailStreak)
  form.acceptStatus = row?.acceptStatus ?? 1
  form.remark = row?.remark || ''
  visible.value = true
  if (row?.qrImageId && row.qrSource === 'image') previewQr(row.qrImageId, false)
}

async function onUploadImage(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file || !validImage(file)) return
  const result = await codeMerchantPortalApi.uploadQrImage(file)
  form.qrImageId = result.qrImageId
  if (result.qrLink) form.qrLink = result.qrLink
  revokePreview()
  previewUrl.value = URL.createObjectURL(file)
}

async function onParseImage(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file || !validImage(file)) return
  const result = await codeMerchantPortalApi.parseQrImage(file)
  form.qrLink = result.qrLink || ''
  if (!form.qrLink) ElMessage.warning('未能识别图片中的二维码')
}

async function previewQr(imageId: number, dialog = true) {
  const blob = await codeMerchantPortalApi.getQrImage(imageId)
  if (!blob || blob.size === 0 || blob.type.includes('json')) {
    ElMessage.warning('收款码图片不存在')
    return
  }
  revokePreview()
  previewUrl.value = URL.createObjectURL(blob)
  if (dialog) previewVisible.value = true
}

async function save() {
  const meta = typeMeta.value
  const accountName = form.accountName.trim()
  const accountNo = form.accountNo.trim()
  if (!accountName) {
    ElMessage.warning('请填写名称')
    return
  }
  if (meta.accountRequired && !accountNo) {
    ElMessage.warning(meta.bank ? '请填写银行卡号' : '请填写收款账号')
    return
  }
  if (meta.bank && !form.bankName.trim()) {
    ElMessage.warning('请填写银行名称')
    return
  }
  if (meta.qr) {
    if (!form.qrSource) {
      ElMessage.warning('请选择收款码方式')
      return
    }
    if (form.qrSource === 'image' && !form.qrImageId) {
      ElMessage.warning('请上传收款码图片')
      return
    }
    if ((form.qrSource === 'link' || form.qrSource === 'parse') && !validQrLink(form.qrLink.trim())) {
      ElMessage.warning('请填写正确的收款码链接')
      return
    }
  }
  if (needsUid.value && !form.alipayUid.trim()) {
    ElMessage.warning('请填写支付宝 UID')
    return
  }
  if (needsOpenPlatform.value && !/^\d{8,32}$/.test(form.alipayAppId.trim())) {
    ElMessage.warning('请填写正确的开放平台 APPID（纯数字）')
    return
  }
  if (needsOpenPlatform.value && !form.alipayPublicKey.trim()) {
    ElMessage.warning('请填写正确的开放平台支付宝公钥')
    return
  }
  if (meta.aa && (!(form.aaActualAmount && form.aaActualAmount > 0) || !(form.aaMatchAmount && form.aaMatchAmount > 0))) {
    ElMessage.warning('AA 收款的实际金额和匹配金额须大于 0')
    return
  }
  const min = Number(form.minAmount || 0)
  const max = Number(form.maxAmount || 0)
  if (!meta.aa && min > 0 && max > 0 && min > max) {
    ElMessage.warning('单笔最小金额不能大于最大金额')
    return
  }
  const payload: CodeMerchantAccountForm = {
    codeType: form.codeType,
    accountName,
    accountNo: accountNo || null,
    bankName: meta.bank ? form.bankName.trim() : null,
    acceptStatus: form.acceptStatus,
    remark: form.remark.trim(),
    totalCountLimit: form.totalCountLimit,
    dailyAmountLimit: form.dailyAmountLimit,
    dailyCountLimit: form.dailyCountLimit,
    maxFailStreak: form.maxFailStreak,
    minAmount: meta.aa ? 0 : form.minAmount,
    maxAmount: meta.aa ? 0 : form.maxAmount,
  }
  if (meta.qr) {
    payload.qrSource = form.qrSource
    payload.qrLink = form.qrLink.trim() || null
    payload.qrImageId = form.qrSource === 'image' ? form.qrImageId : null
  }
  if (meta.auth.length) payload.authMode = form.authMode
  if (needsUid.value) payload.alipayUid = form.alipayUid.trim()
  if (needsOpenPlatform.value) {
    payload.alipayAppId = form.alipayAppId.trim()
    payload.alipayPublicKey = form.alipayPublicKey.trim()
  }
  if (meta.aa) {
    payload.aaActualAmount = form.aaActualAmount
    payload.aaMatchAmount = form.aaMatchAmount
  }
  saving.value = true
  try {
    if (editing.value) await codeMerchantPortalApi.updateAccount(editing.value.id, payload)
    else await codeMerchantPortalApi.createAccount(payload)
    ElMessage.success('已保存')
    visible.value = false
    activeType.value = form.codeType
    load()
  } finally {
    saving.value = false
  }
}

async function toggleAccept(row: CodeMerchantAccount, acceptStatus: number) {
  togglingId.value = row.id
  try {
    await codeMerchantPortalApi.updateAcceptStatus(row.id, acceptStatus)
    row.acceptStatus = acceptStatus
    ElMessage.success(acceptStatus === 1 ? '已开启接单' : '已关闭接单')
  } catch {
    /* 拦截器已提示 */
  } finally {
    togglingId.value = null
  }
}

async function remove(row: CodeMerchantAccount) {
  try {
    await ElMessageBox.confirm(`确认删除收款号「${row.accountName}」？仍有等待支付的订单时无法删除。`, '删除收款号', { type: 'warning' })
  } catch {
    return
  }
  await codeMerchantPortalApi.deleteAccount(row.id)
  ElMessage.success('已删除')
  load()
}

onMounted(load)
</script>

<style scoped>
.sub { color: #334155; font-size: 12px; line-height: 1.4; }
.qr-preview { display: block; width: 160px; margin-top: 8px; }
.qr-preview.is-large { width: 280px; margin: 0 auto; }
</style>
