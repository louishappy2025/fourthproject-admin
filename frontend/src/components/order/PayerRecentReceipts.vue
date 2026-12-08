<template>
  <el-popover
    v-if="orders.length"
    placement="top"
    trigger="hover"
    :width="360"
  >
    <template #reference>
      <span class="recent-receipt-ref" :class="{ 'recent-receipt-yes': uploaded === true }">{{ label }}</span>
    </template>
    <div class="recent-receipt-list">
      <div v-for="item in orders" :key="item.platformOrderNo" class="recent-receipt-item">
        <div class="recent-receipt-no">{{ item.platformOrderNo }}</div>
        <div class="recent-receipt-meta">
          <span>{{ formatCnyYuan(item.amount) }}</span>
          <StatusTag :status="item.status" />
          <span>{{ item.receiptUploaded ? '已发支付宝回单' : '未发支付宝回单' }}</span>
        </div>
        <div v-if="item.createdAt" class="recent-receipt-time">下单 {{ formatCashierStatsTime(item.createdAt) }}</div>
        <div v-if="item.proofAt" class="recent-receipt-time">上传凭证 {{ formatCashierStatsTime(item.proofAt) }}</div>
      </div>
    </div>
  </el-popover>
  <span v-else :class="{ 'recent-receipt-yes': uploaded === true }">{{ label }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import StatusTag from '@/views/pay/components/StatusTag.vue'
import { formatCnyYuan } from '@/utils/amountFormat'
import { formatCashierStatsTime } from '@/utils/order'
import type { PayerRecentOrder } from '@/types'

const props = defineProps<{
  uploaded?: boolean | null
  orders?: PayerRecentOrder[] | null
}>()

const orders = computed(() => props.orders ?? [])
const label = computed(() => {
  if (props.uploaded === true) return '有'
  if (props.uploaded === false) return '无'
  return '无记录'
})
</script>

<style scoped>
.recent-receipt-ref {
  cursor: help;
  text-decoration: underline dotted;
  text-underline-offset: 3px;
}
.recent-receipt-yes {
  color: #b45309;
  font-weight: 650;
}
.recent-receipt-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.recent-receipt-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  line-height: 1.45;
  color: #1e293b;
}
.recent-receipt-item + .recent-receipt-item {
  padding-top: 10px;
  border-top: 1px solid #e2e8f0;
}
.recent-receipt-no {
  font-family: 'Courier New', monospace;
  word-break: break-all;
}
.recent-receipt-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.recent-receipt-time {
  color: #334155;
}
</style>
