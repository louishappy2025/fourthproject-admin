<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>系统配置</h2>
      <div class="title-actions">
        <el-select v-model="group" clearable placeholder="全部分组" style="width: 160px" @change="loadData">
          <el-option v-for="g in groupOptions" :key="g" :label="groupLabel(g)" :value="g" />
        </el-select>
        <el-button v-if="showAdminAdd" type="primary" :icon="Plus" @click="openForm(null)">新增配置</el-button>
      </div>
    </div>

    <!-- 租户管理员：Schema 驱动表单（预置项无需手动创建） -->
    <SysConfigSchemaPanel
      v-if="useSchemaPanel"
      :items="list"
      :loading="loading"
      :can-write="canWrite"
      :platform="isPlatformScope"
      @saved="loadData"
    />

    <!-- 平台超管：保留管理表格（可维护平台级 schema 与自定义项） -->
    <template v-else>
      <div class="table-card" v-loading="loading">
        <el-table :data="list" stripe style="width: 100%">
          <el-table-column label="分组" prop="configGroup" min-width="120" />
          <el-table-column label="配置键" prop="configKey" min-width="200">
            <template #default="{ row }"><span class="mono-text">{{ row.configKey }}</span></template>
          </el-table-column>
          <el-table-column label="配置名" prop="configName" min-width="160" show-overflow-tooltip />
          <el-table-column label="配置值" prop="configValue" min-width="200" show-overflow-tooltip>
            <template #default="{ row }">
              <span v-if="row.sensitive === 1" class="text-muted">******</span>
              <template v-else-if="row.uiWidget === 'switch'">
                <el-tag :type="row.configValue === 'true' ? 'success' : 'info'" size="small">
                  {{ row.configValue === 'true' ? '开启' : '关闭' }}
                </el-tag>
              </template>
              <span v-else>{{ row.configValue }}</span>
            </template>
          </el-table-column>
          <el-table-column label="控件类型" prop="uiWidget" min-width="90" align="center">
            <template #default="{ row }">
              <el-tag v-if="row.uiWidget" size="small" type="info">{{ row.uiWidget }}</el-tag>
              <span v-else class="text-muted">-</span>
            </template>
          </el-table-column>
          <el-table-column label="更新人" prop="updatedByUsername" min-width="110" show-overflow-tooltip />
          <el-table-column label="更新时间" prop="updatedAt" min-width="160" />
          <el-table-column label="操作" min-width="120" fixed="right">
            <template #default="{ row }">
              <el-button v-if="canWrite" text type="warning" size="small" @click="openForm(row)">编辑</el-button>
              <el-button v-if="canWrite" text type="info" size="small" @click="handleReset(row)">重置</el-button>
              <el-button v-if="canWrite" text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
              <span v-if="!canWrite" class="text-muted">—</span>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </template>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑配置' : '新增配置'" width="560px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="配置键" prop="configKey">
          <el-input v-model="form.configKey" placeholder="如: feature.telegram_bot_enabled" :disabled="isEdit" />
        </el-form-item>
        <template v-if="!isEdit">
          <el-form-item label="配置名">
            <el-input v-model="form.configName" placeholder="如: Telegram 机器人总开关" />
          </el-form-item>
          <el-form-item label="分组">
            <el-input v-model="form.configGroup" placeholder="如: feature / security / notify" />
          </el-form-item>
          <el-form-item label="值类型">
            <el-select v-model="form.valueType" style="width: 140px">
              <el-option label="string" value="string" />
              <el-option label="int" value="int" />
              <el-option label="decimal" value="decimal" />
              <el-option label="boolean" value="boolean" />
              <el-option label="json" value="json" />
            </el-select>
          </el-form-item>
          <el-form-item label="控件类型">
            <el-select v-model="form.uiWidget" clearable style="width: 160px" placeholder="留空则文本框">
              <el-option label="text（单行文本）" value="text" />
              <el-option label="textarea（多行文本）" value="textarea" />
              <el-option label="number（数字）" value="number" />
              <el-option label="password（密码）" value="password" />
              <el-option label="switch（开关）" value="switch" />
              <el-option label="radio（单选）" value="radio" />
              <el-option label="select（下拉）" value="select" />
              <el-option label="time（时间）" value="time" />
              <el-option label="json（JSON）" value="json" />
            </el-select>
          </el-form-item>
          <el-form-item v-if="form.uiWidget === 'radio' || form.uiWidget === 'select'" label="候选项">
            <el-input
              v-model="form.uiOptions"
              type="textarea"
              :rows="2"
              placeholder='[{"label":"开启","value":"true"},{"label":"关闭","value":"false"}]'
            />
          </el-form-item>
          <el-form-item label="控件属性">
            <el-input
              v-model="form.uiProps"
              type="textarea"
              :rows="2"
              placeholder='{"min":1,"max":100,"step":1,"unit":"分钟"}'
            />
          </el-form-item>
          <el-form-item label="默认值">
            <el-input v-model="form.defaultValue" placeholder="恢复默认时使用的值" />
          </el-form-item>
          <el-form-item label="描述">
            <el-input v-model="form.description" type="textarea" :rows="2" placeholder="说明此配置的作用" />
          </el-form-item>
          <el-form-item label="敏感配置">
            <el-switch
              :model-value="form.sensitive === 1"
              @update:model-value="(v: boolean) => form.sensitive = v ? 1 : 0"
            />
            <span class="switch-hint">开启后列表中显示 *** 脱敏</span>
          </el-form-item>
        </template>
        <el-form-item label="配置值" prop="configValue">
          <template v-if="form.uiWidget === 'switch'">
            <el-switch
              :model-value="form.configValue === 'true'"
              @update:model-value="(v: boolean) => form.configValue = String(v)"
            />
            <span class="switch-hint">{{ form.configValue === 'true' ? '开启' : '关闭' }}</span>
          </template>
          <template v-else-if="form.uiWidget === 'number'">
            <el-input v-model="form.configValue" type="number" placeholder="请输入数字" style="width: 200px" />
          </template>
          <template v-else-if="form.uiWidget === 'textarea' || form.uiWidget === 'json'">
            <el-input v-model="form.configValue" type="textarea" :rows="4" placeholder="请输入配置值" />
          </template>
          <template v-else>
            <el-input v-model="form.configValue" placeholder="请输入配置值" />
          </template>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SysConfigSchemaPanel from '@/components/config/SysConfigSchemaPanel.vue'
