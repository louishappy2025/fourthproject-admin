<template>
  <div class="page-container">
    <div class="page-title-bar">
      <div class="title-with-back">
        <el-button text :icon="ArrowLeft" @click="$router.back()">返回</el-button>
        <h2>支付商户详情</h2>
      </div>
    </div>

    <div v-loading="loading" class="detail-content">
      <div v-if="merchant" class="detail-grid">
        <div class="detail-card">
          <div class="detail-card-title">基本信息</div>
          <div class="detail-rows">
            <div class="detail-row"><span class="label">账号</span><span class="value mono">{{ merchant.account }}</span></div>
            <div class="detail-row"><span class="label">商户名称</span><span class="value">{{ merchant.merchantName }}</span></div>
            <div class="detail-row"><span class="label">状态</span><el-tag :type="merchant.status ? 'success' : 'danger'" size="small">{{ merchant.status ? '启用' : '禁用' }}</el-tag></div>
            <div class="detail-row"><span class="label">接单</span><el-tag :type="merchant.orderEnabled ? 'success' : 'info'" size="small">{{ merchant.orderEnabled ? '开启' : '关闭' }}</el-tag></div>
            <div class="detail-row"><span class="label">实时通知</span><el-tag :type="merchant.realtimeEnabled ? 'success' : 'info'" size="small">{{ merchant.realtimeEnabled ? '开启' : '关闭' }}</el-tag></div>
            <div class="detail-row">
              <span class="label">余额</span>
              <span class="value amount-green">{{ formatCnyYuan(merchant.balance) }}</span>
              <el-button v-if="canAdjustBalance" type="primary" size="small" plain style="margin-left: 8px" @click="openAdjustDialog">调账</el-button>
            </div>
            <div class="detail-row"><span class="label">提醒金额</span><span class="value">{{ formatCnyYuan(merchant.remindAmount) }}</span></div>
            <div class="detail-row"><span class="label">飞机群ID</span><span class="value mono">{{ merchant.airplaneGroupIds || '-' }}</span></div>
            <div class="detail-row"><span class="label">IP 白名单</span><span class="value small">{{ merchant.orderIpWhitelist || '-' }}</span></div>
            <div v-if="merchant.remark" class="detail-row"><span class="label">备注</span><span class="value">{{ merchant.remark }}</span></div>
            <div class="detail-row"><span class="label">创建时间</span><span class="value">{{ merchant.createdAt }}</span></div>
          </div>
        </div>

        <div class="detail-card">
          <div class="detail-card-title">
            产品费率
            <div v-if="canSetRate" class="detail-card-actions">
              <el-button type="primary" plain size="small" @click="batchRateDialogVisible = true">批量绑定</el-button>
              <el-button type="primary" size="small" :icon="Plus" @click="openRateForm(null)">新增费率</el-button>
            </div>
          </div>
          <el-table :data="rates" size="small" style="width: 100%" :border="false">
            <el-table-column label="产品" prop="productName" min-width="100" />
            <el-table-column label="商户费率" min-width="90">
              <template #default="{ row }">{{ (row.merchantRate * 100).toFixed(2) }}%</template>
            </el-table-column>
            <el-table-column label="单笔费" min-width="80" align="right">
              <template #default="{ row }">{{ row.singleFee > 0 ? formatCnyYuan(row.singleFee) : '-' }}</template>
            </el-table-column>
            <el-table-column label="操作" min-width="120" fixed="right">
              <template #default="{ row }">
                <div class="table-actions">
                  <el-button v-if="canSetRate" text type="warning" size="small" @click="openRateForm(row)">编辑</el-button>
                  <el-button v-if="canSetRate" text type="danger" size="small" @click="removeRate(row)">删除</el-button>
                </div>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>

      <div v-if="merchant" class="detail-card channel-card">
        <div class="detail-card-title">
          通道绑定
          <div v-if="canSetChannel" class="detail-card-actions">
            <el-button type="primary" plain size="small" @click="batchChannelDialogVisible = true">批量绑定</el-button>
          </div>
        </div>
        <p class="channel-hint">若存在启用的通道绑定，选路仅在这些通道中按权重加权随机；无绑定时回退到产品-通道路由。</p>
        <el-table v-loading="channelLoading" :data="merchantChannels" size="small" style="width: 100%" :border="false">
          <el-table-column label="通道" prop="channelName" min-width="140" />
          <el-table-column label="权重" prop="weight" width="80" align="center" />
          <el-table-column label="费率覆盖" min-width="90" align="right">
            <template #default="{ row }">{{ formatRateOverride(row.merchantRate) }}</template>
          </el-table-column>
          <el-table-column label="单笔费覆盖" min-width="90" align="right">
            <template #default="{ row }">{{ formatFeeOverride(row.singleFee) }}</template>
          </el-table-column>
          <el-table-column label="状态" width="72" align="center">
            <template #default="{ row }">
              <el-tag :type="row.status ? 'success' : 'info'" size="small">{{ row.status ? '启用' : '禁用' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column v-if="canSetChannel" label="操作" width="80" fixed="right" align="center">
            <template #default="{ row }">
              <el-button text type="danger" size="small" @click="removeChannel(row)">解绑</el-button>
            </template>
          </el-table-column>
        </el-table>
        <p v-if="!channelLoading && merchantChannels.length === 0" class="channel-empty">暂无通道绑定，选路时将按产品-通道默认规则</p>
      </div>
    </div>

    <el-dialog v-model="adjustDialogVisible" title="支付商户余额调账" width="400px" :close-on-click-modal="false">
      <el-form ref="adjustFormRef" :model="adjustForm" label-width="90px">
        <el-form-item label="调账金额" prop="amount" :rules="[{ required: true, message: '请输入金额' }]">
          <el-input-number v-model="adjustForm.amount" :step="100" :precision="2" style="width: 100%" placeholder="正数增加，负数减少" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="adjustForm.remark" placeholder="如：预付款入账" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="adjustDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="adjustSaving" @click="handleAdjust">确认调账</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="rateDialogVisible" :title="editingRate?.id ? '编辑费率' : '新增费率'" width="400px" :close-on-click-modal="false">
      <el-form ref="rateFormRef" :model="rateForm" label-width="90px">
        <el-form-item label="支付产品" prop="productId">
          <el-select v-model="rateForm.productId" filterable placeholder="请选择" style="width: 100%" :disabled="!!editingRate?.id">
            <el-option v-for="p in productOptionsForForm" :key="p.id" :label="p.productName" :value="p.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="商户费率">
          <el-input-number v-model="rateForm.merchantRate" :min="0" :max="1" :step="0.001" :precision="4" style="width: 100%" />
        </el-form-item>
        <el-form-item label="单笔费">
          <el-input-number v-model="rateForm.singleFee" :min="0" :precision="2" style="width: 100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="rateDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="rateSaving" @click="saveRate">保存</el-button>
      </template>
    </el-dialog>

    <PayMerchantBatchRateDialog
      v-model="batchRateDialogVisible"
      :merchant-id="merchantId"
      :merchant-name="merchant?.merchantName"
      @success="onBatchRatesSuccess"
    />

    <PayMerchantBatchChannelDialog
      v-model="batchChannelDialogVisible"
      :merchant-id="merchantId"
      :merchant-name="merchant?.merchantName"
      @success="loadChannels"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { ArrowLeft, Plus } from '@element-plus/icons-vue'
import { payMerchantApi } from '@/api/merchant'
import { payProductApi } from '@/api/product'
import PayMerchantBatchRateDialog from '@/components/merchant/PayMerchantBatchRateDialog.vue'
import PayMerchantBatchChannelDialog from '@/components/merchant/PayMerchantBatchChannelDialog.vue'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import { formatBackendCnyYuan, formatCnyYuan } from '@/utils/amountFormat'
import type {
  Merchant, MerchantRate, MerchantRateForm, MerchantBalanceAdjustReq,
  ProductOption, MerchantChannel,
} from '@/types'

const { canWrite, hasPermission } = useTenantBusinessWrite()
const canAdjustBalance = computed(() => canWrite.value && hasPermission('pay.merchant.adjust_balance'))
const canSetRate = computed(() => canWrite.value && hasPermission('pay.merchant.set_rate'))
const canSetChannel = computed(() => canWrite.value && hasPermission('pay.merchant.set_channel'))
const route = useRoute()
const merchantId = Number(route.params.id)

const loading = ref(false)
const merchant = ref<Merchant | null>(null)
const rates = ref<MerchantRate[]>([])
const productOptions = ref<ProductOption[]>([])
const merchantChannels = ref<MerchantChannel[]>([])
const channelLoading = ref(false)
const batchChannelDialogVisible = ref(false)

const adjustDialogVisible = ref(false)
const adjustSaving = ref(false)
const adjustForm = reactive<MerchantBalanceAdjustReq>({ amount: 0, remark: '' })

const rateDialogVisible = ref(false)
const rateSaving = ref(false)
const batchRateDialogVisible = ref(false)
const editingRate = ref<MerchantRate | null>(null)
const rateForm = reactive<MerchantRateForm>({ productId: undefined, merchantRate: 0, singleFee: 0 })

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
    const [m, r, channels] = await Promise.all([
      payMerchantApi.getDetail(merchantId),
      payMerchantApi.getRates(merchantId),
      payMerchantApi.getChannels(merchantId),
    ])
    merchant.value = m
    rates.value = r
    merchantChannels.value = channels
  } finally {
    loading.value = false
  }
}

