<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>机器人配置</h2>
      <el-button v-if="canManage" type="primary" :icon="Plus" @click="openForm(null)">新增机器人</el-button>
    </div>

    <div class="robot-list" v-loading="loading">
      <div v-for="robot in list" :key="robot.id" class="robot-card">
        <div class="robot-header">
          <div class="robot-name">
            <el-icon size="18"><Service /></el-icon>
            {{ robot.robotName }}
          </div>
          <div class="robot-actions">
            <el-tag :type="robot.status === 'running' ? 'success' : 'info'" size="small">
              {{ robot.status === 'running' ? '运行中' : '已停止' }}
            </el-tag>
            <el-button v-if="canManage" text type="warning" size="small" @click="openForm(robot)">编辑</el-button>
            <el-button v-if="canManage" text type="danger" size="small" @click="handleDelete(robot)">删除</el-button>
          </div>
        </div>
        <div class="robot-info">
          <div class="info-item"><span class="info-label">内部群ID</span><span class="info-value mono">{{ robot.internalGroupId || '-' }}</span></div>
          <div class="info-item"><span class="info-label">每日结算</span><span class="info-value">{{ robot.dailyCutTime }}</span></div>
          <div class="info-item"><span class="info-label">提醒间隔</span><span class="info-value">{{ robot.reminderIntervalHours }}小时</span></div>
        </div>
        <div class="robot-switches">
          <el-tag :type="robot.sendFeeRateChange ? 'success' : 'info'" size="small">费率通知: {{ robot.sendFeeRateChange ? '开' : '关' }}</el-tag>
          <el-tag :type="robot.enableAdSending ? 'success' : 'info'" size="small">广告发送: {{ robot.enableAdSending ? '开' : '关' }}</el-tag>
          <el-tag :type="robot.enableRepair ? 'success' : 'info'" size="small">自动补单: {{ robot.enableRepair ? '开' : '关' }}</el-tag>
          <el-tag :type="robot.forwardSupplierReplyToMerchant ? 'success' : 'info'" size="small">转发回复: {{ robot.forwardSupplierReplyToMerchant ? '开' : '关' }}</el-tag>
        </div>
      </div>
      <el-empty v-if="!loading && list.length === 0" description="暂无机器人配置" />
    </div>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑机器人' : '新增机器人'" width="560px" :close-on-click-modal="false">
      <el-form ref="formRef" v-loading="formLoading" :model="form" :rules="rules" label-width="110px">
        <el-form-item label="机器人名称" prop="robotName">
          <el-input v-model="form.robotName" placeholder="请输入" />
        </el-form-item>
        <el-form-item label="Token" prop="token">
          <el-input v-model="form.token" placeholder="请输入，如 bot:token_xxx" show-password />
        </el-form-item>
        <el-form-item label="内部群ID">
          <el-input-number v-model="form.internalGroupId" style="width: 100%" />
        </el-form-item>
        <el-form-item label="运行状态">
          <el-select v-model="form.status" style="width: 100%">
            <el-option label="运行中" value="running" />
            <el-option label="已停止" value="stopped" />
          </el-select>
        </el-form-item>
        <el-form-item label="每日结算时间">
          <el-input v-model="form.dailyCutTime" placeholder="请输入，如 00:00:00" />
        </el-form-item>
        <el-form-item label="提醒间隔(h)">
          <el-input-number v-model="form.reminderIntervalHours" :min="0" style="width: 100%" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="费率变更通知">
              <el-switch v-model="form.sendFeeRateChange" :active-value="1" :inactive-value="0" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="广告发送">
              <el-switch v-model="form.enableAdSending" :active-value="1" :inactive-value="0" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="自动补单">
              <el-switch v-model="form.enableRepair" :active-value="1" :inactive-value="0" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="转发供应商回复">
              <el-switch v-model="form.forwardSupplierReplyToMerchant" :active-value="1" :inactive-value="0" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="其他规则">
          <el-input v-model="formOtherRules" type="textarea" :rows="3" placeholder="JSON（可选）" />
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
import { Plus, Service } from '@element-plus/icons-vue'
import { robotConfigApi } from '@/api/robot'
import { useAuthStore } from '@/stores/auth'
import type { RobotConfig, RobotConfigForm } from '@/types'

