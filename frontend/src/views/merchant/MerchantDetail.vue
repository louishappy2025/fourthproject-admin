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
          <div class="detail-card-title">
            基本信息
            <div class="detail-card-actions">
              <span v-if="settleTime" class="settle-hint">每日 {{ settleTime }} 结算</span>
              <el-button v-if="canSettle" type="primary" plain size="small" :loading="settling" @click="handleSettle">结算</el-button>
              <el-button v-if="canSetSettleTime" type="primary" plain size="small" @click="settleTimeVisible = true">结算时间</el-button>
              <el-button v-if="canViewApiInfo" type="primary" plain size="small" @click="apiInfoDialogVisible = true">对接信息</el-button>
              <el-button v-if="canResetSecret" type="warning" plain size="small" :loading="resettingSecret" @click="resetSecret">重置密钥</el-button>
              <el-button v-if="canUpdate" type="warning" plain size="small" @click="loginAccountRef?.openResetPassword(merchantId, merchant.merchantName)">重置密码</el-button>
              <el-button v-if="canUpdate" type="danger" plain size="small" @click="loginAccountRef?.resetGoogle(merchantId, merchant.merchantName)">重置谷歌</el-button>
            </div>
          </div>
          <div class="detail-rows">
            <div class="detail-row"><span class="label">账号</span><span class="value mono">{{ merchant.account }}</span></div>
            <div class="detail-row"><span class="label">商户名称</span><span class="value">{{ merchant.merchantName }}</span></div>
            <div class="detail-row"><span class="label">分组</span><span class="value">{{ merchant.groupName || '-' }}</span></div>
            <div class="detail-row">
              <span class="label">收银台线路</span>
              <span class="value">{{ merchant.cashierLineName || '系统收银台域名' }}</span>
              <el-button v-if="canUpdate" type="primary" size="small" plain style="margin-left: 8px" @click="lineDialogVisible = true">修改</el-button>
            </div>
            <div class="detail-row"><span class="label">状态</span><el-tag :type="merchant.status ? 'success' : 'danger'" size="small">{{ merchant.status ? '启用' : '禁用' }}</el-tag></div>
            <div class="detail-row"><span class="label">接单</span><el-tag :type="merchant.orderEnabled ? 'success' : 'info'" size="small">{{ merchant.orderEnabled ? '开启' : '关闭' }}</el-tag></div>
            <div class="detail-row"><span class="label">实时通知</span><el-tag :type="merchant.realtimeEnabled ? 'success' : 'info'" size="small">{{ merchant.realtimeEnabled ? '开启' : '关闭' }}</el-tag></div>
            <div class="detail-row">
              <span class="label">预付</span>
              <span class="value amount">{{ formatCnyYuan(merchant.prepayCny) }}</span>
              <el-button v-if="canAdjustBalance" type="primary" size="small" plain style="margin-left: 8px" @click="openPrepayAdjustDialog">调额</el-button>
            </div>
            <div class="detail-row">
              <span class="label">余额</span>
              <span class="value amount-green">{{ formatCnyYuan(merchant.balance) }}</span>
              <el-button v-if="canAdjustBalance" type="primary" size="small" plain style="margin-left: 8px" @click="openAdjustDialog">调账</el-button>
            </div>
            <div class="detail-row">
              <span class="label">差额</span>
              <span class="value" :class="(displayDifference(merchant) ?? 0) < 0 ? 'amount-red' : 'amount'">{{ displayDifference(merchant) != null ? formatCnyYuan(displayDifference(merchant)) : '-' }}</span>
            </div>
            <div class="detail-row"><span class="label">提醒金额</span><span class="value">{{ formatCnyYuan(merchant.remindAmount) }}</span></div>
            <div class="detail-row"><span class="label">飞机群ID</span><span class="value mono">{{ merchant.airplaneGroupIds || '-' }}</span></div>
            <div class="detail-row"><span class="label">IP 白名单</span><span class="value small">{{ merchant.orderIpWhitelist || '-' }}</span></div>
            <div class="detail-row"><span class="label">校验 IP</span><el-tag :type="merchant.ipWhitelistEnabled === 0 ? 'info' : 'success'" size="small">{{ merchant.ipWhitelistEnabled === 0 ? '关闭' : '开启' }}</el-tag></div>
            <div class="detail-row"><span class="label">支付宝兜底</span><el-tag :type="merchant.alipayBankFallbackDisabled === 1 ? 'warning' : 'success'" size="small">{{ merchant.alipayBankFallbackDisabled === 1 ? '只匹配支付宝' : '允许银行卡' }}</el-tag></div>
            <div class="detail-row"><span class="label">新会员开关</span><el-tag :type="merchant.innerNewMemberEnabled === 1 ? 'success' : 'info'" size="small">{{ merchant.innerNewMemberEnabled === 1 ? '开启' : '关闭' }}</el-tag></div>
            <div class="detail-row"><span class="label">空单开关</span><el-tag :type="merchant.innerEmptyOrderEnabled === 1 ? 'success' : 'info'" size="small">{{ merchant.innerEmptyOrderEnabled === 1 ? '开启' : '关闭' }}</el-tag></div>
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
          <el-table :data="rates" size="small" style="width: 100%" :border="false" :row-class-name="rateRowClassName">
            <el-table-column label="产品" prop="productName" min-width="100" />
            <el-table-column label="商户费率" min-width="100">
              <template #default="{ row }">{{ formatPayMerchantRatePct(displayPayMerchantRate(row.merchantRate)) }}</template>
            </el-table-column>
            <el-table-column label="代理佣金" min-width="88" align="right">
              <template #default="{ row }">
                <span v-if="row.agentPayRate != null && row.agentPayRate > 0">{{ formatPayMerchantRatePct(row.agentPayRate) }}</span>
                <span v-else class="text-muted">—</span>
              </template>
            </el-table-column>
            <el-table-column label="单笔费" min-width="80" align="right">
              <template #default="{ row }">{{ row.singleFee > 0 ? formatCnyYuan(row.singleFee) : '-' }}</template>
            </el-table-column>
            <el-table-column label="下单金额" min-width="140" show-overflow-tooltip>
              <template #default="{ row }">{{ formatMerchantAmountLimit(row) }}</template>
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
    </div>

    <el-dialog v-model="prepayAdjustDialogVisible" title="支付商户预付调额" width="400px" :close-on-click-modal="false">
      <p class="dialog-hint">调整商户预付。正数增加，负数减少；不写入资金账本。预付可为负，表示商户欠平台。</p>
      <el-form ref="prepayAdjustFormRef" :model="prepayAdjustForm" label-width="90px">
        <el-form-item label="调额金额" prop="amount" :rules="[{ required: true, message: '请输入金额' }]">
          <el-input-number v-model="prepayAdjustForm.amount" :step="100" :precision="2" style="width: 100%" placeholder="正数增加，负数减少" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="prepayAdjustForm.remark" placeholder="商户可见，请勿填写内部信息" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="prepayAdjustDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="prepayAdjustSaving" @click="handlePrepayAdjust">确认调额</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="adjustDialogVisible" title="支付商户余额调账" width="400px" :close-on-click-modal="false">
      <p class="dialog-hint">调整当日余额。正数增加，负数减少。</p>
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

    <el-dialog v-model="rateDialogVisible" :title="editingRate?.id ? '编辑费率' : '新增费率'" width="720px" :close-on-click-modal="false">
      <el-form ref="rateFormRef" :model="rateForm" label-width="96px">
        <el-form-item label="支付产品" prop="productId">
          <el-select
            v-model="rateForm.productId"
            filterable
            placeholder="请选择"
            style="width: 100%"
            :disabled="!!editingRate?.id"
            @change="onRateProductChange"
          >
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
              :disabled="rateLockedByTiers"
              placeholder="如 13 表示 13%"
              style="width: 100%"
            />
            <span class="rate-suffix">%</span>
          </div>
          <p v-if="rateLockedByTiers" class="form-hint">已按档位设置费率</p>
          <p v-else class="form-hint">按百分比填写，如 13 表示 13%，须小于 100%。这是商户实际支付的总费率{{ rateAgentHint ? `，${rateAgentHint}` : '' }}{{ rateAmountMode === 'tiered' ? '。分档时，这里是未单独设置费率的档位所用的默认费率' : '' }}</p>
        </el-form-item>
        <el-form-item label="单笔费">
          <el-input-number v-model="rateForm.singleFee" :min="0" :precision="2" style="width: 100%" />
          <p class="form-hint">所属代理为按比例且设置了单笔费时，须大于代理单笔费。</p>
        </el-form-item>
        <el-form-item label="下单金额">
          <el-select v-model="rateAmountMode" style="width: 100%">
            <el-option label="跟随产品" value="follow" />
            <el-option label="区间" value="range" />
            <el-option label="固定金额" value="fixed" />
            <el-option label="分档" value="tiered" />
          </el-select>
          <p v-if="rateAmountMode === 'follow'" class="form-hint">使用产品金额{{ productLimitText ? `：${productLimitText}` : '' }}。单独设置后完全替代产品金额，可以更宽或更窄。通道单笔限额仍然生效。</p>
        </el-form-item>
        <template v-if="rateAmountMode === 'range'">
          <el-form-item label="最低金额">
            <el-input v-model="rateMinAmount" :placeholder="`留空不限，须大于 0，单位${moneyUnit()}`" />
          </el-form-item>
          <el-form-item label="最高金额">
            <el-input v-model="rateMaxAmount" :placeholder="`留空不限，须大于 0，单位${moneyUnit()}`" />
            <p class="form-hint">至少填一侧。单独设置后完全替代产品金额。通道单笔限额仍然生效。</p>
          </el-form-item>
        </template>
        <el-form-item v-else-if="rateAmountMode === 'fixed'" label="固定金额">
          <el-input v-model="rateFixedText" placeholder="如 100, 200, 500" />
          <p class="form-hint">1~50 个大于 0 的金额，重复值会去掉。下单金额必须与其中某一档完全一致。</p>
        </el-form-item>
        <el-form-item v-else-if="rateAmountMode === 'tiered'" label="金额档位">
          <AmountTierEditor v-model="rateAmountTiers" hint="1~50 档。固定金额不能重复，范围不能重叠（两端都含）。下单必须命中某一档。费率留空时，若产品同金额档位设了费率则用产品费率，否则用上面的默认费率。" />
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

    <PayMerchantApiInfoDialog
      v-model="apiInfoDialogVisible"
      :merchant-id="merchantId"
    />
    <MerchantNewSecretDialog ref="newSecretDialogRef" />
    <MerchantLoginAccountActions ref="loginAccountRef" kind="pay" />

    <CashierLineAssignDialog
      v-model="lineDialogVisible"
      :title="`设置线路 — ${merchant?.merchantName || ''}`"
      :current-line-id="merchant?.cashierLineId"
      :current-line-name="merchant?.cashierLineName"
      :saving="lineSaving"
      @confirm="saveCashierLine"
    />

    <SettleTimeDialog
      v-model="settleTimeVisible"
      title="商户自动结算"
      hint="到达设定时间后，系统会对该商户执行结算：余额并入预付并清零，并向绑定群发送报告、静默置顶（没有置顶权限时只发送）。与全局结算时间互相独立，可同时生效。"
      :fetch-time="fetchSettleTime"
      :save-time="saveSettleTime"
      @saved="onSettleTimeSaved"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { ArrowLeft, Plus } from '@element-plus/icons-vue'
