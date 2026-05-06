<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>系统配置</h2>
      <div class="title-actions">
        <el-select v-model="group" clearable placeholder="分组" style="width: 160px" @change="loadData">
          <el-option v-for="g in groupOptions" :key="g" :label="g" :value="g" />
        </el-select>
        <el-button v-if="canWrite" type="primary" :icon="Plus" @click="openForm(null)">新增配置</el-button>
      </div>
    </div>

    <div class="table-card" v-loading="loading">
      <el-table :data="list" stripe style="width: 100%">
        <el-table-column label="分组" prop="configGroup" min-width="120" />
        <el-table-column label="配置键" prop="configKey" min-width="200">
          <template #default="{ row }"><span class="mono-text">{{ row.configKey }}</span></template>
        </el-table-column>
        <el-table-column label="配置值" prop="configValue" min-width="300" show-overflow-tooltip>
          <template #default="{ row }">
            <span v-if="row.sensitive === 1" class="text-muted">******</span>
            <span v-else>{{ row.configValue }}</span>
          </template>
        </el-table-column>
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

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑配置' : '新增配置'" width="480px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="80px">
        <el-form-item label="配置键" prop="configKey">
          <el-input v-model="form.configKey" placeholder="如: site_title" :disabled="isEdit" />
        </el-form-item>
        <el-form-item label="配置值" prop="configValue">
          <el-input v-model="form.configValue" type="textarea" :rows="3" placeholder="请输入配置值" />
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
import { sysConfigApi } from '@/api/config'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import { useAuthStore } from '@/stores/auth'
import type { SysConfig, SysConfigForm } from '@/types'

const { canWrite } = useTenantBusinessWrite()
const authStore = useAuthStore()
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

function isPlatformScope() {
  return authStore.isSuperAdmin
}

async function loadData() {
  loading.value = true
  try {
    const params = group.value ? { group: group.value } : undefined
    list.value = isPlatformScope()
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
        sensitive: 0,
        sortOrder: 100,
      },
  )
  dialogVisible.value = true
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    if (isPlatformScope()) await sysConfigApi.savePlatform(form)
    else await sysConfigApi.saveTenant(form)
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } finally { saving.value = false }
}

async function handleReset(row: SysConfig) {
  await ElMessageBox.confirm(`确认将配置「${row.configKey}」恢复默认值？`, '重置确认', { type: 'warning' })
  if (isPlatformScope()) await sysConfigApi.resetPlatform(row.configKey)
  else await sysConfigApi.resetTenant(row.configKey)
  ElMessage.success('已恢复默认值')
  loadData()
}

async function handleDelete(row: SysConfig) {
  await ElMessageBox.confirm(`确认删除配置「${row.configKey}」？`, '删除确认', { type: 'warning' })
  if (isPlatformScope()) await sysConfigApi.deletePlatform(row.configKey)
  else await sysConfigApi.deleteTenant(row.configKey)
  ElMessage.success('删除成功')
  loadData()
}

onMounted(loadData)
</script>

<style scoped>
.title-actions { display: flex; gap: 12px; align-items: center; }
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #2563eb; }
.text-muted { color: #94a3b8; font-size: 13px; }
</style>
