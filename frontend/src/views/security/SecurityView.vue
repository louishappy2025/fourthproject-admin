<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>IP 安全管理</h2>
    </div>

    <el-row :gutter="20">
      <!-- IP 锁定操作 -->
      <el-col :span="12">
        <div class="action-card">
          <div class="action-card-title">锁定 IP</div>
          <el-form :model="lockForm" label-width="110px">
            <el-form-item label="IP 地址">
              <el-input v-model="lockForm.ip" placeholder="如: 1.2.3.4" />
            </el-form-item>
            <el-form-item label="锁定方式">
              <el-radio-group v-model="lockMode">
                <el-radio value="minutes">锁定分钟数</el-radio>
                <el-radio value="until">锁定至</el-radio>
              </el-radio-group>
            </el-form-item>
            <el-form-item v-if="lockMode === 'minutes'" label="锁定时长(分)">
              <el-input-number v-model="lockForm.lockedMinutes" :min="1" style="width: 100%" />
            </el-form-item>
            <el-form-item v-else label="锁定至">
              <el-date-picker v-model="lockForm.lockedUntil" type="datetime" placeholder="选择时间" :value-format="dateTimeValueFormat" style="width: 100%" />
            </el-form-item>
            <el-form-item>
              <el-button type="danger" :loading="locking" @click="handleLock">锁定 IP</el-button>
            </el-form-item>
          </el-form>
        </div>
      </el-col>

      <!-- IP 查询 & 解锁 -->
      <el-col :span="12">
        <div class="action-card">
          <div class="action-card-title">查询 / 解锁 IP</div>
          <el-form label-width="80px">
            <el-form-item label="IP 地址">
              <el-input v-model="queryIp" placeholder="如: 1.2.3.4" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="querying" @click="handleQuery">查询状态</el-button>
              <el-button type="warning" :loading="unlocking" @click="handleUnlock">解锁</el-button>
            </el-form-item>
          </el-form>

          <div v-if="lockStatus" class="lock-status">
            <div class="status-row">
              <span class="status-label">IP</span>
              <span class="status-value mono">{{ lockStatus.ip }}</span>
            </div>
            <div class="status-row">
              <span class="status-label">锁定至</span>
              <span class="status-value">{{ lockStatus.lockedUntil }}</span>
            </div>
            <div class="status-row">
              <span class="status-label">剩余时间</span>
              <span class="status-value red">{{ Math.ceil(lockStatus.remainingSeconds / 60) }} 分钟</span>
            </div>
          </div>
        </div>
      </el-col>
    </el-row>

    <!-- IP 锁定列表 -->
    <div class="table-card" style="margin-top: 20px">
      <div class="page-title-bar" style="margin-bottom: 16px">
        <h3>当前锁定列表</h3>
        <el-button size="small" :icon="Refresh" @click="loadLockList">刷新</el-button>
      </div>
      <PageTable :data="lockList" :total="lockTotal" :loading="lockListLoading" :page="lockQuery.pageNumber" :size="lockQuery.pageSize" @page-change="onLockPageChange">
        <el-table-column label="IP" prop="ip" min-width="140">
          <template #default="{ row }"><span class="mono-text">{{ row.ip }}</span></template>
        </el-table-column>
        <el-table-column label="锁定至" prop="lockedUntil" min-width="180" />
        <el-table-column label="操作人ID" prop="operatorUserId" width="100" align="center">
          <template #default="{ row }">{{ row.operatorUserId ?? '-' }}</template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="80" fixed="right">
          <template #default="{ row }">
            <el-button text type="warning" size="small" @click="unlockIp(row.ip)">解锁</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import PageTable from '@/components/common/PageTable.vue'
import { securityApi } from '@/api/security'
import { monitorApi } from '@/api/monitor'
import { dateTimeValueFormat } from '@/utils/date'
import type { IpLockReq, IpLockStatus, IpLockRecord } from '@/types'

const lockMode = ref<'minutes' | 'until'>('minutes')
const locking = ref(false)
const querying = ref(false)
const unlocking = ref(false)
const queryIp = ref('')
const lockStatus = ref<IpLockStatus | null>(null)

const lockForm = reactive<IpLockReq>({ ip: '', lockedMinutes: 60 })

const lockList = ref<IpLockRecord[]>([])
const lockTotal = ref(0)
const lockListLoading = ref(false)
const lockQuery = reactive({ pageNumber: 1, pageSize: 20, ip: '' })

async function handleLock() {
  if (!lockForm.ip) { ElMessage.warning('请输入 IP 地址'); return }
  locking.value = true
  try {
    const data: IpLockReq = { ip: lockForm.ip }
    if (lockMode.value === 'minutes') data.lockedMinutes = lockForm.lockedMinutes
    else data.lockedUntil = lockForm.lockedUntil
    await securityApi.lockIp(data)
    ElMessage.success('IP 锁定成功')
    loadLockList()
  } finally { locking.value = false }
}

async function handleQuery() {
  if (!queryIp.value) { ElMessage.warning('请输入 IP 地址'); return }
  querying.value = true
  try {
    lockStatus.value = await securityApi.queryIpLock(queryIp.value)
  } catch {
    lockStatus.value = null
    ElMessage.info('该 IP 未被锁定')
  } finally { querying.value = false }
}

async function handleUnlock() {
  if (!queryIp.value) { ElMessage.warning('请输入 IP 地址'); return }
  await unlockIp(queryIp.value)
}

async function unlockIp(ip: string) {
  unlocking.value = true
  try {
    await securityApi.unlockIp(ip)
    ElMessage.success('IP 已解锁')
    lockStatus.value = null
    loadLockList()
  } finally { unlocking.value = false }
}

async function loadLockList() {
  lockListLoading.value = true
  try {
    const res = await monitorApi.getIpLocks(lockQuery)
    lockList.value = res.records
    lockTotal.value = res.totalRow
  } finally { lockListLoading.value = false }
}

function onLockPageChange(p: number, s: number) { lockQuery.pageNumber = p; lockQuery.pageSize = s; loadLockList() }

onMounted(loadLockList)
</script>

<style scoped>
.action-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 24px;
  height: 100%;
}

.action-card-title {
  font-size: 14px;
  font-weight: 600;
  color: #64748b;
  margin-bottom: 20px;
  padding-bottom: 12px;
  border-bottom: 1px solid #f1f5f9;
}

.lock-status {
  margin-top: 16px;
  padding: 16px;
  background: rgba(239, 68, 68, 0.05);
  border: 1px solid rgba(239, 68, 68, 0.15);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.status-row { display: flex; align-items: center; gap: 12px; }
.status-label { font-size: 12px; color: #64748b; width: 70px; flex-shrink: 0; }
.status-value { font-size: 13px; color: #1e293b; }
.status-value.mono { font-family: 'Courier New', monospace; }
.status-value.red { color: #ef4444; font-weight: 600; }
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #64748b; }
</style>