import { payMerchantApi } from '@/api/merchant'
import { payProductApi } from '@/api/product'
import PayMerchantBatchRateDialog from '@/components/merchant/PayMerchantBatchRateDialog.vue'
import PayMerchantApiInfoDialog from '@/components/merchant/PayMerchantApiInfoDialog.vue'
import MerchantNewSecretDialog from '@/components/merchant/MerchantNewSecretDialog.vue'
import MerchantLoginAccountActions from '@/components/merchant/MerchantLoginAccountActions.vue'
import CashierLineAssignDialog from '@/components/merchant/CashierLineAssignDialog.vue'
import SettleTimeDialog from '@/components/common/SettleTimeDialog.vue'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import { formatBackendCnyYuan, formatCnyYuan } from '@/utils/amountFormat'
import AmountTierEditor from '@/components/common/AmountTierEditor.vue'
import { amountTiersToDrafts, buildMerchantAmountLimit, emptyAmountTierDraft, fixedAmountsToText, formatAmountLimit, formatMerchantAmountLimit, merchantAmountMode, merchantRateLockedByTiers, type AmountTierDraft, type MerchantAmountMode } from '@/utils/amountLimit'
import { moneyUnit } from '@/utils/settlement'
import { parseSettleTime } from '@/utils/settleTime'
import { resetMerchantApiSecret } from '@/utils/merchantSecret'
import {
  displayPayMerchantRate,
  payMerchantRateError,
  formatPayMerchantRatePct,
  formatAgentPayRateHint,
  pctInputToRate,
  rateToPctInput,
  suggestPayMerchantRate,
} from '@/utils/payMerchantRate'
import type {
  Merchant, MerchantRate, MerchantRateForm, MerchantBalanceAdjustReq,
  ProductOption,
} from '@/types'

