<template>
  <div class="page-container">
    <div class="page-title-bar">
      <div class="title-with-back">
        <el-button text :icon="ArrowLeft" @click="$router.back()">返回</el-button>
        <h2>支付订单详情</h2>
      </div>
      <el-button v-if="canWrite" type="warning" :icon="Refresh" @click="doRepair">补单</el-button>
    </div>

    <div v-loading="loading" class="detail-content">
      <div v-if="order" class="detail-grid">
        <div class="detail-card">
          <div class="detail-card-title">订单信息</div>
          <div class="detail-rows">
            <div class="detail-row">
              <span class="label">平台订单号</span>
              <span class="value mono">{{ order.platformOrderNo }}</span>
            </div>
            <div class="detail-row">
              <span class="label">商户订单号</span>
              <span class="value mono">{{ order.merchantOrderNo }}</span>
            </div>
            <div class="detail-row">
              <span class="label">订单状态</span>
              <span class="value"><StatusTag :status="order.status" /></span>
            </div>
            <div class="detail-row">
              <span class="label">订单类型</span>
              <el-tag :type="order.isTest ? 'warning' : 'success'" size="small">
                {{ order.isTest ? '测试单' : '正式单' }}
              </el-tag>
            </div>
            <div class="detail-row">
              <span class="label">支付金额</span>
              <span class="value amount">¥{{ order.amount?.toFixed(2) }}</span>
            </div>
            <div class="detail-row">
              <span class="label">创建时间</span>
              <span class="value">{{ order.createdAt }}</span>
            </div>
            <div class="detail-row">
              <span class="label">更新时间</span>
              <span class="value">{{ order.updatedAt || '-' }}</span>
            </div>
          </div>
        </div>

        <div class="detail-card">
          <div class="detail-card-title">关联信息</div>
          <div class="detail-rows">
            <div class="detail-row">
              <span class="label">商户</span>
              <span class="value">{{ order.merchantName || order.merchantId }}</span>
            </div>
            <div class="detail-row">
              <span class="label">产品</span>
              <span class="value">{{ order.productName || order.productId }}</span>
            </div>
            <div class="detail-row">
              <span class="label">供应商</span>
              <span class="value">{{ order.supplierName || order.supplierId }}</span>
            </div>
            <div class="detail-row">
              <span class="label">通道</span>
              <span class="value">{{ order.channelName || order.channelId }}</span>
            </div>
            <div class="detail-row">
              <span class="label">代理</span>
              <span class="value">{{ order.agentName || order.agentId || '-' }}</span>
            </div>
          </div>
        </div>

        <div class="detail-card full-width">
          <div class="detail-card-title">回调 & 跳转</div>
          <div class="detail-rows">
            <div class="detail-row">
              <span class="label">客户端 IP</span>
              <span class="value mono">{{ order.clientIp || '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">通知地址</span>
              <span class="value mono small">{{ order.notifyUrl || '-' }}</span>
            </div>
            <div v-if="order.payUrl" class="detail-row">
              <span class="label">支付链接</span>
              <a :href="order.payUrl" target="_blank" class="value link">{{ order.payUrl }}</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { ArrowLeft, Refresh } from '@element-plus/icons-vue'
import StatusTag from './components/StatusTag.vue'
import { payApi } from '@/api/pay'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import type { PayOrder } from '@/types'

const { canWrite } = useTenantBusinessWrite()
const route = useRoute()
const router = useRouter()
const loading = ref(false)
const order = ref<PayOrder | null>(null)

async function loadData() {
  loading.value = true
  try {
    order.value = await payApi.getOrderDetail(route.params.platformOrderNo as string)
  } finally {
    loading.value = false
  }
}

async function doRepair() {
  if (!order.value) return
  await ElMessageBox.confirm('确认对此订单执行补单操作？', '补单确认', { type: 'warning' })
  await payApi.repairOrder({ platformOrderNo: order.value.platformOrderNo, orderType: 'pay' })
  ElMessage.success('补单指令已发送')
  loadData()
}

onMounted(loadData)
</script>

<style scoped>
.detail-content {
  min-height: 200px;
}

.detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.detail-card {
  background: rgba(20, 24, 36, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 12px;
  padding: 24px;
}

.detail-card.full-width {
  grid-column: span 2;
}

.detail-card-title {
  font-size: 14px;
  font-weight: 600;
  color: #94a3b8;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.detail-rows {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.detail-row {
  display: flex;
  align-items: center;
  gap: 16px;
}

.label {
  font-size: 13px;
  color: #6b7280;
  width: 90px;
  flex-shrink: 0;
}

.value {
  font-size: 13px;
  color: #e2e8f0;
}

.value.mono {
  font-family: 'Courier New', monospace;
  font-size: 12px;
  color: #94a3b8;
}

.value.small {
  font-size: 11px;
  word-break: break-all;
}

.value.amount {
  font-size: 20px;
  font-weight: 700;
  color: #60a5fa;
}

.value.link {
  font-size: 12px;
  color: #60a5fa;
  word-break: break-all;
}
</style>
