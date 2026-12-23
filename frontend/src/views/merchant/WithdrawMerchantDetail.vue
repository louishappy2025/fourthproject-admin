<template>
  <div class="page-container">
    <div class="page-title-bar">
      <div class="title-with-back">
        <el-button text :icon="ArrowLeft" @click="$router.back()">返回</el-button>
        <h2>代付商户详情</h2>
      </div>
    </div>

    <div v-loading="loading" class="detail-content">
      <div v-if="merchant" class="detail-grid">
        <div class="detail-card">
          <div class="detail-card-title">
            基本信息
            <div class="detail-card-actions">
              <el-button v-if="canResetSecret" type="warning" plain size="small" :loading="resettingSecret" @click="resetSecret">重置密钥</el-button>
              <el-button v-if="canUpdate" type="warning" plain size="small" @click="loginAccountRef?.openResetPassword(merchantId, merchant.merchantName)">重置密码</el-button>
              <el-button v-if="canUpdate" type="danger" plain size="small" @click="loginAccountRef?.resetGoogle(merchantId, merchant.merchantName)">重置谷歌</el-button>
            </div>
          </div>
          <div class="detail-rows">
            <div class="detail-row"><span class="label">账号</span><span class="value mono">{{ merchant.account }}</span></div>
            <div class="detail-row"><span class="label">商户名称</span><span class="value">{{ merchant.merchantName }}</span></div>
            <div class="detail-row"><span class="label">分组</span><span class="value">{{ merchant.groupName || '-' }}</span></div>
            <div class="detail-row"><span class="label">状态</span><el-tag :type="merchant.status ? 'success' : 'danger'" size="small">{{ merchant.status ? '启用' : '禁用' }}</el-tag></div>
            <div class="detail-row"><span class="label">接单</span><el-tag :type="merchant.orderEnabled ? 'success' : 'info'" size="small">{{ merchant.orderEnabled ? '开启' : '关闭' }}</el-tag></div>
            <div class="detail-row"><span class="label">实时通知</span><el-tag :type="merchant.realtimeEnabled ? 'success' : 'info'" size="small">{{ merchant.realtimeEnabled ? '开启' : '关闭' }}</el-tag></div>
            <div class="detail-row"><span class="label">手动提交</span><el-tag :type="merchant.manualSubmitEnabled ? 'success' : 'info'" size="small">{{ merchant.manualSubmitEnabled ? '允许' : '禁止' }}</el-tag></div>
            <div class="detail-row">
              <span class="label">余额</span>
              <span class="value amount-green">{{ formatCnyYuan(merchant.balance) }}</span>
              <el-button v-if="canAdjustBalance" type="primary" size="small" plain style="margin-left: 8px" @click="openAdjustDialog">调账</el-button>
            </div>
            <div class="detail-row"><span class="label">提醒金额</span><span class="value">{{ formatCnyYuan(merchant.remindAmount) }}</span></div>
            <div class="detail-row"><span class="label">飞机群ID</span><span class="value mono">{{ merchant.airplaneGroupIds || '-' }}</span></div>
            <div class="detail-row"><span class="label">IP 白名单</span><span class="value small">{{ merchant.orderIpWhitelist || '-' }}</span></div>
            <div class="detail-row"><span class="label">超时撤单</span><span class="value">{{ merchant.cancelTimeoutMinutes != null && merchant.cancelTimeoutMinutes > 0 ? `超时 ${merchant.cancelTimeoutMinutes} 分钟` : '不处理' }}</span></div>
            <div class="detail-row"><span class="label">自动驳回</span><span class="value">{{ merchant.autoRejectSeconds != null && merchant.autoRejectSeconds > 0 ? `超时 ${merchant.autoRejectSeconds} 秒` : '未启用' }}</span></div>
            <div class="detail-row"><span class="label">指定驳回</span><span class="value">{{ formatRejectRules(merchant.autoRejectAmountRules) }}</span></div>
            <div class="detail-row"><span class="label">延迟转发</span><span class="value">{{ formatAutoForward(merchant) }}</span></div>
            <div class="detail-row"><span class="label">指定延迟</span><span class="value">{{ formatRejectRules(merchant.autoForwardDelayAmountRules) }}</span></div>
            <div class="detail-row"><span class="label">订单反查</span><el-tag :type="merchant.reverseQueryEnabled ? 'success' : 'info'" size="small">{{ merchant.reverseQueryEnabled ? '开启' : '关闭' }}</el-tag></div>
            <template v-if="merchant.reverseQueryEnabled">
              <div class="detail-row"><span class="label">反查地址</span><span class="value small">{{ merchant.reverseQueryUrl || '-' }}</span></div>
              <div class="detail-row"><span class="label">反查商户号</span><span class="value mono">{{ merchant.reverseQueryMerchantNo || '-' }}</span></div>
              <div class="detail-row"><span class="label">汇款方 ID</span><span class="value mono">{{ merchant.reverseQueryRemitId || '-' }}</span></div>
              <div class="detail-row"><span class="label">AES 密钥</span><span class="value mono">{{ merchant.reverseQueryAesKey || '-' }}</span></div>
              <div class="detail-row"><span class="label">MD5 密钥</span><span class="value mono">{{ merchant.reverseQueryMd5Key || '-' }}</span></div>
            </template>
            <div class="detail-row"><span class="label">创建时间</span><span class="value">{{ merchant.createdAt }}</span></div>
          </div>
        </div>

        <div class="detail-card">
          <div class="detail-card-title">
            产品费率
            <el-button v-if="canSetRate" type="primary" size="small" :icon="Plus" style="margin-left: auto" @click="openRateForm(null)">新增费率</el-button>
          </div>
          <el-table :data="rates" size="small" style="width: 100%" :border="false">
            <el-table-column label="产品" prop="productName" min-width="100" />
            <el-table-column label="商户费率" min-width="90">
              <template #default="{ row }">{{ (row.merchantRate * 100).toFixed(2) }}%</template>
            </el-table-column>
            <el-table-column label="单笔费" min-width="80" align="right">
              <template #default="{ row }">{{ row.singleFee > 0 ? formatCnyYuan(row.singleFee) : '-' }}</template>
            </el-table-column>
            <el-table-column label="操作" min-width="180" fixed="right">
              <template #default="{ row }">
                <div class="table-actions">
                  <el-button text type="primary" size="small" @click="openChannelDialog(row)">通道</el-button>
                  <el-button v-if="canSetRate" text type="warning" size="small" @click="openRateForm(row)">编辑</el-button>
                  <el-button v-if="canSetRate" text type="danger" size="small" @click="removeRate(row)">删除</el-button>
                </div>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>
    </div>

    <el-dialog v-model="adjustDialogVisible" title="代付商户余额调账" width="400px" :close-on-click-modal="false">
      <el-form ref="adjustFormRef" :model="adjustForm" label-width="90px">
        <el-form-item label="调账金额" prop="amount" :rules="[{ required: true, message: '请输入金额' }]">
          <el-input-number v-model="adjustForm.amount" :step="100" :precision="2" style="width: 100%" placeholder="正数增加，负数减少" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="adjustForm.remark" placeholder="商户可见，请勿填写内部信息" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="adjustDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="adjustSaving" @click="handleAdjust">确认调账</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="rateDialogVisible" :title="editingRate?.id ? '编辑费率' : '新增费率'" width="400px" :close-on-click-modal="false">
      <el-form ref="rateFormRef" :model="rateForm" label-width="90px">
        <el-form-item label="代付产品" prop="productId">
          <el-select v-model="rateForm.productId" filterable placeholder="请选择" style="width: 100%" :disabled="!!editingRate?.id">
            <el-option v-for="p in productOptionsForForm" :key="p.id" :label="p.productName" :value="p.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="商户费率">
          <div class="rate-input">
            <el-input-number
              v-model="merchantRatePct"
              :min="0"
              :max="99.99"
              :step="0.01"
              :precision="2"
              placeholder="如 13 表示 13%"
              style="width: 100%"
            />
            <span class="rate-suffix">%</span>
          </div>
          <p class="form-hint">按百分比填写，如 13 表示 13%，须小于 100%。这是商户实际支付的总费率。所属代理为按点数时不能低于代理佣金；为按比例时不限制费率。</p>
        </el-form-item>
        <el-form-item label="单笔费">
          <el-input-number v-model="rateForm.singleFee" :min="0" :precision="2" style="width: 100%" />
          <p class="form-hint">所属代理为按比例且设置了单笔费时，须大于代理单笔费。</p>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="rateDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="rateSaving" @click="saveRate">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="channelDialogVisible"
      :title="`${channelProductName || '产品'} — 通道优先绑定`"
      width="560px"
      :close-on-click-modal="false"
      @closed="resetChannelForm"
    >
      <div v-if="canSetChannel" class="channel-form-row">
        <el-select
          v-model="channelForm.channelId"
          filterable
          clearable
          placeholder="选择通道"
          style="flex: 1"
          :disabled="!!editingChannel"
        >
          <el-option v-for="c in channelOptionsForForm" :key="c.id" :label="c.channelName" :value="c.id" />
        </el-select>
        <el-input-number v-model="channelForm.weight" :min="1" :max="10000" :step="1" placeholder="权重" style="width: 120px" />
        <el-button type="primary" :loading="channelSaving" @click="saveChannel">{{ editingChannel ? '更新' : '绑定' }}</el-button>
        <el-button v-if="editingChannel" @click="resetChannelForm">取消编辑</el-button>
      </div>
      <div v-if="canSetChannel" class="channel-form-row">
        <el-select v-model="importGroupIds" multiple filterable clearable collapse-tags collapse-tags-tooltip placeholder="从商户分组导入（可多选）" style="flex: 1">
          <el-option v-for="g in groupOptions" :key="g.id" :label="g.groupName" :value="g.id" />
        </el-select>
        <el-button :loading="importing" :disabled="!importGroupIds.length" @click="importFromGroup">导入</el-button>
      </div>
      <p v-if="canSetChannel" class="form-hint">可一次选多个分组，通道取并集；相同通道只导入一次，已绑定的会跳过，不覆盖现有权重。</p>
      <el-table v-loading="channelLoading" :data="productChannels" size="small" style="width: 100%; margin-top: 12px">
        <el-table-column label="通道" prop="channelName" min-width="140" />
        <el-table-column label="权重" prop="weight" width="80" align="center" />
        <el-table-column v-if="canSetChannel" label="操作" min-width="140" align="center">
          <template #default="{ row }">
            <div class="table-actions">
              <el-button text type="warning" size="small" @click="editChannel(row)">编辑</el-button>
              <el-button text type="danger" size="small" @click="removeChannel(row)">解绑</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>
      <p v-if="!channelLoading && productChannels.length === 0" class="channel-empty">暂无通道绑定，选路时将按系统默认规则</p>
    </el-dialog>
    <MerchantLoginAccountActions ref="loginAccountRef" kind="withdraw" />
    <MerchantNewSecretDialog ref="newSecretDialogRef" />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { ArrowLeft, Plus } from '@element-plus/icons-vue'