const { canWrite, hasPermission } = useTenantBusinessWrite()
const canAdjustBalance = computed(() => canWrite.value && hasPermission('pay.merchant.adjust_balance'))
const canSetRate = computed(() => canWrite.value && hasPermission('pay.merchant.set_rate'))
const canUpdate = computed(() => canWrite.value && hasPermission('pay.merchant.update'))
const canViewApiInfo = computed(() => hasPermission('pay.merchant.view_api_info'))
const canResetSecret = computed(() => canWrite.value && hasPermission('pay.merchant.reset_secret_key'))
const loginAccountRef = ref<InstanceType<typeof MerchantLoginAccountActions> | null>(null)
const newSecretDialogRef = ref<InstanceType<typeof MerchantNewSecretDialog> | null>(null)
const resettingSecret = ref(false)
const canSettle = computed(() => canWrite.value && hasPermission('pay.merchant.settle'))
const canSetSettleTime = computed(() => canWrite.value && hasPermission('pay.merchant.set_settle_time'))
const route = useRoute()
const merchantId = Number(route.params.id)

const loading = ref(false)
const merchant = ref<Merchant | null>(null)
const rates = ref<MerchantRate[]>([])
const productOptions = ref<ProductOption[]>([])

const adjustDialogVisible = ref(false)
const adjustSaving = ref(false)
const adjustForm = reactive<MerchantBalanceAdjustReq>({ amount: 0, remark: '' })

