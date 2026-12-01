<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>加急客服</h2>
      <el-button v-if="canManage" type="primary" :icon="Plus" @click="openForm(null)">新增客服</el-button>
    </div>
    <p class="hint">代收商户群发送「订单号 加急」时，按东八区当前时间艾特正在值班的客服。停用后不再被艾特。</p>

    <div class="table-card">
      <el-table v-loading="loading" :data="list" stripe style="width: 100%">
        <el-table-column label="客服" prop="staffName" min-width="120" show-overflow-tooltip />
        <el-table-column label="Telegram" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">@{{ row.telegramUsername }}</template>
        </el-table-column>
        <el-table-column label="在线星期" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">{{ formatWeekdays(row.weekdays) }}</template>
        </el-table-column>
        <el-table-column label="在线时段" min-width="160">
          <template #default="{ row }">{{ formatShift(row.startTime, row.endTime) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-switch
              v-if="canManage"
              :model-value="row.status"
              :active-value="1"
              :inactive-value="0"
              :loading="statusSavingId === row.id"
              @change="(val: string | number | boolean) => onToggleStatus(row, Number(val))"
            />
            <el-tag v-else :type="row.status === 1 ? 'success' : 'info'" size="small">
              {{ row.status === 1 ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="canManage" label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button text type="warning" size="small" @click="openForm(row)">编辑</el-button>
            <el-button text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑加急客服' : '新增加急客服'" width="520px" :close-on-click-modal="false">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="108px">
        <el-form-item label="客服名称" prop="staffName">
          <el-input v-model="form.staffName" maxlength="64" placeholder="群里看到的名字" />
        </el-form-item>
        <el-form-item label="Telegram" prop="telegramUsername">
          <el-input v-model="form.telegramUsername" maxlength="33" placeholder="用户名，可带 @" />
        </el-form-item>
        <el-form-item label="在线星期" prop="weekdays">
          <el-checkbox-group v-model="form.weekdays">
            <el-checkbox v-for="day in WEEKDAYS" :key="day.value" :value="day.value">{{ day.label }}</el-checkbox>
          </el-checkbox-group>
        </el-form-item>
        <el-form-item label="开始时间" prop="startTime">
          <el-time-picker
            v-model="form.startTime"
            format="HH:mm"
            value-format="HH:mm"
            placeholder="含此时刻"
            style="width: 100%"
            @change="formRef?.validateField('endTime').catch(() => {})"
          />
        </el-form-item>
        <el-form-item label="结束时间" prop="endTime">
          <el-time-picker v-model="form.endTime" format="HH:mm" value-format="HH:mm" placeholder="不含此时刻" style="width: 100%" />
          <p v-if="crossNight" class="field-hint">结束早于开始，表示跨夜：当天开始之后，以及次日结束之前在线。</p>
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="form.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" />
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
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { cashierSupportStaffApi } from '@/api/system'
import { useAuthStore } from '@/stores/auth'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import type { CashierSupportStaff, CashierSupportStaffForm } from '@/types'

const WEEKDAYS = [
  { value: 1, label: '周一' },
  { value: 2, label: '周二' },
  { value: 3, label: '周三' },
  { value: 4, label: '周四' },
  { value: 5, label: '周五' },
  { value: 6, label: '周六' },
  { value: 7, label: '周日' },
]

const authStore = useAuthStore()
const { canWrite } = useTenantBusinessWrite()
const canManage = computed(() => canWrite.value && authStore.hasPermission('system.cashier_support.manage'))

const list = ref<CashierSupportStaff[]>([])
const loading = ref(false)
const statusSavingId = ref<number | null>(null)

const dialogVisible = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const editId = ref(0)
const formRef = ref<FormInstance>()
const form = reactive({
  staffName: '',
  telegramUsername: '',
  weekdays: [] as number[],
  startTime: '',
  endTime: '',
  status: 1,
})

const crossNight = computed(() => {
  const start = clock(form.startTime)
  const end = clock(form.endTime)
  return !!start && !!end && end < start
})

const rules: FormRules = {
  staffName: [{ required: true, whitespace: true, message: '客服名称不能为空', trigger: 'blur' }],
  telegramUsername: [{ validator: validateUsername, trigger: 'blur' }],
  weekdays: [{ type: 'array', required: true, min: 1, message: '请选择在线星期', trigger: 'change' }],
  startTime: [{ required: true, message: '请选择开始时间', trigger: 'change' }],
  endTime: [{ validator: validateEndTime, trigger: 'change' }],
}

function validateUsername(_rule: unknown, value: string, callback: (error?: Error) => void) {
  const text = (value ?? '').trim()
  if (!/^@?[A-Za-z0-9_]{5,32}$/.test(text)) {
    callback(new Error('Telegram 用户名格式不正确（5-32 位字母、数字或下划线，可带 @）'))
    return
  }
  callback()
}

function validateEndTime(_rule: unknown, value: string, callback: (error?: Error) => void) {
  if (!value) {
    callback(new Error('请选择结束时间'))
    return
  }
  if (form.startTime && clock(value) === clock(form.startTime)) {
    callback(new Error('在线开始时间与结束时间不能相同'))
    return
  }
  callback()
}

function clock(value?: string | null) {
  return (value ?? '').trim().slice(0, 5)
}

function formatWeekdays(csv?: string | null) {
  if (!csv) return '-'
  return csv.split(',')
    .map(part => WEEKDAYS.find(day => day.value === Number(part.trim()))?.label)
    .filter(Boolean)
    .join('、') || '-'
}

function formatShift(start?: string | null, end?: string | null) {
  const from = clock(start)
  const to = clock(end)
  if (!from || !to) return '-'
  return to < from ? `${from} – 次日 ${to}` : `${from} – ${to}`
}

function toPayload(source: {
  staffName: string
  telegramUsername: string
  weekdays: string
  startTime: string
  endTime: string
  status?: number
}, status = source.status): CashierSupportStaffForm {
  return {
    staffName: source.staffName.trim(),
    telegramUsername: source.telegramUsername.trim().replace(/^@/, ''),
    weekdays: source.weekdays,
    startTime: clock(source.startTime),
    endTime: clock(source.endTime),
    status: status === 0 ? 0 : 1,
  }
}

async function loadData() {
  loading.value = true
  try {
    list.value = await cashierSupportStaffApi.list() ?? []
  } finally {
    loading.value = false
  }
}

function openForm(row: CashierSupportStaff | null) {
  isEdit.value = !!row
  editId.value = row?.id ?? 0
  form.staffName = row?.staffName ?? ''
  form.telegramUsername = row?.telegramUsername ?? ''
  form.weekdays = (row?.weekdays ?? '').split(',').map(part => Number(part.trim())).filter(day => day >= 1 && day <= 7)
  form.startTime = clock(row?.startTime)
  form.endTime = clock(row?.endTime)
  form.status = row?.status === 0 ? 0 : 1
  dialogVisible.value = true
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  const weekdays = [...form.weekdays].sort((a, b) => a - b).join(',')
  const payload = toPayload({
    staffName: form.staffName,
    telegramUsername: form.telegramUsername,
    weekdays,
    startTime: form.startTime,
    endTime: form.endTime,
    status: form.status,
  })
  saving.value = true
  try {
    if (isEdit.value) await cashierSupportStaffApi.update(editId.value, payload)
    else await cashierSupportStaffApi.create(payload)
    ElMessage.success('保存成功')
    dialogVisible.value = false
    await loadData()
  } finally {
    saving.value = false
  }
}

async function onToggleStatus(row: CashierSupportStaff, status: number) {
  if (status !== 0 && status !== 1) return
  if (status === row.status) return
  statusSavingId.value = row.id
  try {
    await cashierSupportStaffApi.update(row.id, toPayload(row, status))
    row.status = status
    ElMessage.success(status === 1 ? '已启用' : '已停用')
  } catch {
    await loadData()
  } finally {
    statusSavingId.value = null
  }
}

async function handleDelete(row: CashierSupportStaff) {
  await ElMessageBox.confirm(`确认删除客服「${row.staffName}」？删除后不再被艾特。`, '删除确认', { type: 'warning' })
  await cashierSupportStaffApi.delete(row.id)
  ElMessage.success('已删除')
  await loadData()
}

onMounted(loadData)
</script>

<style scoped>
.hint { margin: 0 0 12px; font-size: 13px; color: #334155; line-height: 1.5; }
.field-hint { margin: 6px 0 0; font-size: 12px; color: #334155; line-height: 1.5; }
</style>
