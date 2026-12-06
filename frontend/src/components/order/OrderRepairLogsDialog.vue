<template>
  <el-dialog v-model="visible" title="补单记录" width="760px" :close-on-click-modal="false" append-to-body>
    <p v-if="orderNo" class="repair-tip">订单号：<b>{{ orderNo }}</b></p>
    <el-table v-loading="loading" :data="list" max-height="480" empty-text="暂无补单记录">
      <el-table-column label="时间" prop="createdAt" min-width="160" />
      <el-table-column label="操作人" min-width="120">
        <template #default="{ row }">{{ operatorLabel(row.operator) }}</template>
      </el-table-column>
      <el-table-column label="补单前" min-width="140">
        <template #default="{ row }">{{ statusLabel(row.beforeStatus) }}</template>
      </el-table-column>
      <el-table-column label="补单后" min-width="140">
        <template #default="{ row }">{{ statusLabel(row.afterStatus) }}</template>
      </el-table-column>
      <el-table-column label="备注" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ row.remark || '—' }}</template>
      </el-table-column>
    </el-table>
    <template #footer>
      <el-button @click="visible = false">关闭</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { listRepairLogs, type OrderRepairLog } from '@/api/orderRepair'

const props = defineProps<{
  orderType: 'pay' | 'withdraw'
}>()

const STATUS_LABEL: Record<string, string> = {
  created: '已创建',
  waiting_callback: '等待回调',
  forward_failed: '转发失败-待处置',
  matched: '已撮合',
  pending_review: '待审核',
  abnormal: '异常',
  success: '成功',
  failed: '失败',
  expired: '已过期',
  cancelled: '已取消',
  reversed: '已冲正',
  split: '已拆单',
}

const visible = ref(false)
const loading = ref(false)
const orderNo = ref('')
const list = ref<OrderRepairLog[]>([])

function statusLabel(status?: string | null) {
  if (!status) return '—'
  return STATUS_LABEL[status] || status
}

function operatorLabel(operator?: string | null) {
  if (!operator) return '—'
  if (operator === 'system') return '系统'
  return operator
}

async function open(platformOrderNo: string) {
  orderNo.value = platformOrderNo
  visible.value = true
  list.value = []
  loading.value = true
  try {
    const res = await listRepairLogs(props.orderType, platformOrderNo)
    list.value = res?.records ?? []
  } catch {
    ElMessage.error('获取补单记录失败')
  } finally {
    loading.value = false
  }
}

defineExpose({ open })
</script>

<style scoped>
.repair-tip { font-size: 13px; color: #334155; margin: 0 0 12px; }
</style>
