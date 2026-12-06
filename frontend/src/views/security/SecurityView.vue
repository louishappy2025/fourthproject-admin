<template>
  <div class="page-container">
    <div class="page-title-bar">
      <div class="page-title-text">
        <h2>IP 安全管理</h2>
        <span class="page-title-hint">{{ scopeHint }}</span>
      </div>
    </div>

    <el-row v-if="canManageLock" :gutter="20">
      <el-col :span="12">
        <div class="action-card">
          <div class="action-card-title">封锁 / 手动拉黑 IP</div>
          <el-form :model="lockForm" label-width="110px">
            <el-form-item label="IP 地址">
              <el-input v-model="lockForm.ip" placeholder="如: 1.2.3.4" />
            </el-form-item>
            <el-form-item label="封锁方式">
              <el-radio-group v-model="lockMode">
                <el-radio value="minutes">临时（分钟）</el-radio>
                <el-radio value="until">临时（截止时间）</el-radio>
                <el-radio value="permanent">永久拉黑</el-radio>
              </el-radio-group>
            </el-form-item>
            <el-form-item v-if="lockMode === 'minutes'" label="封锁时长(分)">
              <el-input-number v-model="lockForm.lockedMinutes" :min="1" style="width: 100%" />
            </el-form-item>
            <el-form-item v-else-if="lockMode === 'until'" label="封锁至">
              <el-date-picker v-model="lockForm.lockedUntil" type="datetime" placeholder="选择时间" :value-format="dateTimeValueFormat" style="width: 100%" />
            </el-form-item>
            <el-form-item>
              <el-button type="danger" :loading="locking" @click="handleLock">{{ lockMode === 'permanent' ? '永久拉黑' : '封锁 IP' }}</el-button>
            </el-form-item>
          </el-form>
        </div>
      </el-col>

      <el-col :span="12">
        <div class="action-card">
          <div class="action-card-title">查询 / 解封 IP</div>
          <el-form label-width="80px">
            <el-form-item label="IP 地址">
              <el-input v-model="queryIp" placeholder="如: 1.2.3.4" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="querying" @click="handleQuery">查询状态</el-button>
              <el-button type="warning" :loading="unlocking" @click="handleUnlock">解封</el-button>
            </el-form-item>
          </el-form>

          <div v-if="lockStatus" class="lock-status">
            <div class="status-row">
              <span class="status-label">IP</span>
              <span class="status-value mono">{{ lockStatus.ip }}</span>
            </div>
            <div class="status-row">
              <span class="status-label">来源</span>
              <span class="status-value">{{ sourceLabel(lockStatus.source) }}</span>
            </div>
            <div class="status-row">
              <span class="status-label">封锁至</span>
              <span class="status-value">{{ lockStatus.permanent ? '永久' : (lockStatus.lockedUntil || '-') }}</span>
            </div>
            <div class="status-row">
              <span class="status-label">剩余时间</span>
              <span class="status-value red">{{ formatRemaining(lockStatus.remainingSeconds, lockStatus.permanent) }}</span>
            </div>
          </div>
        </div>
      </el-col>
    </el-row>

    <div v-if="canViewList" class="table-card" style="margin-top: 20px">
      <div class="page-title-bar" style="margin-bottom: 16px">
        <h3>当前封锁列表</h3>
        <div class="list-actions">
          <el-input v-model="lockQuery.ip" placeholder="按 IP 模糊搜索" clearable style="width: 200px" @keyup.enter="loadLockList" />
          <el-button size="small" :icon="Refresh" @click="loadLockList">刷新</el-button>
        </div>
      </div>
      <PageTable :data="lockList" :total="lockTotal" :loading="lockListLoading" :page="lockQuery.pageNumber" :size="lockQuery.pageSize" @page-change="onLockPageChange">
        <el-table-column label="IP" prop="ip" min-width="140">
          <template #default="{ row }"><span class="mono-text">{{ row.ip }}</span></template>
        </el-table-column>
        <el-table-column v-if="showBelongCol" label="归属" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.tenantName || (row.tenantId != null ? String(row.tenantId) : '-') }}</template>
        </el-table-column>
        <el-table-column label="来源" min-width="110" align="center">
          <template #default="{ row }">{{ sourceLabel(row.source) }}</template>
        </el-table-column>
        <el-table-column label="类型" min-width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.permanent ? 'danger' : 'warning'" size="small">{{ row.permanent ? '永久' : '临时' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="封锁至" min-width="180">
          <template #default="{ row }">{{ row.permanent ? '永久' : (row.lockedUntil || '-') }}</template>
        </el-table-column>
        <el-table-column label="剩余时间" min-width="140">
          <template #default="{ row }">{{ formatRemaining(row.remainingSeconds, row.permanent) }}</template>
        </el-table-column>
        <el-table-column label="操作人ID" prop="operatorUserId" width="100" align="center">
          <template #default="{ row }">{{ row.operatorUserId ?? '-' }}</template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="80" fixed="right">
          <template #default="{ row }">
            <el-button v-if="canManageLock" text type="warning" size="small" @click="unlockIp(row.ip)">解封</el-button>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
      </PageTable>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import PageTable from '@/components/common/PageTable.vue'