import { withdrawMerchantApi } from '@/api/merchant'
import { merchantGroupApi } from '@/api/system'
import MerchantLoginAccountActions from '@/components/merchant/MerchantLoginAccountActions.vue'
import MerchantNewSecretDialog from '@/components/merchant/MerchantNewSecretDialog.vue'
import { withdrawProductApi } from '@/api/product'
import { withdrawChannelApi } from '@/api/channel'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import { formatBackendCnyYuan, formatCnyYuan } from '@/utils/amountFormat'
import { fixedAmountsToText } from '@/utils/amountLimit'
import { resetMerchantApiSecret } from '@/utils/merchantSecret'
import { payMerchantRateError, pctInputToRate, rateToPctInput } from '@/utils/payMerchantRate'
import type {
  AutoForwardDelayAmountRule,
  AutoRejectAmountRule,
  Merchant, MerchantRate, MerchantRateForm, MerchantBalanceAdjustReq,
  ProductOption, ChannelOption, MerchantProductChannel, MerchantProductChannelForm, MerchantGroup,
} from '@/types'

const { canWrite, hasPermission } = useTenantBusinessWrite()
const canUpdate = computed(() => canWrite.value && hasPermission('withdraw.merchant.update'))
const canResetSecret = computed(() => canWrite.value && hasPermission('withdraw.merchant.reset_secret_key'))
const canAdjustBalance = computed(() => canWrite.value && hasPermission('withdraw.merchant.adjust_balance'))
const loginAccountRef = ref<InstanceType<typeof MerchantLoginAccountActions> | null>(null)
const newSecretDialogRef = ref<InstanceType<typeof MerchantNewSecretDialog> | null>(null)
const resettingSecret = ref(false)
const canSetRate = computed(() => canWrite.value && hasPermission('withdraw.merchant.set_rate'))
const canSetChannel = computed(() => canWrite.value && hasPermission('withdraw.merchant.set_channel'))
const route = useRoute()
const merchantId = Number(route.params.id)

