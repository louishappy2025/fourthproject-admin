<template>
  <div>
    <div class="panel-actions">
      <el-select v-model="lineTypeFilter" placeholder="全部类型" clearable style="width: 140px" @change="loadData">
        <el-option label="收银台" :value="1" />
        <el-option label="后台管理" :value="2" />
      </el-select>
      <el-button v-if="canManage" type="primary" :icon="Plus" @click="openForm(null)">新增图片域名</el-button>
    </div>
    <p class="hint">收银台类型给收银台使用，后台管理类型给审单页加载凭证图片使用。没有启用的后台管理类型域名时，审单页通过后台接口取图。新增、停用、删除后，重新打开订单详情即生效。知道图片链接即可查看。</p>

    <div class="table-card">
      <el-table v-loading="loading" :data="list" stripe style="width: 100%">
        <el-table-column label="名称" prop="lineName" min-width="120" show-overflow-tooltip />
        <el-table-column label="域名" prop="domain" min-width="240" show-overflow-tooltip />
        <el-table-column label="类型" width="110" align="center">
          <template #default="{ row }">{{ imageLineTypeLabel(row) }}</template>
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

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑图片域名' : '新增图片域名'" width="520px" :close-on-click-modal="false" append-to-body>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="88px">
        <el-form-item label="名称" prop="lineName">
          <el-input v-model="form.lineName" maxlength="64" placeholder="如 图片-1" />
        </el-form-item>
        <el-form-item label="域名" prop="domain">
          <el-input v-model="form.domain" placeholder="请输入，如 img1.example.com" />
          <p class="field-hint">不写协议时按 https 保存，路径会被去掉。不能和已有图片域名重复。</p>
        </el-form-item>
        <el-form-item label="类型" prop="lineType">
          <el-select v-model="form.lineType" style="width: 100%">
            <el-option label="收银台" :value="1" />
            <el-option label="后台管理" :value="2" />
          </el-select>
          <p class="field-hint">收银台类型给收银台使用，后台管理类型给审单页加载凭证图片使用。</p>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" maxlength="255" placeholder="选填" />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="form.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" />
          <p class="field-hint">停用后不再使用该域名。若已没有启用的后台管理类型域名，审单页凭证改为经后台接口取图。</p>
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
import { cashierImageLineApi } from '@/api/cashierLine'
import { useAuthStore } from '@/stores/auth'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import type { CashierImageLine, CashierImageLineForm, CashierImageLineType } from '@/types'

const authStore = useAuthStore()
const { canWrite } = useTenantBusinessWrite()
const canManage = computed(() => canWrite.value && authStore.hasPermission('pay.cashier_line.manage'))

const list = ref<CashierImageLine[]>([])
const loading = ref(false)
const statusSavingId = ref<number | null>(null)
const lineTypeFilter = ref<CashierImageLineType | undefined>()

const dialogVisible = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const editId = ref(0)
const formRef = ref<FormInstance>()
const form = reactive({ lineName: '', domain: '', lineType: 1 as CashierImageLineType, remark: '', status: 1 })

const rules: FormRules = {
  lineName: [
    { required: true, whitespace: true, message: '名称不能为空', trigger: 'blur' },
    { max: 64, message: '名称不能超过 64 个字符', trigger: 'blur' },
  ],
  domain: [{ required: true, whitespace: true, message: '请填写图片域名', trigger: 'blur' }],
  lineType: [{ required: true, message: '请选择类型', trigger: 'change' }],
}

function normalizeLineType(value?: number | null): CashierImageLineType {
  return value === 2 ? 2 : 1
}

function imageLineTypeLabel(row: CashierImageLine) {
  if (row.lineTypeName) return row.lineTypeName
  return normalizeLineType(row.lineType) === 2 ? '后台管理' : '收银台'
}

function toPayload(
  source: { lineName: string; domain: string; lineType?: number | null; remark?: string | null; status?: number },
  status = source.status,
): CashierImageLineForm {
  const remark = source.remark?.trim()
  return {
    lineName: source.lineName.trim(),
    domain: source.domain.trim(),
    lineType: normalizeLineType(source.lineType),
    remark: remark || null,
    status: status === 0 ? 0 : 1,
  }
}

async function loadData() {
  loading.value = true
  try {
    list.value = await cashierImageLineApi.list(lineTypeFilter.value) ?? []
  } finally {
    loading.value = false
  }
}

function openForm(row: CashierImageLine | null) {
  isEdit.value = !!row
  editId.value = row?.id ?? 0
  form.lineName = row?.lineName ?? ''
  form.domain = row?.domain ?? ''
  form.lineType = normalizeLineType(row?.lineType)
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
    if (isEdit.value) await cashierImageLineApi.update(editId.value, payload)
    else await cashierImageLineApi.create(payload)
    ElMessage.success('保存成功')
    dialogVisible.value = false
    await loadData()
  } finally {
    saving.value = false
  }
}

async function onToggleStatus(row: CashierImageLine, status: number) {
  if (status !== 0 && status !== 1) return
  if (status === row.status) return
  statusSavingId.value = row.id
  try {
    await cashierImageLineApi.update(row.id, toPayload(row, status))
    row.status = status
    ElMessage.success(status === 1 ? '已启用' : '已停用')
  } catch {
    await loadData()
  } finally {
    statusSavingId.value = null
  }
}

async function handleDelete(row: CashierImageLine) {
  try {
    await ElMessageBox.confirm(`确认删除图片域名「${row.lineName}」？删除后不再使用该域名。`, '删除确认', { type: 'warning' })
  } catch {
    return
  }
  await cashierImageLineApi.delete(row.id)
  ElMessage.success('已删除')
  await loadData()
}

onMounted(loadData)
</script>

<style scoped>
.panel-actions { display: flex; justify-content: flex-end; align-items: center; gap: 12px; margin-bottom: 12px; }
.hint { margin: 0 0 12px; font-size: 13px; color: #334155; line-height: 1.5; }
.field-hint { margin: 6px 0 0; font-size: 12px; color: #334155; line-height: 1.5; }
</style>
