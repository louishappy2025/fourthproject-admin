<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>首页概览</h2>
      <el-button :icon="Refresh" :loading="loading" @click="load">刷新</el-button>
    </div>

    <div v-if="me" class="stat-grid">
      <div class="stat-card">
        <div class="stat-label">押金余额</div>
        <div class="stat-value">{{ formatCnyYuan(me.balance) }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">冻结金额</div>
        <div class="stat-value">{{ formatCnyYuan(me.frozenAmount) }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">可用余额</div>
        <div class="stat-value">{{ formatCnyYuan(me.availableBalance) }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">佣金费率</div>
        <div class="stat-value">{{ formatRate(me.rate) }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">今日分配 / 成功</div>
        <div class="stat-value">{{ me.todayTotalCount }} / {{ me.todaySuccessCount }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">今日成功率</div>
        <div class="stat-value">{{ Number(me.todaySuccessRate || 0).toFixed(2) }}%</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">今日成功金额</div>
        <div class="stat-value">{{ formatCnyYuan(me.todaySuccessAmount) }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">今日佣金</div>
        <div class="stat-value">{{ formatCnyYuan(me.todayCommission) }}</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'CodeMerchantHome' })
import { onMounted, ref } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { codeMerchantPortalApi } from '@/api/codeMerchantPortal'
import type { CodeMerchantPortalMe } from '@/types'
import { formatCnyYuan } from '@/utils/amountFormat'

const loading = ref(false)
const me = ref<CodeMerchantPortalMe | null>(null)

function formatRate(rate?: number | null) {
  if (rate == null) return '-'
  return `${(rate * 100).toFixed(2)}%`
}

async function load() {
  loading.value = true
  try {
    me.value = await codeMerchantPortalApi.me()
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.stat-card {
  background: #fff;
  border-radius: 10px;
  padding: 16px 18px;
}
.stat-label {
  color: #334155;
  font-size: 13px;
}
.stat-value {
  margin-top: 8px;
  font-size: 22px;
  font-weight: 650;
  color: #0f172a;
}
@media (max-width: 900px) {
  .stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