const loading = ref(false)
const merchant = ref<Merchant | null>(null)

function formatRejectRules(rules?: AutoRejectAmountRule[] | AutoForwardDelayAmountRule[] | null) {
  if (!rules?.length) return '未设置'
  return rules.map(rule => {
    const parts: string[] = []
    if (rule.minAmount != null || rule.maxAmount != null) {
      parts.push(`区间 ${rule.minAmount == null ? '不限' : rule.minAmount} ~ ${rule.maxAmount == null ? '不限' : rule.maxAmount}`)
    }
    if (rule.fixedAmounts?.length) parts.push(`固定 ${rule.fixedAmounts.join('、')}`)
    return `${parts.join(' 或 ')}：${rule.seconds} 秒`
  }).join('；')
}

function formatAutoForward(row: Merchant) {
  const minBlank = row.autoForwardAmountMin == null || row.autoForwardAmountMin === ''
  const maxBlank = row.autoForwardAmountMax == null || row.autoForwardAmountMax === ''
  const fixed = fixedAmountsToText(row.autoForwardFixedAmounts)
  if (minBlank && maxBlank && !fixed) return '不限'
  const parts: string[] = []
  if (!minBlank || !maxBlank) {
    parts.push(`区间 ${minBlank ? '不限' : row.autoForwardAmountMin} ~ ${maxBlank ? '不限' : row.autoForwardAmountMax}`)
  }
  if (fixed) parts.push(`固定额度 ${fixed}`)
  return parts.join('；')
}
const rates = ref<MerchantRate[]>([])
const productOptions = ref<ProductOption[]>([])
const channelOptions = ref<ChannelOption[]>([])

