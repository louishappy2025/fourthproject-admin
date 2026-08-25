<template>
  <el-dialog v-model="visible" title="操作记录" width="920px" :close-on-click-modal="false" append-to-body>
    <p v-if="orderNo" class="op-logs-tip">订单号：<b>{{ orderNo }}</b></p>
    <el-table v-loading="loading" :data="list" max-height="480" empty-text="暂无操作记录">
      <el-table-column label="操作时间" prop="operatedAt" min-width="160" />
      <el-table-column label="操作人" prop="username" min-width="100" />
      <el-table-column label="用户类型" min-width="90">
        <template #default="{ row }">{{ row.userTypeName || row.userType || '-' }}</template>
      </el-table-column>
      <el-table-column label="IP" prop="ip" min-width="120">
        <template #default="{ row }"><span class="mono-text">{{ row.ip }}</span></template>
      </el-table-column>
      <el-table-column label="业务操作" min-width="150" show-overflow-tooltip>
        <template #default="{ row }">{{ row.bizTypeName || row.bizDescription || row.bizType }}</template>
      </el-table-column>
      <el-table-column label="关联单号" prop="businessId" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ row.businessId || '-' }}</template>
      </el-table-column>
      <el-table-column label="结果" prop="opStatus" width="80" align="center">
        <template #default="{ row }">
          <el-tag :type="row.opStatus === 'success' ? 'success' : 'danger'" size="small">
            {{ row.opStatus === 'success' ? '成功' : '失败' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="请求参数" prop="requestParams" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">
          <span :class="isFormattedOpLogRequestParams(row) ? '' : 'mono-text small'">{{ formatOpLogRequestParams(row) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="响应结果" prop="responseResult" min-width="100" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="mono-text small">{{ formatOpLogResponseResult(row.responseResult) }}</span>
        </template>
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
import type { OpLog } from '@/types'
import { formatOpLogRequestParams, formatOpLogResponseResult, isFormattedOpLogRequestParams } from '@/utils/opLog'

const props = defineProps<{
  fetchLogs: (platformOrderNo: string) => Promise<OpLog[]>
}>()

const visible = ref(false)
const loading = ref(false)
const orderNo = ref('')
const list = ref<OpLog[]>([])

async function open(platformOrderNo: string) {
  orderNo.value = platformOrderNo
  visible.value = true
  list.value = []
  loading.value = true
  try {
    list.value = await props.fetchLogs(platformOrderNo)
  } catch {
    ElMessage.error('获取操作记录失败')
  } finally {
    loading.value = false
  }
}

defineExpose({ open })
</script>

<style scoped>
.op-logs-tip { font-size: 13px; color: #64748b; margin: 0 0 12px; }
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #64748b; }
.mono-text.small { font-size: 11px; }
</style>