import { sysConfigApi } from '@/api/config'
import { validateTrc20Address } from '@/utils/financeValidation'
import { useAuthStore } from '@/stores/auth'
import type { SysConfig, SysConfigForm } from '@/types'

const GROUP_LABELS: Record<string, string> = {
  feature: '功能开关',
  cashier: '收银台',
  finance: '财务配置',
  security: '安全策略',
  notify: '通知回调',
  limit: '限额',
  display: '展示',
  general: '通用',
}

const authStore = useAuthStore()
const canWrite = computed(() =>
  authStore.hasPermission('system.config.platform_manage') ||
  authStore.hasPermission('system.config.tenant_manage') ||
  authStore.hasPermission('system.config.manage'),
)
const isPlatformScope = computed(() => authStore.isSuperAdmin)
/** 租户侧走 Schema 面板；平台超管保留表格 CRUD */
const useSchemaPanel = computed(() => !authStore.isSuperAdmin)
const showAdminAdd = computed(() => authStore.isSuperAdmin && canWrite.value)

const list = ref<SysConfig[]>([])
const loading = ref(false)
const dialogVisible = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<SysConfigForm>({
  configKey: '',
  configValue: '',
  configGroup: '',
  configName: '',
  valueType: 'string',
  defaultValue: '',
  description: '',
  uiWidget: null,
  uiOptions: null,
  uiProps: null,
  sensitive: 0,
  sortOrder: 100,
})
const rules: FormRules = {
  configKey: [{ required: true, message: '请输入配置键' }],
  configValue: [{ required: true, message: '请输入配置值' }],
}

const group = ref<string>('')
const groupOptions = computed(() => {
  const set = new Set<string>()
  list.value.forEach(i => { if (i.configGroup) set.add(i.configGroup) })
  return Array.from(set).sort()
})

function groupLabel(g: string) {
  return GROUP_LABELS[g] ?? g
}

async function loadData() {
  loading.value = true
  try {
    const params = group.value ? { group: group.value } : undefined
    list.value = isPlatformScope.value
      ? await sysConfigApi.getPlatformList(params)
      : await sysConfigApi.getTenantList(params)
  } finally { loading.value = false }
}

function openForm(row: SysConfig | null) {
  isEdit.value = !!row
  Object.assign(
    form,
    row
      ? {
        configKey: row.configKey,
        configValue: row.configValue,
        configGroup: row.configGroup ?? '',
        configName: row.configName ?? '',
        valueType: row.valueType ?? 'string',
        defaultValue: row.defaultValue ?? '',
        description: row.description ?? '',
        uiWidget: row.uiWidget ?? null,
        uiOptions: row.uiOptions ?? null,
        uiProps: row.uiProps ?? null,
        sensitive: row.sensitive ?? 0,
        sortOrder: row.sortOrder ?? 100,
      }
      : {
        configKey: '',
        configValue: '',
        configGroup: '',
        configName: '',
        valueType: 'string',
        defaultValue: '',
        description: '',
        uiWidget: null,
        uiOptions: null,
        uiProps: null,
        sensitive: 0,
        sortOrder: 100,
      },
  )
  dialogVisible.value = true
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  if (form.configKey === 'usdt_wallet_address') {
    const err = validateTrc20Address(form.configValue)
    if (err) {
      ElMessage.warning(err)
      return
    }
  }
  saving.value = true
  try {
    const payload: SysConfigForm = isEdit.value
      ? { configKey: form.configKey, configValue: form.configValue }
      : { ...form }
    if (isPlatformScope.value) await sysConfigApi.savePlatform(payload)
    else await sysConfigApi.saveTenant(payload)
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } finally { saving.value = false }
}

async function handleReset(row: SysConfig) {
  await ElMessageBox.confirm(`确认将配置「${row.configKey}」恢复默认值？`, '重置确认', { type: 'warning' })
  if (isPlatformScope.value) await sysConfigApi.resetPlatform(row.configKey)
  else await sysConfigApi.resetTenant(row.configKey)
  ElMessage.success('已恢复默认值')
  loadData()
}

async function handleDelete(row: SysConfig) {
  await ElMessageBox.confirm(`确认删除配置「${row.configKey}」？`, '删除确认', { type: 'warning' })
  if (isPlatformScope.value) await sysConfigApi.deletePlatform(row.configKey)
  else await sysConfigApi.deleteTenant(row.configKey)
  ElMessage.success('删除成功')
  loadData()
}

onMounted(loadData)
</script>

<style scoped>
.title-actions { display: flex; gap: 12px; align-items: center; }
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #2563eb; }
.text-muted { color: #334155; font-size: 13px; }
.switch-hint { margin-left: 8px; font-size: 13px; color: #334155; }
</style>
