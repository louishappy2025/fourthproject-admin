<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>租户管理</h2>
      <el-button type="primary" :icon="Plus" @click="openForm()">新增租户</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="租户代码">
        <el-input v-model="query.tenantCode" placeholder="请输入" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="租户名称">
        <el-input v-model="query.tenantName" placeholder="请输入" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 100px">
          <el-option label="启用" :value="1" />
          <el-option label="禁用" :value="0" />
        </el-select>
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable
        :data="list"
        :total="total"
        :loading="loading"
        :page="query.pageNumber"
        :size="query.pageSize"
        @page-change="onPageChange"
      >
        <el-table-column label="ID" prop="id" width="80" />
        <el-table-column label="租户代码" prop="tenantCode" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="code-text">{{ row.tenantCode }}</span>
          </template>
        </el-table-column>
        <el-table-column label="租户名称" prop="tenantName" min-width="160" show-overflow-tooltip />
        <el-table-column label="系统名称" prop="systemName" min-width="160" show-overflow-tooltip />
        <el-table-column label="币种" min-width="150" show-overflow-tooltip>
          <template #default="{ row }">{{ currencyText(row.currency) }}</template>
        </el-table-column>
        <el-table-column label="时区" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">{{ timezoneText(row.timezone) }}</template>
        </el-table-column>
        <el-table-column label="访问域名" prop="domain" min-width="180" show-overflow-tooltip />
        <el-table-column label="API 网关域名" prop="apiDomain" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">
            {{ row.apiDomain || '—' }}
          </template>
        </el-table-column>
        <el-table-column label="收银台域名" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">
            <el-tooltip v-if="!row.cashierDomain" content="未绑定线路的商户和码商无法生成收银台链接" placement="top">
              <el-tag type="warning" size="small" effect="plain">未配置</el-tag>
            </el-tooltip>
            <span v-else>{{ row.cashierDomain }}</span>
          </template>
        </el-table-column>
        <el-table-column label="告警飞机群" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">{{ row.alertChatId || '—' }}</template>
        </el-table-column>
        <el-table-column label="登录 IP" width="96" align="center">
          <template #default="{ row }">
            <el-tooltip v-if="row.loginIpCheckEnabled === false" content="该系统登录不再校验 IP 白名单" placement="top">
              <el-tag type="warning" size="small" effect="plain">未校验</el-tag>
            </el-tooltip>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="80" align="center">
          <template #default="{ row }">
            <el-switch
              v-model="row.status"
              :active-value="1"
              :inactive-value="0"
              @change="toggleStatus(row)"
            />
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="220" fixed="right">
          <template #default="{ row }">
            <el-button text type="primary" size="small" @click="openForm(row)">编辑</el-button>
            <el-button text type="primary" size="small" @click="openBackendWhitelist(row)">后台登录白名单</el-button>
            <el-button text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <!-- 新增/编辑弹窗 -->
    <el-dialog v-model="formVisible" :title="formTitle" width="720px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="120px">
        <el-form-item label="租户代码" prop="tenantCode">
          <el-input
            v-model="form.tenantCode"
            placeholder="唯一标识，如 t001"
            :disabled="!!form.id"
          />
        </el-form-item>
        <el-form-item label="租户名称" prop="tenantName">
          <el-input v-model="form.tenantName" placeholder="请输入租户名称" />
        </el-form-item>
        <el-form-item label="系统名称" prop="systemName">
          <el-input v-model="form.systemName" placeholder="登录后左上角展示，如 示例租户管理系统" />
        </el-form-item>
        <el-form-item label="访问域名" prop="domain">
          <el-input v-model="form.domain" placeholder="全局唯一，如 admin.example.com" />
        </el-form-item>
        <el-form-item label="API 网关域名" prop="apiDomain">
          <el-input v-model="form.apiDomain" placeholder="可选，如 https://api.example.com" />
          <div class="form-hint">不填则使用平台全局默认；商户端 API 请求会优先走此域名</div>
        </el-form-item>
        <el-form-item label="收银台域名" prop="cashierDomain">
          <el-input v-model="form.cashierDomain" placeholder="可选，如 pay.example.com" />
          <div class="form-hint">商户或码商没绑线路时，收银台链接用这个域名。清空后，这些商户和码商无法再生成新链接</div>
        </el-form-item>
        <el-form-item label="告警飞机群" prop="alertChatId">
          <el-input v-model="form.alertChatId" placeholder="可选，如 -1001234567890" />
          <div class="form-hint">纯数字，可带负号。填写后，API 线路测速不通时往这个群发告警。需先把本系统机器人拉进该群。清空则不发告警</div>
        </el-form-item>
        <el-form-item label="国家">
          <el-select
            v-model="countryCode"
            filterable
            clearable
            placeholder="选国家后自动填入币种、时区和语言"
            style="width: 100%"
            @change="applyCountry"
          >
            <el-option v-for="item in countries" :key="item.code" :label="item.name" :value="item.code" />
          </el-select>
          <div class="form-hint">国家只用来带出下面三项，不会单独保存。选完后仍可再改币种、时区或语言</div>
        </el-form-item>
        <el-form-item label="结算币种" prop="currency">
          <el-select
            v-model="form.currency"
            filterable
            placeholder="请选择结算币种"
            style="width: 100%"
            @change="syncCountrySelection"
          >
            <el-option
              v-for="item in currencyOptions"
              :key="item.code"
              :label="currencyOptionLabel(item)"
              :value="item.code"
            />
          </el-select>
          <div class="form-hint">系统内金额都使用该币种。已有订单或资金流水后不能修改</div>
        </el-form-item>
        <el-form-item label="业务时区" prop="timezone">
          <el-select
            v-model="form.timezone"
            filterable
            placeholder="请选择业务时区"
            style="width: 100%"
            @change="syncCountrySelection"
          >
            <el-option
              v-for="item in timezoneOptions"
              :key="item.id"
              :label="timezoneOptionLabel(item)"
              :value="item.id"
            />
          </el-select>
          <div class="form-hint">结算、日账单和今日统计按此时区 0 点切日。订单时间仍显示北京时间</div>
        </el-form-item>
        <el-form-item label="界面语言" prop="locale">
          <el-select
            v-model="form.locale"
            filterable
            placeholder="请选择界面语言"
            style="width: 100%"
            @change="syncCountrySelection"
          >
            <el-option
              v-for="item in localeOptions"
              :key="item.code"
              :label="localeOptionLabel(item)"
              :value="item.code"
            />
          </el-select>
          <div class="form-hint">用于页面语言标记，后台文案仍为中文</div>
        </el-form-item>
        <template v-if="!form.id">
          <el-form-item label="初始管理员账号" prop="initAdminUsername">
            <el-input v-model="form.initAdminUsername" placeholder="如 admin" autocomplete="off" />
          </el-form-item>
          <el-form-item label="初始管理员密码" prop="initAdminPassword">
            <el-input
              v-model="form.initAdminPassword"
              type="password"
              show-password
              placeholder="新建租户必填"
              autocomplete="new-password"
            />
          </el-form-item>
        </template>
        <el-form-item label="校验登录 IP">
          <el-switch v-model="form.loginIpCheckEnabled" />
          <div class="form-hint">关闭后，该系统下后台、商户、代理和码商登录不再校验 IP 白名单。已有白名单会保留，重新开启后立即生效。不影响总台账号，登录失败锁定仍然有效。</div>
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <el-radio-group v-model="form.status">
            <el-radio :value="1">启用</el-radio>
            <el-radio :value="0">禁用</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { platformApi } from '@/api/platform'