const channelDialogVisible = ref(false)
const channelLoading = ref(false)
const channelSaving = ref(false)
const channelProductId = ref(0)
const channelProductName = ref('')
const productChannels = ref<MerchantProductChannel[]>([])
const editingChannel = ref<MerchantProductChannel | null>(null)
const channelForm = reactive<MerchantProductChannelForm>({ channelId: undefined, weight: 100 })
const groupOptions = ref<MerchantGroup[]>([])
const importGroupIds = ref<number[]>([])
const importing = ref(false)

const boundChannelIds = computed(() => new Set(productChannels.value.map(c => c.channelId)))

const channelOptionsForForm = computed(() => {
  if (editingChannel.value) return channelOptions.value
  return channelOptions.value.filter(c => !boundChannelIds.value.has(c.id))
})

const adjustDialogVisible = ref(false)
const adjustSaving = ref(false)
const adjustForm = reactive<MerchantBalanceAdjustReq>({ amount: 0, remark: '' })

const rateDialogVisible = ref(false)
const rateSaving = ref(false)
const editingRate = ref<MerchantRate | null>(null)
const rateForm = reactive<MerchantRateForm>({ productId: undefined, merchantRate: 0, singleFee: 0 })
const merchantRatePct = computed({
  get: () => rateToPctInput(rateForm.merchantRate) ?? 0,
  set: (v: number | undefined | null) => {
    rateForm.merchantRate = pctInputToRate(v) ?? 0
  },
})