const authStore = useAuthStore()
/** 文档：system.robot.manage 租户可授权；超管对租户业务只读 */
const canManage = computed(() =>
  authStore.hasPermission('system.robot.manage') && !authStore.isSuperAdmin,
)
const list = ref<RobotConfig[]>([])
const loading = ref(false)
const dialogVisible = ref(false)
const formLoading = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const formRef = ref<FormInstance>()

const form = reactive<RobotConfigForm>({
  robotName: '', token: '', internalGroupId: null, status: 'running',
  dailyCutTime: '00:00:00', reminderIntervalHours: 1,
  sendFeeRateChange: 0, enableAdSending: 0, enableRepair: 1, forwardSupplierReplyToMerchant: 0,
  otherRules: null,
})
const formOtherRules = ref('')

function jsonToText(val: unknown): string {
  if (val == null || val === '') return ''
  return typeof val === 'string' ? val : JSON.stringify(val, null, 2)
}

function textToJson(val: string): unknown | null {
  const t = val.trim()
  if (!t) return null
  try { return JSON.parse(t) } catch { return t }
}

const EMPTY_FORM: RobotConfigForm = {
  robotName: '', token: '', internalGroupId: null, status: 'running',
  dailyCutTime: '00:00:00', reminderIntervalHours: 1,
  sendFeeRateChange: 0, enableAdSending: 0, enableRepair: 1, forwardSupplierReplyToMerchant: 0,
  otherRules: null,
}

const rules: FormRules = {
  robotName: [{ required: true, message: '请输入机器人名称' }],
  token: [{ required: true, message: '请输入 Token' }],
}

async function loadData() {
  loading.value = true
  try { list.value = await robotConfigApi.getList() } finally { loading.value = false }
}

async function openForm(row: RobotConfig | null) {
  isEdit.value = !!row
  dialogVisible.value = true
  if (row) {
    formLoading.value = true
    try {
      const detail = await robotConfigApi.getDetail(row.id)
      Object.assign(form, { ...detail })
      formOtherRules.value = jsonToText(detail.otherRules)
    } finally { formLoading.value = false }
  } else {
    Object.assign(form, { ...EMPTY_FORM, id: null })
    formOtherRules.value = ''
  }
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  form.otherRules = textToJson(formOtherRules.value)
  saving.value = true
  try {
    await robotConfigApi.save(form)
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } finally { saving.value = false }
}

async function handleDelete(row: RobotConfig) {
  await ElMessageBox.confirm(`确认删除机器人「${row.robotName}」？`, '删除确认', { type: 'warning' })
  await robotConfigApi.delete(row.id)
  ElMessage.success('删除成功')
  loadData()
}

onMounted(loadData)
</script>

<style scoped>
.robot-list { display: flex; flex-direction: column; gap: 16px; }

.robot-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 20px 24px;
  transition: border-color 0.2s;
}

.robot-card:hover { border-color: rgba(96, 165, 250, 0.2); }

.robot-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }

.robot-name { display: flex; align-items: center; gap: 8px; font-size: 16px; font-weight: 600; color: #1e293b; }

.robot-actions { display: flex; align-items: center; gap: 8px; }

.robot-info { display: flex; gap: 32px; margin-bottom: 12px; }

.info-item { display: flex; gap: 8px; align-items: center; }

.info-label { font-size: 12px; color: #334155; }

.info-value { font-size: 13px; color: #1e293b; }

.info-value.mono { font-family: 'Courier New', monospace; color: #334155; }

.robot-switches { display: flex; flex-wrap: wrap; gap: 8px; }
</style>
