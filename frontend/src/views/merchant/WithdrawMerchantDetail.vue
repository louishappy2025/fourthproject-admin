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
        <!-- 基本信息 -->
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
              <span class="value amount-green">{{ merchant.balance != null ? `¥${merchant.balance.toFixed(2)}` : '-' }}</span>
              <el-button v-if="canAdjustBalance" type="primary" size="small" plain style="margin-left: 8px" @click="openAdjustDialog">调账</el-button>
            </div>
            <div class="detail-row"><span class="label">提醒金额</span><span class="value">{{ merchant.remindAmount != null ? `¥${merchant.remindAmount.toFixed(2)}` : '-' }}</span></div>
            <div class="detail-row"><span class="label">飞机群ID</span><span class="value mono">{{ merchant.airplaneGroupId || '-' }}</span></div>
            <div class="detail-row"><span class="label">IP 白名单</span><span class="value small">{{ merchant.orderIpWhitelist || '-' }}</span></div>
            <div class="detail-row"><span class="label">自动撤单</span><span class="value">{{ merchant.cancelTimeoutMinutes != null && merchant.cancelTimeoutMinutes > 0 ? `超时 ${merchant.cancelTimeoutMinutes} 分钟` : '未启用' }}</span></div>
            <div class="detail-row"><span class="label">创建时间</span><span class="value">{{ merchant.createdAt }}</span></div>
          </div>
        </div>

        <!-- 费率设置 -->
        <div class="detail-card">
          <div class="detail-card-title">
            费率设置
            <el-button v-if="canSetRate" type="primary" size="small" :icon="Plus" style="margin-left: auto" @click="openRateForm(null)">新增费率</el-button>
          </div>
          <el-table :data="rates" size="small" style="width: 100%" :border="false">
            <el-table-column label="产品" prop="productName" min-width="100" />
            <el-table-column label="商户费率" prop="merchantRate" min-width="90">
              <template #default="{ row }">{{ (row.merchantRate * 100).toFixed(2) }}%</template>
            </el-table-column>
            <el-table-column label="代理费率" prop="agentRate" min-width="90">
              <template #default="{ row }">{{ (row.agentRate * 100).toFixed(2) }}%</template>
            </el-table-column>
            <el-table-column label="保护" min-width="70" align="center">
              <template #default="{ row }">
                <el-tag :type="row.protectEnable ? 'success' : 'info'" size="small">{{ row.protectEnable ? '是' : '否' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" min-width="120" fixed="right">
              <template #default="{ row }">
                <el-button v-if="canSetRate" text type="warning" size="small" @click="openRateForm(row)">编辑</el-button>
                <el-button v-if="canSetRate" text type="danger" size="small" @click="removeRate(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>
    </div>

    <!-- 调账弹窗 -->
    <el-dialog v-model="adjustDialogVisible" title="代付商户余额调账" width="400px" :close-on-click-modal="false">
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

    <!-- 费率编辑弹窗 -->
    <el-dialog v-model="rateDialogVisible" :title="editingRate?.id ? '编辑费率' : '新增费率'" width="400px">
      <el-form ref="rateFormRef" :model="rateForm" label-width="90px">
        <el-form-item label="代付产品" prop="productId">
          <el-select v-model="rateForm.productId" filterable placeholder="请选择" style="width: 100%" :disabled="!!editingRate?.id">
            <el-option v-for="p in productOptions" :key="p.id" :label="p.productName" :value="p.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="商户费率">
          <el-input-number v-model="rateForm.merchantRate" :min="0" :max="1" :step="0.001" :precision="4" style="width: 100%" />
        </el-form-item>
        <el-form-item label="代理费率">
          <el-input-number v-model="rateForm.agentRate" :min="0" :max="1" :step="0.001" :precision="4" style="width: 100%" />
        </el-form-item>
        <el-form-item label="保护启用">
          <el-switch v-model="rateForm.protectEnable" :active-value="1" :inactive-value="0" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="rateDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="rateSaving" @click="saveRate">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { ArrowLeft, Plus } from '@element-plus/icons-vue'
import { withdrawMerchantApi } from '@/api/merchant'
import { withdrawProductApi } from '@/api/product'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import type { Merchant, MerchantRate, MerchantRateForm, MerchantBalanceAdjustReq, ProductOption } from '@/types'

const { canWrite, hasPermission } = useTenantBusinessWrite()
/** 调账按钮：需要 withdraw.merchant.adjust_balance 权限（且非超管） */
const canAdjustBalance = computed(() => canWrite.value && hasPermission('withdraw.merchant.adjust_balance'))
/** 费率操作按钮：需要 withdraw.merchant.set_rate 权限（且非超管） */
const canSetRate = computed(() => canWrite.value && hasPermission('withdraw.merchant.set_rate'))
const route = useRoute()
const merchantId = Number(route.params.id)

const loading = ref(false)
const merchant = ref<Merchant | null>(null)
const rates = ref<MerchantRate[]>([])

const adjustDialogVisible = ref(false)
const adjustSaving = ref(false)
const adjustFormRef = ref()
const adjustForm = reactive<MerchantBalanceAdjustReq>({ amount: 0, remark: '' })

const rateDialogVisible = ref(false)
const rateSaving = ref(false)
const editingRate = ref<MerchantRate | null>(null)
const rateFormRef = ref()
const rateForm = reactive<MerchantRateForm>({ productId: 0, merchantRate: 0, agentRate: 0, protectEnable: 0 })
const productOptions = ref<ProductOption[]>([])

function rateLineProductId(rate: MerchantRate): number {
  return rate.productId ?? rate.payProductId ?? rate.withdrawProductId ?? 0
}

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
    ElMessage.success(`调账成功，余额：¥${res.balanceBefore.toFixed(2)} → ¥${res.balanceAfter.toFixed(2)}`)
    adjustDialogVisible.value = false
    if (merchant.value) merchant.value.balance = res.balanceAfter
  } finally {
    adjustSaving.value = false
  }
}

function openRateForm(rate: MerchantRate | null) {
  editingRate.value = rate
  if (rate) {
    Object.assign(rateForm, { productId: rateLineProductId(rate), merchantRate: rate.merchantRate, agentRate: rate.agentRate, protectEnable: rate.protectEnable })
  } else {
    Object.assign(rateForm, { productId: 0, merchantRate: 0, agentRate: 0, protectEnable: 0 })
  }
  rateDialogVisible.value = true
}

async function saveRate() {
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

onMounted(() => {
  loadData()
  withdrawProductApi.getOptions().then(r => { productOptions.value = r || [] }).catch(() => {})
})
</script>

<style scoped>
.detail-content { min-height: 200px; }
.detail-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.detail-card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
.detail-card-title { font-size: 14px; font-weight: 600; color: #475569; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid #f1f5f9; display: flex; align-items: center; }
.detail-rows { display: flex; flex-direction: column; gap: 12px; }
.detail-row { display: flex; align-items: center; gap: 16px; }
.label { font-size: 13px; color: #64748b; width: 80px; flex-shrink: 0; }
.value { font-size: 13px; color: #1e293b; }
.value.mono { font-family: 'Courier New', monospace; font-size: 12px; color: #64748b; }
.value.small { font-size: 12px; word-break: break-all; }
.amount-green { color: #10b981; font-weight: 600; }
</style>