async function loadChannels() {
  channelLoading.value = true
  try {
    merchantChannels.value = await payMerchantApi.getChannels(merchantId)
  } finally {
    channelLoading.value = false
  }
}

function formatRateOverride(val: number | null) {
  return val != null ? `${(val * 100).toFixed(2)}%` : '不覆盖'
}

function formatFeeOverride(val: number | null) {
  return val != null && val > 0 ? formatCnyYuan(val) : '不覆盖'
}

function openAdjustDialog() {
  Object.assign(adjustForm, { amount: 0, remark: '' })
  adjustDialogVisible.value = true
}

async function handleAdjust() {
  adjustSaving.value = true
  try {
    const res = await payMerchantApi.adjustBalance(merchantId, adjustForm)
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
      merchantRate: rate.merchantRate,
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
  rateSaving.value = true
  try {
    await payMerchantApi.setRate(merchantId, rateForm)
    ElMessage.success('费率保存成功')
    rateDialogVisible.value = false
    rates.value = await payMerchantApi.getRates(merchantId)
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
  await payMerchantApi.deleteRate(merchantId, row.id)
  ElMessage.success('已删除')
  rates.value = await payMerchantApi.getRates(merchantId)
}

async function onBatchRatesSuccess() {
  rates.value = await payMerchantApi.getRates(merchantId)
}

async function removeChannel(row: MerchantChannel) {
  try {
    await ElMessageBox.confirm(`确定解绑通道「${row.channelName}」？`, '解绑确认', { type: 'warning' })
  } catch {
    return
  }
  await payMerchantApi.deleteChannel(merchantId, row.channelId)
  ElMessage.success('已解绑')
  await loadChannels()
}

onMounted(() => {
  loadData()
  payProductApi.getOptions().then(r => { productOptions.value = r || [] }).catch(() => {})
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
.label { font-size: 13px; color: #64748b; width: 80px; flex-shrink: 0; }
.value { font-size: 13px; color: #1e293b; }
.value.mono { font-family: 'Courier New', monospace; font-size: 12px; color: #64748b; }
.value.small { font-size: 12px; word-break: break-all; }
.amount-green { color: #10b981; font-weight: 600; }
.channel-card { margin-top: 16px; }
.channel-hint { margin: -8px 0 12px; font-size: 12px; color: #94a3b8; line-height: 1.5; }
.channel-empty { margin: 12px 0 0; font-size: 13px; color: #94a3b8; text-align: center; }
</style>
