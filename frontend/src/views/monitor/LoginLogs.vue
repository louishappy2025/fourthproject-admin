<template>
  <div class="page-container">
    <div class="page-title-bar">
      <div>
        <h2>登录日志</h2>
        <p class="page-hint">谷歌验证码错误表示密码已经正确。若不是本人操作，应立即修改密码。</p>
      </div>
      <el-button type="primary" :icon="Refresh" @click="loadData">刷新</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="用户名">
        <el-input v-model="query.username" placeholder="请输入" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="IP">
        <el-input v-model="query.ip" placeholder="请输入" clearable style="width: 140px" />
      </el-form-item>
      <el-form-item label="登录结果">
        <el-select v-model="query.loginType" placeholder="全部" clearable filterable style="width: 240px">
          <el-option-group v-for="group in loginResultGroups" :key="group.label" :label="group.label">
            <el-option v-for="item in group.options" :key="item.value" :label="item.label" :value="item.value" />
          </el-option-group>
        </el-select>
      </el-form-item>
      <el-form-item label="用户类型">
        <el-select v-model="query.userType" placeholder="全部" clearable style="width: 140px">
          <el-option v-for="item in userTypeOptions" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="时间范围">
        <el-date-picker v-model="dateRange" type="datetimerange" :shortcuts="dateRangeShortcuts" :default-time="defaultDateRangeTime" :format="dateTimeDisplayFormat" range-separator="至" start-placeholder="开始" end-placeholder="结束" :value-format="dateTimeValueFormat" style="width: 420px" />
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column v-if="authStore.isSuperAdmin" label="系统" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.systemName || '—' }}</template>
        </el-table-column>
        <el-table-column label="用户名" prop="username" min-width="130" />
        <el-table-column label="IP" prop="ip" min-width="140">
          <template #default="{ row }"><span class="mono-text">{{ row.ip }}</span></template>
        </el-table-column>
        <el-table-column label="归属地" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">{{ row.location || '—' }}</template>
        </el-table-column>
        <el-table-column label="客户端" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">
            <span :title="row.userAgent || ''">{{ row.osName || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="登录结果" min-width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="resultTag(row.loginType).type" size="small">{{ resultTag(row.loginType).label }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="用户类型" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ userTypeLabel(row) }}</template>
        </el-table-column>
        <el-table-column label="备注" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">{{ row.remark || '—' }}</template>
        </el-table-column>
        <el-table-column label="时间" prop="loginAt" min-width="160" />
      </PageTable>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, watch, onMounted } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { monitorApi } from '@/api/monitor'
import { useAuthStore } from '@/stores/auth'
import type { LoginLog, LoginLogQuery } from '@/types'
import { dateTimeValueFormat, dateTimeDisplayFormat, normalizeRangeStart, normalizeRangeEnd, dateRangeShortcuts, defaultDateRangeTime } from '@/utils/date'

const authStore = useAuthStore()

const loginResultGroups = [
  {
    label: '结果',
    options: [
      { value: 'success', label: '成功' },
      { value: 'pending', label: '待完成' },
      { value: 'fail', label: '失败' },
    ],
  },
  {
    label: '具体原因',
    options: [
      { value: 'login_success', label: '登录成功' },
      { value: 'login_need_activation', label: '等待输入激活码（旧记录）' },
      { value: 'login_need_bind_google', label: '等待扫码绑定' },
      { value: 'login_fail_ip_locked', label: 'IP 已被锁定' },
      { value: 'login_fail_ip_not_whitelisted', label: 'IP 不在登录白名单' },
      { value: 'login_fail_account_locked', label: '账号已被临时锁定' },
      { value: 'login_fail_tenant_not_found', label: '系统编码不存在' },
      { value: 'login_fail_tenant_disabled', label: '系统已停用' },
      { value: 'login_fail_user_not_found', label: '账号不存在' },
      { value: 'login_fail_user_disabled', label: '账号已禁用' },
      { value: 'login_fail_role_invalid', label: '角色不存在或已禁用' },
      { value: 'login_fail_role_forbidden', label: '角色配置异常' },
      { value: 'login_fail_bad_password', label: '密码错误' },
      { value: 'login_fail_merchant_invalid', label: '所属商户已禁用或未绑定' },
      { value: 'login_fail_agent_disabled', label: '所属代理已禁用' },
      { value: 'login_fail_code_merchant_disabled', label: '所属码商已禁用' },
      { value: 'login_fail_google_missing', label: '未填写谷歌验证码' },
      { value: 'login_fail_google_invalid', label: '谷歌验证码错误' },
      { value: 'login_fail_activation_invalid', label: '激活码错误或已过期（旧记录）' },
      { value: 'login_fail_bind_code_invalid', label: '绑定验证码错误' },
      { value: 'login_fail_bind_conflict', label: '谷歌验证已被其他会话绑定' },
      { value: 'login_fail', label: '失败（未区分原因）' },
    ],
  },
]

const userTypeOptions = [
  { value: 'super_admin', label: '总台管理员' },
  { value: 'tenant_admin', label: '系统管理员' },
  { value: 'merchant_user', label: '商户' },
  { value: 'agent_user', label: '代理' },
  { value: 'code_merchant', label: '码商' },
  { value: 'unknown', label: '账号不存在' },
  { value: 'admin', label: '管理员（历史）' },
  { value: 'merchant', label: '商户（历史）' },
  { value: 'agent', label: '代理（历史）' },
]

const userTypeLabels: Record<string, string> = Object.fromEntries(userTypeOptions.map(item => [item.value, item.label]))

function resultTag(loginType?: string): { type: 'success' | 'warning' | 'danger'; label: string } {
  if (loginType === 'success') return { type: 'success', label: '成功' }
  if (loginType === 'pending') return { type: 'warning', label: '待完成' }
  return { type: 'danger', label: '失败' }
}

function userTypeLabel(row: LoginLog) {
  return row.userTypeName || (row.userType && userTypeLabels[row.userType]) || '—'
}

const list = ref<LoginLog[]>([])
const total = ref(0)
const loading = ref(false)
const dateRange = ref<[string, string] | null>(null)
const query = reactive<LoginLogQuery>({ pageNumber: 1, pageSize: 20 })

watch(dateRange, (v) => {
  query.startAt = normalizeRangeStart(v?.[0])
  query.endAt = normalizeRangeEnd(v?.[1])
})

async function loadData() {
  loading.value = true
  try {
    const res = await monitorApi.getLoginLogs(query)
    list.value = res.records
    total.value = res.totalRow
  } finally { loading.value = false }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() { Object.assign(query, { pageNumber: 1, pageSize: 20, username: '', ip: '', loginType: '', userType: '', startAt: undefined, endAt: undefined }); dateRange.value = null; loadData() }
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

onMounted(loadData)
</script>

<style scoped>
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }
.page-hint { margin: 4px 0 0; font-size: 12px; color: #b45309; }
</style>