import { rejectLongPassword } from '@/utils/password'
import type {
  Tenant,
  TenantCurrencyOption,
  TenantForm,
  TenantLocaleOption,
  TenantQuery,
  TenantRegionOptions,
  TenantTimezoneOption,
} from '@/types'

const list = ref<Tenant[]>([])
const total = ref(0)
const loading = ref(false)
const saving = ref(false)
const formVisible = ref(false)
const router = useRouter()

function openBackendWhitelist(row: Tenant) {
  router.push({
    path: '/security/login-whitelists',
    query: { scopeType: 'tenant', tenantId: String(row.id) },
  })
}
const formRef = ref<FormInstance>()
const query = reactive<TenantQuery>({ pageNumber: 1, pageSize: 20 })
const regionOptions = ref<TenantRegionOptions | null>(null)
const countryCode = ref('')
const FALLBACK_REGION = { currency: 'CNY', timezone: 'Asia/Shanghai', locale: 'zh-CN' }

const form = reactive<TenantForm>({
  id: null,
  tenantCode: '',
  tenantName: '',
  systemName: '',
  domain: '',
  apiDomain: '',
  cashierDomain: '',
  alertChatId: '',
  currency: 'CNY',
  timezone: 'Asia/Shanghai',
  locale: 'zh-CN',
  status: 1,
  loginIpCheckEnabled: true,
  initAdminUsername: '',
  initAdminPassword: '',
})
const formTitle = computed(() => (form.id ? '编辑租户' : '新增租户'))
const countries = computed(() => regionOptions.value?.countries ?? [])
const currencyOptions = computed(() => withCurrentCurrency(regionOptions.value?.currencies ?? [], form.currency))
const timezoneOptions = computed(() => withCurrentTimezone(regionOptions.value?.timezones ?? [], form.timezone))
const localeOptions = computed(() => withCurrentLocale(regionOptions.value?.locales ?? [], form.locale))

