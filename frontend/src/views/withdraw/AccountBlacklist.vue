<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>账号黑名单</h2>
      <el-button v-if="canManage" type="primary" :icon="Plus" @click="openForm">新增黑名单</el-button>
    </div>

    <p class="page-desc">代付收款账号（支付宝 / 银行卡）命中黑名单时会直接拒单，不创建订单、不扣商户余额。</p>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="账号">
        <el-input v-model="query.keyword" placeholder="模糊搜索" clearable style="width: 200px" />
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="账号" prop="accountNo" min-width="200" show-overflow-tooltip>
          <template #default="{ row }"><span class="mono-text">{{ row.accountNo }}</span></template>
        </el-table-column>
        <el-table-column label="类型" min-width="100" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="accountTypeTag(row.accountType)">{{ accountTypeLabel(row.accountType) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="备注" prop="remark" min-width="160" show-overflow-tooltip>
          <template #default="{ row }"><span class="text-muted">{{ row.remark || '-' }}</span></template>
        </el-table-column>
        <el-table-column label="操作人" prop="createdBy" min-width="110" />
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column v-if="canManage" label="操作" width="90" fixed="right" align="center">
          <template #default="{ row }">
            <el-button text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="dialogVisible" title="新增黑名单" width="440px" :close-on-click-modal="false">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="80px">
        <el-form-item label="账号" prop="accountNo">
          <el-input v-model="form.accountNo" placeholder="支付宝账号或银行卡号" />
        </el-form-item>
        <el-form-item label="类型" prop="accountType">
          <el-select v-model="form.accountType" style="width: 100%">
            <el-option label="银行卡" value="bank_card" />
            <el-option label="支付宝" value="alipay" />
            <el-option label="其他" value="other" />
          </el-select>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="拉黑原因（可选）" />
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
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { blacklistApi } from '@/api/blacklist'
import { useAuthStore } from '@/stores/auth'
import type { BlacklistAccount, BlacklistAccountForm, BlacklistAccountQuery, BlacklistAccountType } from '@/types'

const authStore = useAuthStore()
const canManage = computed(() => authStore.hasPermission('blacklist.manage'))

const list = ref<BlacklistAccount[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive<BlacklistAccountQuery>({ pageNumber: 1, pageSize: 20, keyword: '' })

const dialogVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<BlacklistAccountForm>({ accountNo: '', accountType: 'bank_card', remark: '' })
const rules: FormRules = {
  accountNo: [{ required: true, message: '请输入账号', trigger: 'blur' }],
}

function accountTypeLabel(type?: string) {
  if (type === 'alipay') return '支付宝'
  if (type === 'bank_card') return '银行卡'
  if (type === 'other') return '其他'
  return type || '-'
}

function accountTypeTag(type?: string) {
  if (type === 'alipay') return 'success'
  if (type === 'bank_card') return 'primary'
  return 'info'
}

async function loadData() {
  loading.value = true
  try {
    const res = await blacklistApi.getList(query)
    list.value = res.records ?? []
    total.value = res.totalRow ?? res.total ?? 0
  } finally {
    loading.value = false
  }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() { Object.assign(query, { pageNumber: 1, pageSize: 20, keyword: '' }); loadData() }
function onPageChange(page: number, size: number) { query.pageNumber = page; query.pageSize = size; loadData() }

function openForm() {
  Object.assign(form, { accountNo: '', accountType: 'bank_card' as BlacklistAccountType, remark: '' })
  dialogVisible.value = true
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    await blacklistApi.create({
      accountNo: form.accountNo.trim(),
      accountType: form.accountType || 'other',
      remark: form.remark?.trim() || undefined,
    })
    ElMessage.success('已加入黑名单')
    dialogVisible.value = false
    loadData()
  } finally {
    saving.value = false
  }
}

async function handleDelete(row: BlacklistAccount) {
  await ElMessageBox.confirm(`确认将账号「${row.accountNo}」移出黑名单？`, '删除确认', { type: 'warning' })
  await blacklistApi.delete(row.id)
  ElMessage.success('已删除')
  loadData()
}

onMounted(() => { loadData() })
</script>

<style scoped>
.page-desc { margin: 0 0 12px; font-size: 13px; color: #64748b; line-height: 1.5; }
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }
.text-muted { color: #6b7280; }
</style>
