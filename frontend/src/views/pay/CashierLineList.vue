<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>收银台线路</h2>
      <div class="page-title-bar-actions">
        <el-radio-group v-if="tab === 'page'" v-model="range" size="small" @change="loadData">
          <el-radio-button value="today">今日</el-radio-button>
          <el-radio-button value="1h">最近1小时</el-radio-button>
          <el-radio-button value="24h">最近24小时</el-radio-button>
        </el-radio-group>
        <el-button v-if="tab === 'page' && canManage" type="primary" :icon="Plus" @click="openForm(null)">新增线路</el-button>
      </div>
    </div>
    <el-tabs v-model="tab">
      <el-tab-pane label="收银台线路" name="page">
    <p class="hint">商户收银台下单时，启用中的线路决定链接域名。未设置或线路停用时使用系统收银台域名；系统收银台域名也没配时，新链接无法生成。新建代收商户会自动使用默认线路。默认线路不能停用或删除，须先把其他启用线路设为默认。码商绑定的线路只用于拉单测试。会员上次链接超时仍未打开时，下次下单会自动换一条启用线路。域名被拦截时可以停用该线路，使用它的商户和码商会改用系统收银台域名。已经发出的链接不会变。页面请求或测速上报到达后台都算打开。打开率只统计已有结果的链接，尚未过期且未打开的不计入；低于 80% 标红。下单率只说明打开页面后有没有下单。商户不打开页面、直接调接口下单的链接单独计入直接下单，不算访问成功、失败、待定，也不算下单数。刚下发的链接会员可能还没来得及下单，今日下单率会偏低，对比线路建议看最近24小时。</p>

    <div class="table-card">
      <el-table v-loading="loading" :data="list" stripe style="width: 100%">
        <el-table-column label="线路" min-width="150">
          <template #default="{ row }">
            <span class="line-name">{{ row.lineName }}</span>
            <el-tag v-if="row.isDefault === 1" size="small" type="success" class="default-tag">默认</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="域名" prop="domain" min-width="220" show-overflow-tooltip />
        <el-table-column label="使用商户" width="90" align="right">
          <template #default="{ row }">{{ row.merchantCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="使用码商" width="90" align="right">
          <template #default="{ row }">{{ row.codeMerchantCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="下发" width="72" align="right">
          <template #default="{ row }">{{ row.issuedCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="访问成功" width="90" align="right">
          <template #default="{ row }">{{ row.openedCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="访问失败" width="90" align="right">
          <template #default="{ row }">{{ row.failedCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="待定" width="72" align="right">
          <template #default="{ row }">{{ row.waitingCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="下单" width="72" align="right">
          <template #default="{ row }">{{ row.orderedCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="直接下单" width="90" align="right">
          <template #default="{ row }">{{ row.directOrderCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="打开率" width="100" align="right">
          <template #default="{ row }">
            <span class="rate-open" :class="{ 'is-low': isOpenRateLow(row) }">{{ formatRate(row.openRate) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="下单率" width="90" align="right">
          <template #default="{ row }">{{ formatRate(row.orderRate) }}</template>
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
              :disabled="row.isDefault === 1"
              :loading="statusSavingId === row.id"
              @change="(val: string | number | boolean) => onToggleStatus(row, Number(val))"
            />
            <el-tag v-else :type="row.status === 1 ? 'success' : 'info'" size="small">
              {{ row.status === 1 ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="canManage" label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.isDefault !== 1"
              text
              type="primary"
              size="small"
              :disabled="row.status !== 1"
              :loading="defaultSavingId === row.id"
              @click="handleSetDefault(row)"
            >设为默认</el-button>
            <el-button text type="warning" size="small" @click="openForm(row)">编辑</el-button>
            <el-button text type="danger" size="small" :disabled="row.isDefault === 1" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑线路' : '新增线路'" width="520px" :close-on-click-modal="false">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="88px">
        <el-form-item label="线路名称" prop="lineName">
          <el-input v-model="form.lineName" maxlength="64" placeholder="如 线路A" />
        </el-form-item>
        <el-form-item label="域名" prop="domain">
          <el-input v-model="form.domain" placeholder="请输入，如 pay1.example.com" />
          <p class="field-hint">不写协议时按 https 保存，路径会被去掉。不能和已有线路使用同一个域名。</p>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" maxlength="255" placeholder="选填" />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="form.status" :active-value="1" :inactive-value="0" :disabled="editingDefault" active-text="启用" inactive-text="停用" />
          <p class="field-hint">{{ editingDefault ? '默认线路不能停用，请先将其他线路设为默认。' : '停用后，使用该线路的商户新订单、码商拉单测试立即改用系统收银台域名。重新启用后恢复。' }}</p>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>
      </el-tab-pane>
      <el-tab-pane label="API 线路" name="api" lazy>
        <CashierApiLinePanel />
      </el-tab-pane>
      <el-tab-pane label="图片域名" name="image" lazy>
        <CashierImageLinePanel />
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { cashierLineApi } from '@/api/cashierLine'
import CashierApiLinePanel from '@/views/pay/CashierApiLinePanel.vue'
import CashierImageLinePanel from '@/views/pay/CashierImageLinePanel.vue'
import { useAuthStore } from '@/stores/auth'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import type { CashierLine, CashierLineForm, CashierLineStatRange } from '@/types'

const authStore = useAuthStore()
const { canWrite } = useTenantBusinessWrite()
const canManage = computed(() => canWrite.value && authStore.hasPermission('pay.cashier_line.manage'))

const tab = ref('page')
const list = ref<CashierLine[]>([])
const loading = ref(false)
const statusSavingId = ref<number | null>(null)
const defaultSavingId = ref<number | null>(null)
const editingDefault = ref(false)
const range = ref<CashierLineStatRange>('today')
const OPEN_RATE_WARN = 80

function formatRate(value?: number | null) {
  if (value == null || Number.isNaN(Number(value))) return '—'
  return `${Number(value).toFixed(2)}%`
}

function isOpenRateLow(row: CashierLine) {
  return row.openRate != null && Number(row.openRate) < OPEN_RATE_WARN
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
    list.value = await cashierLineApi.list(range.value) ?? []
  } finally {
    loading.value = false
  }
}

function openForm(row: CashierLine | null) {
  isEdit.value = !!row
  editId.value = row?.id ?? 0
  editingDefault.value = row?.isDefault === 1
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
    if (isEdit.value) await cashierLineApi.update(editId.value, payload)
    else await cashierLineApi.create(payload)
    ElMessage.success('保存成功')
    dialogVisible.value = false
    await loadData()
  } finally {
    saving.value = false
  }
}

async function onToggleStatus(row: CashierLine, status: number) {
  if (status !== 0 && status !== 1) return
  if (status === row.status) return
  if (row.isDefault === 1 && status === 0) {
    ElMessage.warning('默认线路不能停用，请先将其他线路设为默认')
    return
  }
  statusSavingId.value = row.id
  try {
    await cashierLineApi.update(row.id, toPayload(row, status))
    ElMessage.success(status === 1 ? '已启用' : '已停用')
    await loadData()
  } catch {
    await loadData()
  } finally {
    statusSavingId.value = null
  }
}

async function handleSetDefault(row: CashierLine) {
  if (row.isDefault === 1) return
  if (row.status !== 1) {
    ElMessage.warning('线路已停用，请先启用再设为默认')
    return
  }
  defaultSavingId.value = row.id
  try {
    await cashierLineApi.setDefault(row.id)
    ElMessage.success('已设为默认线路')
    await loadData()
  } finally {
    defaultSavingId.value = null
  }
}

async function handleDelete(row: CashierLine) {
  if (row.isDefault === 1) {
    ElMessage.warning('默认线路不能删除，请先将其他线路设为默认')
    return
  }
  const merchants = row.merchantCount ?? 0
  const codeMerchants = row.codeMerchantCount ?? 0
  if (merchants > 0 || codeMerchants > 0) {
    const parts = [
      merchants > 0 ? `${merchants} 个商户` : '',
      codeMerchants > 0 ? `${codeMerchants} 个码商` : '',
    ].filter(Boolean)
    ElMessage.warning(`该线路仍有 ${parts.join('、')}在使用，请先更换线路`)
    return
  }
  try {
    await ElMessageBox.confirm(`确认删除线路「${row.lineName}」？`, '删除确认', { type: 'warning' })
  } catch {
    return
  }
  await cashierLineApi.delete(row.id)
  ElMessage.success('已删除')
  await loadData()
}

onMounted(loadData)
</script>

<style scoped>
.hint { margin: 0 0 12px; font-size: 13px; color: #334155; line-height: 1.5; }
.field-hint { margin: 6px 0 0; font-size: 12px; color: #334155; line-height: 1.5; }
.line-name { margin-right: 6px; }
.default-tag { vertical-align: middle; }
.rate-open { font-weight: 700; font-size: 15px; color: #0f172a; }
.rate-open.is-low { color: #e02020; }
</style>