function regionDefaults() {
  return regionOptions.value?.defaults ?? FALLBACK_REGION
}

function currencyOptionLabel(item: TenantCurrencyOption) {
  return item.name && item.name !== item.code ? `${item.name}（${item.code}）` : item.code
}

function timezoneOptionLabel(item: TenantTimezoneOption) {
  if (!item.name || item.name === item.id) return item.id
  return item.utcOffset ? `${item.name}（${item.utcOffset}）` : item.name
}

function localeOptionLabel(item: TenantLocaleOption) {
  return item.name && item.name !== item.code ? item.name : item.code
}

function currencyText(code?: string | null) {
  const value = code?.trim() || FALLBACK_REGION.currency
  const hit = regionOptions.value?.currencies.find(item => item.code === value)
  return hit ? currencyOptionLabel(hit) : value
}

function timezoneText(id?: string | null) {
  const value = id?.trim() || FALLBACK_REGION.timezone
  const hit = regionOptions.value?.timezones.find(item => item.id === value)
  return hit ? timezoneOptionLabel(hit) : value
}

function withCurrentCurrency(items: TenantCurrencyOption[], current?: string) {
  const value = current?.trim()
  if (!value || items.some(item => item.code === value)) return items
  return [...items, { code: value, name: value, fractionDigits: 2 }]
}

function withCurrentTimezone(items: TenantTimezoneOption[], current?: string) {
  const value = current?.trim()
  if (!value || items.some(item => item.id === value)) return items
  return [...items, { id: value, name: value, utcOffset: '' }]
}

function withCurrentLocale(items: TenantLocaleOption[], current?: string) {
  const value = current?.trim()
  if (!value || items.some(item => item.code === value)) return items
  return [...items, { code: value, name: value }]
}

function matchCountry(currency?: string, timezone?: string, locale?: string) {
  return countries.value.find(item =>
    item.currency === currency?.trim()
    && item.timezone === timezone?.trim()
    && item.locale === locale?.trim(),
  )?.code ?? ''
}

function syncCountrySelection() {
  countryCode.value = matchCountry(form.currency, form.timezone, form.locale)
}

function applyCountry(code?: string) {
  const country = countries.value.find(item => item.code === code)
  if (!country) return
  form.currency = country.currency
  form.timezone = country.timezone
  form.locale = country.locale
}

async function loadRegionOptions() {
  if (regionOptions.value) return true
  try {
    regionOptions.value = await platformApi.getRegionOptions()
    return true
  } catch {
    return false
  }
}

const formRules = computed<FormRules>(() => ({
  tenantCode: [{ required: true, message: '请输入租户代码', trigger: 'blur' }],
  tenantName: [{ required: true, message: '请输入租户名称', trigger: 'blur' }],
  systemName: [{ required: true, message: '请输入系统名称', trigger: 'blur' }],
  domain: [{ required: true, message: '请输入访问域名', trigger: 'blur' }],
  currency: [{ required: true, message: '请选择结算币种', trigger: 'change' }],
  timezone: [{ required: true, message: '请选择业务时区', trigger: 'change' }],
  locale: [{ required: true, message: '请选择界面语言', trigger: 'change' }],
  alertChatId: [{
    validator: (_rule, value, callback) => {
      const text = String(value ?? '').trim()
      if (!text || /^-?\d+$/.test(text)) callback()
      else callback(new Error('告警飞机群 ID 应为数字，如 -1001234567890'))
    },
    trigger: 'blur',
  }],
  ...(!form.id
    ? {
        initAdminUsername: [{ required: true, message: '请输入初始管理员账号', trigger: 'blur' }],
        initAdminPassword: [
          { required: true, message: '请输入初始管理员密码', trigger: 'blur' },
          { validator: (_rule, value, callback) => { if (!rejectLongPassword(value, callback)) callback() }, trigger: 'blur' },
        ],
      }
    : {}),
}))

