<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>系统配置</h2>
      <el-button v-if="canWrite" type="primary" :icon="Plus" @click="openForm(null)">新增配置</el-button>
    </div>

    <div class="table-card" v-loading="loading">
      <el-table :data="list" stripe style="width: 100%">
        <el-table-column label="配置键" prop="configKey" min-width="200">
          <template #default="{ row }"><span class="mono-text">{{ row.configKey }}</span></template>
        </el-table-column>
        <el-table-column label="配置值" prop="configValue" min-width="300" show-overflow-tooltip />
        <el-table-column label="更新时间" prop="updatedAt" min-width="160" />
        <el-table-column label="操作" min-width="120" fixed="right">
          <template #default="{ row }">
            <el-button v-if="canWrite" text type="warning" size="small" @click="openForm(row)">编辑</el-button>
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
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { sysConfigApi } from '@/api/config'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import type { SysConfig, SysConfigForm } from '@/types'

const { canWrite } = useTenantBusinessWrite()
const list = ref<SysConfig[]>([])
const loading = ref(false)
const dialogVisible = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<SysConfigForm>({ configKey: '', configValue: '' })
const rules: FormRules = {
  configKey: [{ required: true, message: '请输入配置键' }],
  configValue: [{ required: true, message: '请输入配置值' }],
}

async function loadData() {
  loading.value = true
  try { list.value = await sysConfigApi.getList() } finally { loading.value = false }
}

function openForm(row: SysConfig | null) {
  isEdit.value = !!row
  Object.assign(form, row ? { configKey: row.configKey, configValue: row.configValue } : { configKey: '', configValue: '' })
  dialogVisible.value = true
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    await sysConfigApi.save(form)
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } finally { saving.value = false }
}

async function handleDelete(row: SysConfig) {
  await ElMessageBox.confirm(`确认删除配置「${row.configKey}」？`, '删除确认', { type: 'warning' })
  await sysConfigApi.delete(row.configKey)
  ElMessage.success('删除成功')
  loadData()
}

onMounted(loadData)
</script>

<style scoped>
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #60a5fa; }
.text-muted { color: #6b7280; font-size: 13px; }
</style>
