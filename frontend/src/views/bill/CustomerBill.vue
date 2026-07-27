<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>商户账单</h2>
    </div>

    <SearchBar :model="{ merchantId, date } as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="商户ID">
        <el-input-number v-model="merchantId" :min="0" placeholder="全部" style="width: 140px" />
      </el-form-item>
      <el-form-item label="日期">
        <el-date-picker v-model="date" type="date" placeholder="选择日期" value-format="YYYY-MM-DD" style="width: 150px" />
      </el-form-item>
    </SearchBar>

    <div class="table-toolbar">
      <el-button type="primary" :loading="generating" @click="handleGenerate">生成客户账单</el-button>
    </div>

    <div class="table-card" v-loading="loading">
      <el-table :data="list" stripe style="width: 100%">
        <el-table-column label="商户ID" prop="merchantId" min-width="80" />
        <el-table-column label="商户名称" prop="merchantName" min-width="140" show-overflow-tooltip />
        <el-table-column label="日期" prop="date" min-width="110" />
        <el-table-column label="支付金额" prop="payAmount" min-width="120" align="right">
          <template #default="{ row }"><span class="amount-green">{{ formatCnyYuan(row.payAmount) }}</span></template>
        </el-table-column>
        <el-table-column label="支付笔数" prop="payCount" min-width="90" align="center" />
        <el-table-column label="代付金额" prop="withdrawAmount" min-width="120" align="right">
          <template #default="{ row }"><span class="amount-blue">{{ formatCnyYuan(row.withdrawAmount) }}</span></template>
        </el-table-column>
        <el-table-column label="代付笔数" prop="withdrawCount" min-width="90" align="center" />
        <el-table-column label="手续费" prop="fee" min-width="100" align="right">
          <template #default="{ row }"><span class="amount-orange">{{ formatCnyYuan(row.fee) }}</span></template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import SearchBar from '@/components/common/SearchBar.vue'
import { billApi } from '@/api/bill'
import type { CustomerBill } from '@/types'
import { formatCnyYuan } from '@/utils/amountFormat'

const merchantId = ref<number | undefined>(undefined)
const date = ref(new Date().toISOString().slice(0, 10))
const loading = ref(false)
const generating = ref(false)
const list = ref<CustomerBill[]>([])

async function loadData() {
  loading.value = true
  try {
    const res = await billApi.getCustomerBill({ billDate: date.value, customerType: 'merchant' })
    let rows = Array.isArray(res) ? res : []
    if (merchantId.value != null && merchantId.value > 0) {
      rows = rows.filter((r) => r.merchantId === merchantId.value)
    }
    list.value = rows
  } finally { loading.value = false }
}

async function handleGenerate() {
  if (!date.value) return
  generating.value = true
  try {
    const res = await billApi.generateCustomerBill({ billDate: date.value, customerType: 'merchant' })
    let rows = Array.isArray(res) ? res : []
    if (merchantId.value != null && merchantId.value > 0) {
      rows = rows.filter((r) => r.merchantId === merchantId.value)
    }
    list.value = rows
    ElMessage.success('已生成客户账单')
  } finally {
    generating.value = false
  }
}

function onSearch() { loadData() }
function onReset() { merchantId.value = undefined; date.value = new Date().toISOString().slice(0, 10); loadData() }

onMounted(loadData)
</script>

<style scoped>
.amount-green { color: #10b981; font-weight: 600; }
.amount-blue { color: #60a5fa; font-weight: 600; }
.amount-orange { color: #f59e0b; font-weight: 600; }

.table-toolbar {
  margin-bottom: 12px;
}
</style>