async function loadData() {
  loading.value = true
  try {
    const res = await platformApi.getTenants(query)
    list.value = res.records
    total.value = res.totalRow
  } finally {
    loading.value = false
  }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() {
  Object.assign(query, { pageNumber: 1, pageSize: 20, tenantCode: '', tenantName: '', status: undefined })
  loadData()
}
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

async function openForm(row?: Tenant) {
  const loaded = await loadRegionOptions()
  if (!loaded) ElMessage.warning('地区选项加载失败，请稍后重试')
  const defaults = regionDefaults()
  if (row) {
    Object.assign(form, {
      id: row.id,
      tenantCode: row.tenantCode,
      tenantName: row.tenantName,
      systemName: row.systemName ?? '',
      domain: row.domain ?? '',
      apiDomain: row.apiDomain ?? '',
      cashierDomain: row.cashierDomain ?? '',
      alertChatId: row.alertChatId ?? '',
      currency: row.currency?.trim() || defaults.currency,
      timezone: row.timezone?.trim() || defaults.timezone,
      locale: row.locale?.trim() || defaults.locale,
      status: row.status,
      loginIpCheckEnabled: row.loginIpCheckEnabled !== false,
      initAdminUsername: '',
      initAdminPassword: '',
    })
  } else {
    Object.assign(form, {
      id: null,
      tenantCode: '',
      tenantName: '',
      systemName: '',
      domain: '',
      apiDomain: '',
      cashierDomain: '',
      alertChatId: '',
      currency: defaults.currency,
      timezone: defaults.timezone,
      locale: defaults.locale,
      status: 1,
      loginIpCheckEnabled: true,
      initAdminUsername: '',
      initAdminPassword: '',
    })
  }
  syncCountrySelection()
  formVisible.value = true
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    const defaults = regionDefaults()
    const region = {
      currency: (form.currency || defaults.currency).trim().toUpperCase(),
      timezone: (form.timezone || defaults.timezone).trim(),
      locale: (form.locale || defaults.locale).trim(),
    }
    const payload: TenantForm = form.id
      ? {
          id: form.id,
          tenantCode: form.tenantCode,
          tenantName: form.tenantName,
          systemName: form.systemName,
          domain: form.domain.trim(),
          apiDomain: form.apiDomain?.trim() || '',
          cashierDomain: form.cashierDomain?.trim() || '',
          alertChatId: form.alertChatId?.trim() || '',
          ...region,
          status: form.status,
          loginIpCheckEnabled: form.loginIpCheckEnabled !== false,
        }
      : {
          tenantCode: form.tenantCode,
          tenantName: form.tenantName,
          systemName: form.systemName,
          domain: form.domain.trim(),
          apiDomain: form.apiDomain?.trim() || '',
          cashierDomain: form.cashierDomain?.trim() || '',
          alertChatId: form.alertChatId?.trim() || '',
          ...region,
          status: form.status,
          loginIpCheckEnabled: form.loginIpCheckEnabled !== false,
          initAdminUsername: form.initAdminUsername,
          initAdminPassword: form.initAdminPassword,
        }
    const saved = await platformApi.saveTenant(payload)
    ElMessage.success(
      form.id
        ? '保存成功'
        : saved.initAdminUsername
          ? `创建成功，初始管理员：${saved.initAdminUsername}`
          : '创建成功',
    )
    formVisible.value = false
    loadData()
  } finally {
    saving.value = false
  }
}

async function toggleStatus(row: Tenant) {
  await platformApi.updateStatus(row.id, row.status)
  ElMessage.success('状态已更新')
}

async function handleDelete(row: Tenant) {
  await ElMessageBox.confirm(`确认删除租户「${row.tenantName}」？`, '警告', {
    confirmButtonText: '删除',
    cancelButtonText: '取消',
    type: 'warning',
  })
  await platformApi.deleteTenant(row.id)
  ElMessage.success('删除成功')
  loadData()
}

onMounted(() => {
  void loadRegionOptions()
  void loadData()
})
</script>

<style scoped>
.code-text {
  font-family: 'Courier New', monospace;
  font-size: 12px;
  color: #60a5fa;
  background: rgba(59, 130, 246, 0.1);
  padding: 2px 6px;
  border-radius: 4px;
}
.form-hint {
  margin-top: 4px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  line-height: 1.4;
}
</style>
