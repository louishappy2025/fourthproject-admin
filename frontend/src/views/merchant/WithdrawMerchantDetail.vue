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
          <div class="detail-card-title">基本信息</div>
          <div class="detail-rows">
            <div class="detail-row"><span class="label">账号</span><span class="value mono">{{ merchant.account }}</span></div>
            <div class="detail-row"><span class="label">商户名称</span><span class="value">{{ merchant.merchantName }}</span></div>
            <div class="detail-row">
              <span class="label">统一费率</span>
              <span class="value">{{ merchant.merchantRate != null ? `${(merchant.merchantRate * 100).toFixed(2)}%` : '-' }}</span>
            </div>
            <div class="detail-row"><span class="label">状态</span><el-tag :type="merchant.status ? 'success' : 'danger'" size="small">{{ merchant.status ? '启用' : '禁用' }}</el-tag></div>
            <div class="detail-row"><span class="label">接单</span><el-tag :type="merchant.orderEnabled ? 'success' : 'info'" size="small">{{ merchant.orderEnabled ? '开启' : '关闭' }}</el-tag></div>
            <div class="detail-row"><span class="label">实时通知</span><el-tag :type="merchant.realtimeEnabled ? 'success' : 'info'" size="small">{{ merchant.realtimeEnabled ? '开启' : '关闭' }}</el-tag></div>
            <div class="detail-row">
              <span class="label">余额</span>
              <span class="value amount-green">{{ merchant.balance != null ? `¥${merchant.balance.toFixed(2)}` : '-' }}</span>
              <el-button v-if="canAdjustBalance" type="primary" size="small" plain style="margin-left: 8px" @click="openAdjustDialog">调账</el-button>
            </div>
            <div class="detail-row"><span class="label">提醒金额</span><span class="value">{{ merchant.remindAmount != null ? `¥${merchant.remindAmount.toFixed(2)}` : '-' }}</span></div>
            <div class="detail-row"><span class="label">飞机群ID</span><span class="value mono">{{ merchant.airplaneGroupIds || '-' }}</span></div>
            <div class="detail-row"><span class="label">IP 白名单</span><span class="value small">{{ merchant.orderIpWhitelist || '-' }}</span></div>
            <div class="detail-row"><span class="label">自动撤单</span><span class="value">{{ merchant.cancelTimeoutMinutes != null && merchant.cancelTimeoutMinutes > 0 ? `超时 ${merchant.cancelTimeoutMinutes} 分钟` : '未启用' }}</span></div>
            <div class="detail-row"><span class="label">创建时间</span><span class="value">{{ merchant.createdAt }}</span></div>
          </div>
        </div>

        <div class="detail-card">
          <div class="detail-card-title">
            已绑定产品
            <el-button v-if="canSetProduct" type="primary" size="small" :icon="Plus" style="margin-left: auto" @click="openBindDialog">绑定产品</el-button>
          </div>
          <el-table :data="products" size="small" style="width: 100%" :border="false">
            <el-table-column label="产品" prop="productName" min-width="120" />
            <el-table-column label="绑定时间" prop="createdAt" min-width="160" />
            <el-table-column label="操作" min-width="80" fixed="right">
              <template #default="{ row }">
                <el-button v-if="canSetProduct" text type="danger" size="small" @click="unbindProduct(row)">解绑</el-button>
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
          <el-input v-model="adjustForm.remark" placeholder="如：预付款入账" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="adjustDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="adjustSaving" @click="handleAdjust">确认调账</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="bindDialogVisible" title="绑定产品" width="400px" :close-on-click-modal="false">
      <el-form ref="bindFormRef" :model="bindForm" label-width="90px">
        <el-form-item label="代付产品" prop="productId" :rules="[{ required: true, message: '请选择产品' }]">
          <el-select v-model="bindForm.productId" filterable placeholder="请选择" style="width: 100%">
            <el-option
              v-for="p in availableProducts"
              :key="p.id"
              :label="p.productName"
              :value="p.id"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="bindDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="bindSaving" @click="handleBind">确认绑定</el-button>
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
import type { Merchant, MerchantProduct, MerchantBalanceAdjustReq, ProductOption } from '@/types'

const { canWrite, hasPermission } = useTenantBusinessWrite()
const canAdjustBalance = computed(() => canWrite.value && hasPermission('withdraw.merchant.adjust_balance'))
const canSetProduct = computed(() => canWrite.value && hasPermission('withdraw.merchant.set_product'))
const route = useRoute()
const merchantId = Number(route.params.id)

const loading = ref(false)
const merchant = ref<Merchant | null>(null)
const products = ref<MerchantProduct[]>([])
const productOptions = ref<ProductOption[]>([])

const adjustDialogVisible = ref(false)
const adjustSaving = ref(false)
const adjustForm = reactive<MerchantBalanceAdjustReq>({ amount: 0, remark: '' })

const bindDialogVisible = ref(false)
const bindSaving = ref(false)
const bindFormRef = ref()
const bindForm = reactive({ productId: undefined as number | undefined })

const boundProductIds = computed(() =>
  new Set(products.value.map(p => p.withdrawProductId).filter((id): id is number => id != null)),
)

const availableProducts = computed(() =>
  productOptions.value.filter(p => !boundProductIds.value.has(p.id)),
)

async function loadData() {
  loading.value = true
  try {
    const [m, list] = await Promise.all([
      withdrawMerchantApi.getDetail(merchantId),
      withdrawMerchantApi.getProducts(merchantId),
    ])
    merchant.value = m
    products.value = list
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

function openBindDialog() {
  bindForm.productId = undefined
  bindDialogVisible.value = true
}

async function handleBind() {
  const valid = await bindFormRef.value?.validate().catch(() => false)
  if (!valid || bindForm.productId == null) return
  bindSaving.value = true
  try {
    await withdrawMerchantApi.bindProduct(merchantId, { productId: bindForm.productId })
    ElMessage.success('产品绑定成功')
    bindDialogVisible.value = false
    products.value = await withdrawMerchantApi.getProducts(merchantId)
  } finally {
    bindSaving.value = false
  }
}

async function unbindProduct(row: MerchantProduct) {
  try {
    await ElMessageBox.confirm(`确定解绑产品「${row.productName}」？`, '解绑产品', { type: 'warning' })
  } catch {
    return
  }
  await withdrawMerchantApi.unbindProduct(merchantId, row.id)
  ElMessage.success('已解绑')
  products.value = await withdrawMerchantApi.getProducts(merchantId)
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