import { securityApi } from '@/api/security'
import { monitorApi } from '@/api/monitor'
import { useAuthStore } from '@/stores/auth'
import { dateTimeValueFormat } from '@/utils/date'
import type { IpLockReq, IpLockStatus, IpLockRecord } from '@/types'

const authStore = useAuthStore()
const canManageLock = computed(() => authStore.hasPermission('system.ip_lock.manage'))
const canViewList = computed(() => authStore.hasPermission('system.monitor.view') || canManageLock.value)
const showBelongCol = computed(() =>
  authStore.isSuperAdmin && lockList.value.some(row => row.tenantId != null || !!row.tenantName),
)
const scopeHint = computed(() =>
  authStore.isSuperAdmin
    ? '封锁对全部后台登录生效。解封会清除该 IP 的全部封锁记录。'
    : '只拦截登录本系统。登录失败次数只在本系统累计。解封只解除本系统的封锁。',
)

const lockMode = ref<'minutes' | 'until' | 'permanent'>('minutes')
const locking = ref(false)
const querying = ref(false)
const unlocking = ref(false)
const queryIp = ref('')
const lockStatus = ref<IpLockStatus | null>(null)

const lockForm = reactive<IpLockReq>({ ip: '', lockedMinutes: 60 })

function sourceLabel(source?: string) {
  if (source === 'auto') return '自动封锁'
  if (source === 'manual') return '手动拉黑'
  return source || '-'
}

function formatRemaining(sec?: number | null, permanent?: boolean) {
  if (permanent || sec === -1) return '永久'
  if (sec == null) return '-'
  if (sec <= 0) return '已到期'
  const m = Math.floor(sec / 60)
  const s = sec % 60
  if (m >= 60) {
    const h = Math.floor(m / 60)
    return `${h} 小时 ${m % 60} 分`
  }
  if (m > 0) return `${m} 分 ${s} 秒`
  return `${s} 秒`
}

const lockList = ref<IpLockRecord[]>([])
const lockTotal = ref(0)
const lockListLoading = ref(false)
const lockQuery = reactive({ pageNumber: 1, pageSize: 20, ip: '' })

async function handleLock() {
  if (!lockForm.ip) { ElMessage.warning('请输入 IP 地址'); return }
  if (lockMode.value === 'until' && !lockForm.lockedUntil) { ElMessage.warning('请选择截止时间'); return }
  locking.value = true
  try {
    const data: IpLockReq = { ip: lockForm.ip }
    if (lockMode.value === 'permanent') data.permanent = true
    else if (lockMode.value === 'minutes') data.lockedMinutes = lockForm.lockedMinutes
    else data.lockedUntil = lockForm.lockedUntil
    await securityApi.lockIp(data)
    ElMessage.success(lockMode.value === 'permanent' ? 'IP 已永久拉黑' : 'IP 已封锁')
    loadLockList()
  } finally { locking.value = false }
}

async function handleQuery() {
  if (!queryIp.value) { ElMessage.warning('请输入 IP 地址'); return }
  querying.value = true
  try {
    const data = await securityApi.queryIpLock(queryIp.value)
    if (!data?.ip) {
      lockStatus.value = null
      ElMessage.info('该 IP 未被封锁')
    } else {
      lockStatus.value = data
    }
  } catch {
    lockStatus.value = null
    ElMessage.info('该 IP 未被封锁')
  } finally { querying.value = false }
}

async function handleUnlock() {
  if (!queryIp.value) { ElMessage.warning('请输入 IP 地址'); return }
  await unlockIp(queryIp.value)
}

async function unlockIp(ip: string) {
  try {
    await ElMessageBox.confirm(
      authStore.isSuperAdmin
        ? `确认解封 ${ip}？将清除该 IP 下的全部封锁记录。`
        : `确认解封 ${ip}？仅解除本系统对该 IP 的封锁。`,
      '解封 IP',
      { type: 'warning', confirmButtonText: '确认解封', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  unlocking.value = true
  try {
    await securityApi.unlockIp(ip)
    ElMessage.success('IP 已解封')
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

onMounted(() => {
  if (canViewList.value) loadLockList()
})
</script>

<style scoped>
.page-title-text {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 12px;
  min-width: 0;
}

.page-title-hint {
  font-size: 13px;
  font-weight: 500;
  color: #334155;
  line-height: 1.5;
}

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
  color: #334155;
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
.status-label { font-size: 12px; color: #334155; width: 70px; flex-shrink: 0; }
.status-value { font-size: 13px; color: #1e293b; }
.status-value.mono { font-family: 'Courier New', monospace; }
.status-value.red { color: #ef4444; font-weight: 600; }
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }
.list-actions { display: flex; align-items: center; gap: 8px; }
</style>
