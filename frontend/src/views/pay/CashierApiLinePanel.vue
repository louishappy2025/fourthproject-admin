<template>
  <div>
    <div class="panel-actions">
      <el-radio-group v-model="range" size="small" @change="loadData">
        <el-radio-button value="today">今日</el-radio-button>
        <el-radio-button value="1h">最近1小时</el-radio-button>
        <el-radio-button value="24h">最近24小时</el-radio-button>
      </el-radio-group>
      <el-button v-if="canManage" type="primary" :icon="Plus" @click="openForm(null)">新增线路</el-button>
    </div>
    <p class="hint">收银台页面打开后会向这些 API 域名测速，选第一个能通的使用。本页只登记和统计，域名列表由收银台站点上的配置文件提供，两边需要保持一致。不通率达到 50% 标红。停用只是管理标记，不影响测速。</p>

    <div class="table-card">
      <el-table v-loading="loading" :data="list" stripe style="width: 100%">
        <el-table-column label="线路" prop="lineName" min-width="120" show-overflow-tooltip />
        <el-table-column label="域名" prop="domain" min-width="240" show-overflow-tooltip />
        <el-table-column label="测速" width="80" align="right">
          <template #default="{ row }">{{ row.probeCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="不通" width="80" align="right">
          <template #default="{ row }">{{ row.failedCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="选用" width="80" align="right">
          <template #default="{ row }">{{ row.selectedCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="不通率" width="100" align="right">
          <template #default="{ row }">
            <span class="rate" :class="{ 'is-high': isFailRateHigh(row) }">{{ formatRate(row.failRate) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="平均耗时" width="110" align="right">
          <template #default="{ row }">{{ formatLatency(row.avgLatencyMs) }}</template>
        </el-table-column>
        <el-table-column label="备注" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.remark || '-' }}</template>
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

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑 API 线路' : '新增 API 线路'" width="520px" :close-on-click-modal="false" append-to-body>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="88px">
        <el-form-item label="线路名称" prop="lineName">
          <el-input v-model="form.lineName" maxlength="64" placeholder="如 API-1" />
        </el-form-item>
        <el-form-item label="域名" prop="domain">
          <el-input v-model="form.domain" placeholder="请输入，如 api1.example.com" />
          <p class="field-hint">不写协议时按 https 保存，路径会被去掉。不能和已有 API 线路使用同一个域名。</p>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" maxlength="255" placeholder="选填" />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="form.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" />
          <p class="field-hint">停用只作标记，收银台仍会测速并统计。</p>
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
import { cashierApiLineApi } from '@/api/cashierLine'
import { useAuthStore } from '@/stores/auth'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import type { CashierApiLine, CashierLineForm, CashierLineStatRange } from '@/types'

const FAIL_RATE_WARN = 50

const authStore = useAuthStore()
const { canWrite } = useTenantBusinessWrite()
const canManage = computed(() => canWrite.value && authStore.hasPermission('pay.cashier_line.manage'))

const list = ref<CashierApiLine[]>([])
const loading = ref(false)
const statusSavingId = ref<number | null>(null)
const range = ref<CashierLineStatRange>('today')

function formatRate(value?: number | null) {
  if (value == null || Number.isNaN(Number(value))) return '—'
  return `${Number(value).toFixed(2)}%`
}

function formatLatency(value?: number | null) {
  if (value == null || Number.isNaN(Number(value))) return '—'
  return `${Math.round(Number(value))} ms`
}

function isFailRateHigh(row: CashierApiLine) {
  return row.failRate != null && Number(row.failRate) >= FAIL_RATE_WARN
}

const dialogVisible = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const editId = ref(0)
const formRef = ref<FormInstance>()
const form = reactive({ lineName: '', domain: '', remark: '', status: 1 })

const rules: FormRules = {
  lineName: [
    { required: true, whitespace: true, message: '线路名称不能为空', trigger: 'blur' },
    { max: 64, message: '线路名称不能超过 64 个字符', trigger: 'blur' },
  ],
  domain: [{ required: true, whitespace: true, message: '请填写线路域名', trigger: 'blur' }],
}

function toPayload(source: { lineName: string; domain: string; remark?: string | null; status?: number }, status = source.status): CashierLineForm {
  const remark = source.remark?.trim()
  return {
    lineName: source.lineName.trim(),
    domain: source.domain.trim(),
    remark: remark || null,
    status: status === 0 ? 0 : 1,
  }
}

async function loadData() {
  loading.value = true
  try {
    list.value = await cashierApiLineApi.list(range.value) ?? []
  } finally {
    loading.value = false
  }
}

function openForm(row: CashierApiLine | null) {
  isEdit.value = !!row
  editId.value = row?.id ?? 0
  form.lineName = row?.lineName ?? ''
  form.domain = row?.domain ?? ''
  form.remark = row?.remark ?? ''
  form.status = row?.status === 0 ? 0 : 1
  dialogVisible.value = true
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  if ((form.remark?.trim().length ?? 0) > 255) {
    ElMessage.warning('备注不能超过 255 个字符')
    return
  }
  saving.value = true
  try {
    const payload = toPayload(form)
    if (isEdit.value) await cashierApiLineApi.update(editId.value, payload)
    else await cashierApiLineApi.create(payload)
    ElMessage.success('保存成功')
    dialogVisible.value = false
    await loadData()
  } finally {
    saving.value = false
  }
}

async function onToggleStatus(row: CashierApiLine, status: number) {
  if (status !== 0 && status !== 1) return
  if (status === row.status) return
  statusSavingId.value = row.id
  try {
    await cashierApiLineApi.update(row.id, toPayload(row, status))
    row.status = status
    ElMessage.success(status === 1 ? '已启用' : '已停用')
  } catch {
    await loadData()
  } finally {
    statusSavingId.value = null
  }
}

async function handleDelete(row: CashierApiLine) {
  try {
    await ElMessageBox.confirm(`确认删除 API 线路「${row.lineName}」？`, '删除确认', { type: 'warning' })
  } catch {
    return
  }
  await cashierApiLineApi.delete(row.id)
  ElMessage.success('已删除')
  await loadData()
}

onMounted(loadData)
</script>

<style scoped>
.panel-actions { display: flex; justify-content: flex-end; gap: 12px; margin-bottom: 12px; }
.hint { margin: 0 0 12px; font-size: 13px; color: #334155; line-height: 1.5; }
.field-hint { margin: 6px 0 0; font-size: 12px; color: #334155; line-height: 1.5; }
.rate { font-weight: 700; font-size: 15px; color: #0f172a; }
.rate.is-high { color: #e02020; }
</style>