const prepayAdjustDialogVisible = ref(false)
const prepayAdjustSaving = ref(false)
const prepayAdjustForm = reactive<MerchantBalanceAdjustReq>({ amount: 0, remark: '' })

const rateDialogVisible = ref(false)
const rateSaving = ref(false)
const batchRateDialogVisible = ref(false)
const apiInfoDialogVisible = ref(false)
const settling = ref(false)
const settleTimeVisible = ref(false)
const lineDialogVisible = ref(false)
const lineSaving = ref(false)
const settleTime = ref('')
const editingRate = ref<MerchantRate | null>(null)
const rateForm = reactive<MerchantRateForm>({ productId: undefined, merchantRate: 0, singleFee: 0 })
const rateAmountMode = ref<MerchantAmountMode>('follow')
const rateMinAmount = ref('')
const rateMaxAmount = ref('')
const rateFixedText = ref('')
const rateAmountTiers = ref<AmountTierDraft[]>([emptyAmountTierDraft()])
const productLimitText = ref('')
const merchantRatePct = computed({
  get: () => rateToPctInput(rateForm.merchantRate) ?? 0,
  set: (v: number | undefined | null) => {
    rateForm.merchantRate = pctInputToRate(v) ?? 0
  },
})

function rateLineProductId(rate: MerchantRate): number {
  return rate.productId ?? rate.payProductId ?? rate.withdrawProductId ?? 0
}

function rateRowClassName({ row }: { row: MerchantRate }): string {
  const pid = Number(route.query.productId)
  if (!pid || rateLineProductId(row) !== pid) return ''
  return 'rate-row-highlight'
}

function displayDifference(m: Pick<Merchant, 'difference' | 'prepayCny' | 'balance'>): number | null {
  if (m.difference != null) return Number(m.difference)
  if (m.prepayCny != null && m.balance != null) return Number(m.prepayCny) - Number(m.balance)
  return null
}