function rateLineProductId(rate: MerchantRate): number {
  return rate.productId ?? rate.payProductId ?? rate.withdrawProductId ?? 0
}

const boundProductIds = computed(() =>
  new Set(rates.value.map(rateLineProductId).filter(id => id > 0)),
)

const productOptionsForForm = computed(() => {
  if (editingRate.value) return productOptions.value
  return productOptions.value.filter(p => !boundProductIds.value.has(p.id))
})

async function loadData() {
  loading.value = true
  try {
    const [m, r] = await Promise.all([withdrawMerchantApi.getDetail(merchantId), withdrawMerchantApi.getRates(merchantId)])
    merchant.value = m
    rates.value = r
  } finally {
    loading.value = false
  }
}

function openAdjustDialog() {
  Object.assign(adjustForm, { amount: 0, remark: '' })
  adjustDialogVisible.value = true
}

async function handleAdjust() {
  adjustSaving.value = true
  try {
    const res = await withdrawMerchantApi.adjustBalance(merchantId, adjustForm)
    ElMessage.success(`调账成功，余额：${formatBackendCnyYuan(res.balanceBefore)} → ${formatBackendCnyYuan(res.balanceAfter)}`)
    adjustDialogVisible.value = false
    if (merchant.value) merchant.value.balance = res.balanceAfter
  } finally {
    adjustSaving.value = false
  }
}

function openRateForm(rate: MerchantRate | null) {
  editingRate.value = rate
  if (rate) {
    Object.assign(rateForm, {
      productId: rateLineProductId(rate),
      merchantRate: rate.merchantRate == null ? 0 : Number(rate.merchantRate),
      singleFee: rate.singleFee ?? 0,
    })
  } else {
    Object.assign(rateForm, { productId: undefined, merchantRate: 0, singleFee: 0 })
  }
  rateDialogVisible.value = true
}

async function saveRate() {
  if (!rateForm.productId) {
    ElMessage.warning('请选择产品')
    return
  }
  const rateError = payMerchantRateError(rateForm.merchantRate)
  if (rateError) {
    ElMessage.warning(rateError)
    return
  }
  rateSaving.value = true
  try {
    await withdrawMerchantApi.setRate(merchantId, rateForm)
    ElMessage.success('费率保存成功')
    rateDialogVisible.value = false
    rates.value = await withdrawMerchantApi.getRates(merchantId)
  } finally {
    rateSaving.value = false
  }
}

async function removeRate(row: MerchantRate) {
  try {
    await ElMessageBox.confirm('确定删除该产品的费率配置？', '删除费率', { type: 'warning' })
  } catch {
    return
  }
  await withdrawMerchantApi.deleteRate(merchantId, row.id)
  ElMessage.success('已删除')
  rates.value = await withdrawMerchantApi.getRates(merchantId)
}

function resetChannelForm() {
  editingChannel.value = null
  Object.assign(channelForm, { channelId: undefined, weight: 100 })
}

async function loadProductChannels() {
  if (!channelProductId.value) return
  channelLoading.value = true
  try {
    productChannels.value = await withdrawMerchantApi.getProductChannels(merchantId, channelProductId.value)
  } finally {
    channelLoading.value = false
  }
}

async function openChannelDialog(rate: MerchantRate) {
  channelProductId.value = rateLineProductId(rate)
  channelProductName.value = rate.productName ?? ''
  resetChannelForm()
  importGroupIds.value = merchant.value?.groupId ? [merchant.value.groupId] : []
  channelDialogVisible.value = true
  await Promise.all([loadProductChannels(), loadGroupOptions()])
}

