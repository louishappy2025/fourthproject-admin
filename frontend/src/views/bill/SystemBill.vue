<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>系统账单</h2>
      <div class="title-actions">
        <el-date-picker
          v-model="date"
          type="date"
          placeholder="选择日期"
          value-format="YYYY-MM-DD"
          @change="loadData"
        />
        <el-button type="primary" :loading="generating" @click="handleGenerate">生成账单</el-button>
      </div>
    </div>

    <div v-loading="loading" class="bill-content">
      <div v-if="bill" class="bill-cards">
        <div class="bill-card">
          <div class="bill-label">支付成功金额</div>
          <div class="bill-value green">¥{{ bill.paySuccessAmount?.toFixed(2) }}</div>
          <div class="bill-sub">笔数: {{ bill.paySuccessCount }}</div>
        </div>
        <div class="bill-card">
          <div class="bill-label">代付成功金额</div>
          <div class="bill-value blue">¥{{ bill.withdrawSuccessAmount?.toFixed(2) }}</div>
          <div class="bill-sub">笔数: {{ bill.withdrawSuccessCount }}</div>
        </div>
        <div class="bill-card">
          <div class="bill-label">总手续费</div>
          <div class="bill-value orange">¥{{ bill.totalFee?.toFixed(2) }}</div>
          <div class="bill-sub">日期: {{ bill.date }}</div>
        </div>
      </div>
      <el-empty v-else-if="!loading" description="请选择日期查询账单" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { billApi } from '@/api/bill'
import type { SystemBill } from '@/types'

const date = ref(new Date().toISOString().slice(0, 10))
const loading = ref(false)
const generating = ref(false)
const bill = ref<SystemBill | null>(null)

async function loadData() {
  if (!date.value) return
  loading.value = true
  try {
    bill.value = await billApi.getSystemBill({ billDate: date.value })
  } finally { loading.value = false }
}

async function handleGenerate() {
  if (!date.value) return
  generating.value = true
  try {
    bill.value = await billApi.generateSystemBill({ billDate: date.value })
    ElMessage.success('已生成系统账单')
  } finally {
    generating.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.bill-cards {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.bill-card {
  background: rgba(20, 24, 36, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 12px;
  padding: 28px 24px;
  text-align: center;
}

.bill-label {
  font-size: 13px;
  color: #6b7280;
  margin-bottom: 12px;
}

.bill-value {
  font-size: 32px;
  font-weight: 700;
  line-height: 1;
  margin-bottom: 8px;
}

.bill-value.green { color: #10b981; }
.bill-value.blue { color: #60a5fa; }
.bill-value.orange { color: #f59e0b; }

.bill-sub {
  font-size: 12px;
  color: #4b5563;
}

.title-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
</style>