const boundProductIds = computed(() =>
  new Set(rates.value.map(rateLineProductId).filter(id => id > 0)),
)

const productOptionsForForm = computed(() => {
  if (editingRate.value) return productOptions.value
  return productOptions.value.filter(p => !boundProductIds.value.has(p.id))
})

const merchantAgentPayRate = computed(() => rates.value.find(r => r.agentPayRate != null)?.agentPayRate ?? null)

const rateAgentHint = computed(() => formatAgentPayRateHint(merchantAgentPayRate.value))
const rateLockedByTiers = computed(() => merchantRateLockedByTiers(rateAmountMode.value, rateAmountTiers.value))

async function loadData() {
  loading.value = true
  try {
    const [m, r] = await Promise.all([
      payMerchantApi.getDetail(merchantId),
      payMerchantApi.getRates(merchantId),
    ])
    merchant.value = m
    rates.value = r
    const highlightProductId = Number(route.query.productId)
    if (highlightProductId) {
      await nextTick()
      document.querySelector('.rate-row-highlight')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
    try {
      settleTime.value = parseSettleTime(await payMerchantApi.getSettleConfig(merchantId))
    } catch {
      settleTime.value = ''
    }
  } finally {
    loading.value = false
  }
}

function openAdjustDialog() {
  Object.assign(adjustForm, { amount: 0, remark: '' })
  adjustDialogVisible.value = true
}

function openPrepayAdjustDialog() {
  Object.assign(prepayAdjustForm, { amount: 0, remark: '' })
  prepayAdjustDialogVisible.value = true
}

async function handleAdjust() {
  adjustSaving.value = true
  try {
    const res = await payMerchantApi.adjustBalance(merchantId, adjustForm)
    ElMessage.success(`调账成功，余额：${formatBackendCnyYuan(res.balanceBefore)} → ${formatBackendCnyYuan(res.balanceAfter)}`)
    adjustDialogVisible.value = false
    if (merchant.value) {
      merchant.value.balance = res.balanceAfter
      if (merchant.value.prepayCny != null) {
        merchant.value.difference = Number(merchant.value.prepayCny) - Number(res.balanceAfter)
      }
    }
  } finally {
    adjustSaving.value = false
  }
}

async function handlePrepayAdjust() {
  prepayAdjustSaving.value = true
  try {
    const updated = await payMerchantApi.adjustPrepay(merchantId, prepayAdjustForm)
    ElMessage.success(`调额成功，预付：${formatCnyYuan(updated.prepayCny)}`)
    prepayAdjustDialogVisible.value = false
    merchant.value = updated
  } finally {
    prepayAdjustSaving.value = false
  }
}

function fillRateAmount(rate: MerchantRate | null) {
  rateAmountMode.value = merchantAmountMode(rate?.amountType)
  rateMinAmount.value = rate?.minAmount == null ? '' : String(rate.minAmount)
  rateMaxAmount.value = rate?.maxAmount == null ? '' : String(rate.maxAmount)
  rateFixedText.value = fixedAmountsToText(rate?.fixedAmounts)
  rateAmountTiers.value = rate?.amountType === 'tiered'
    ? amountTiersToDrafts(rate.amountTiers)
    : [emptyAmountTierDraft()]
}

async function loadProductLimit(productId?: number) {
  if (!productId) {
    productLimitText.value = ''
    return
  }
  try {
    const detail = await payProductApi.getDetail(productId)
    productLimitText.value = formatAmountLimit(detail)
  } catch {
    productLimitText.value = ''
  }
}

function openRateForm(rate: MerchantRate | null) {
  editingRate.value = rate
  if (rate) {
    Object.assign(rateForm, {
      productId: rateLineProductId(rate),
      merchantRate: displayPayMerchantRate(rate.merchantRate),
      singleFee: rate.singleFee ?? 0,
    })
  } else {
    Object.assign(rateForm, { productId: undefined, merchantRate: 0, singleFee: 0 })
  }
  fillRateAmount(rate)
  productLimitText.value = ''
  rateDialogVisible.value = true
  void loadProductLimit(rateForm.productId)
}

async function onRateProductChange(productId: number) {
  if (editingRate.value || !productId) return
  try {
    const detail = await payProductApi.getDetail(productId)
    rateForm.merchantRate = suggestPayMerchantRate(detail.defaultMerchantRate)
    rateForm.singleFee = detail.defaultSingleFee ?? 0
    productLimitText.value = formatAmountLimit(detail)
  } catch {
    /* 预填失败不影响手动输入 */
  }
}

async function saveRate() {
  if (!rateForm.productId) {
    ElMessage.warning('请选择产品')
    return
  }
  const keepExistingRate = rateLockedByTiers.value && !!editingRate.value
  if (!keepExistingRate) {
    const rateError = payMerchantRateError(rateForm.merchantRate, editingRate.value?.agentPayRate ?? merchantAgentPayRate.value)
    if (rateError) {
      ElMessage.warning(rateError)
      return
    }
  }
  let amountLimit
  try {
    amountLimit = buildMerchantAmountLimit({
      mode: rateAmountMode.value,
      minAmount: rateMinAmount.value,
      maxAmount: rateMaxAmount.value,
      fixedText: rateFixedText.value,
      tiers: rateAmountTiers.value,
    })
  } catch (error) {
    ElMessage.warning(error instanceof Error ? error.message : '下单金额不正确')
    return
  }
  rateSaving.value = true
  try {
    const payload: MerchantRateForm = {
      productId: rateForm.productId,
      singleFee: rateForm.singleFee,
      amountLimit,
    }
    if (!keepExistingRate) payload.merchantRate = rateForm.merchantRate
    await payMerchantApi.setRate(merchantId, payload)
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

function fetchSettleTime() {
  return payMerchantApi.getSettleConfig(merchantId)
}

function saveSettleTime(time: string) {
  return payMerchantApi.setSettleConfig(merchantId, { time })
}

function onSettleTimeSaved(time: string) {
  settleTime.value = time
}

async function saveCashierLine(lineId: number | null) {
  lineSaving.value = true
  try {
    const updated = await payMerchantApi.setCashierLine(merchantId, lineId)
    if (updated?.id) merchant.value = updated
    ElMessage.success('线路已保存')
    lineDialogVisible.value = false
  } finally {
    lineSaving.value = false
  }
}

async function handleSettle() {
  const name = merchant.value?.merchantName ?? ''
  try {
    await ElMessageBox.confirm(
      `确定对商户「${name}」执行今日结算？将把余额并入预付并清零，并向绑定的 Telegram 群发送报告、静默置顶（没有置顶权限时只发送；未配群则只做账务）。`,
      '确认结算',
      { type: 'warning', confirmButtonText: '确认结算' },
    )
  } catch {
    return
  }
  settling.value = true
  try {
    const updated = await payMerchantApi.settle(merchantId)
    if (updated?.id) merchant.value = updated
    else await loadData()
    ElMessage.success('结算完成')
  } finally {
    settling.value = false
  }
}

async function resetSecret() {
  if (!merchant.value) return
  resettingSecret.value = true
  try {
    const key = await resetMerchantApiSecret('pay', merchantId, merchant.value.merchantName)
    if (key) newSecretDialogRef.value?.open(key)
  } finally {
    resettingSecret.value = false
  }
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
.label { font-size: 13px; color: #334155; width: 80px; flex-shrink: 0; }
.value { font-size: 13px; color: #1e293b; }
.value.mono { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }
.value.small { font-size: 12px; word-break: break-all; }
.amount { color: #1e293b; font-weight: 600; }
.amount-green { color: #10b981; font-weight: 600; }
.amount-red { color: #ef4444; font-weight: 600; }
.text-muted { color: #334155; font-size: 12px; }
.form-hint { margin: 4px 0 0; font-size: 12px; color: #334155; line-height: 1.4; }
.rate-input { display: flex; align-items: center; gap: 8px; width: 100%; }
.rate-suffix { color: #334155; font-size: 13px; flex-shrink: 0; }
.dialog-hint { margin: 0 0 12px; font-size: 13px; color: #334155; line-height: 1.5; }
.settle-hint { font-size: 12px; font-weight: 400; color: #334155; }
:deep(.rate-row-highlight td) { background: #eff6ff !important; }
</style>