async function loadGroupOptions() {
  try {
    groupOptions.value = await merchantGroupApi.getOptions() || []
  } catch { /* 下拉失败不影响主流程 */ }
}

async function importFromGroup() {
  if (!importGroupIds.value.length || !channelProductId.value) {
    ElMessage.warning('请至少选择一个商户分组')
    return
  }
  const names = groupOptions.value
    .filter(g => importGroupIds.value.includes(g.id))
    .map(g => g.groupName)
  const label = names.length ? names.join('、') : '所选分组'
  try {
    await ElMessageBox.confirm(
      `将「${label}」中当前产品的通道导入到本商户。多个分组取并集，相同通道只导入一次；已绑定的会跳过，不覆盖现有权重。`,
      '从分组导入',
      { type: 'info' },
    )
  } catch {
    return
  }
  importing.value = true
  try {
    const res = await withdrawMerchantApi.importProductChannelsFromGroup(merchantId, channelProductId.value, {
      groupIds: importGroupIds.value,
    })
    const added = res?.added ?? 0
    ElMessage.success(added > 0 ? `已导入 ${added} 条通道` : '没有可导入的新通道')
    await loadProductChannels()
  } finally {
    importing.value = false
  }
}

function editChannel(row: MerchantProductChannel) {
  editingChannel.value = row
  Object.assign(channelForm, { channelId: row.channelId, weight: row.weight })
}

async function saveChannel() {
  if (!channelForm.channelId) {
    ElMessage.warning('请选择通道')
    return
  }
  channelSaving.value = true
  try {
    await withdrawMerchantApi.setProductChannel(merchantId, channelProductId.value, {
      channelId: channelForm.channelId,
      weight: channelForm.weight,
    })
    ElMessage.success(editingChannel.value ? '权重已更新' : '通道已绑定')
    resetChannelForm()
    await loadProductChannels()
  } finally {
    channelSaving.value = false
  }
}

async function removeChannel(row: MerchantProductChannel) {
  try {
    await ElMessageBox.confirm(`确定解绑通道「${row.channelName}」？`, '解绑确认', { type: 'warning' })
  } catch {
    return
  }
  await withdrawMerchantApi.deleteProductChannel(merchantId, channelProductId.value, row.channelId)
  ElMessage.success('已解绑')
  if (editingChannel.value?.channelId === row.channelId) resetChannelForm()
  await loadProductChannels()
}

async function resetSecret() {
  if (!merchant.value) return
  resettingSecret.value = true
  try {
    const key = await resetMerchantApiSecret('withdraw', merchantId, merchant.value.merchantName)
    if (key) newSecretDialogRef.value?.open(key)
  } finally {
    resettingSecret.value = false
  }
}

onMounted(() => {
  loadData()
  withdrawProductApi.getOptions().then(r => { productOptions.value = r || [] }).catch(() => {})
  withdrawChannelApi.getOptions().then(r => { channelOptions.value = r || [] }).catch(() => {})
})
</script>

<style scoped>
.detail-content { min-height: 200px; }
.detail-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.detail-card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
.detail-card-title { font-size: 14px; font-weight: 600; color: #475569; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid #f1f5f9; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.detail-card-actions { display: flex; align-items: center; gap: 8px; margin-left: auto; flex-shrink: 0; }
.detail-rows { display: flex; flex-direction: column; gap: 12px; }
.detail-row { display: flex; align-items: center; gap: 16px; }
.label { font-size: 13px; color: #334155; width: 80px; flex-shrink: 0; }
.value { font-size: 13px; color: #1e293b; }
.value.mono { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }
.value.small { font-size: 12px; word-break: break-all; }
.amount-green { color: #10b981; font-weight: 600; }
.channel-form-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.channel-empty { margin: 12px 0 0; font-size: 13px; color: #334155; text-align: center; }
.form-hint { margin: 4px 0 0; font-size: 12px; color: #334155; line-height: 1.4; }
.rate-input { display: flex; align-items: center; gap: 8px; width: 100%; }
.rate-suffix { color: #334155; font-size: 13px; flex-shrink: 0; }
</style>
