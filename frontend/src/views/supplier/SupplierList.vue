<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>供应商管理</h2>
      <el-button type="primary" :icon="Plus" @click="openForm(null)">新增供应商</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="供应商名称">
        <el-input v-model="query.supplierName" placeholder="请输入" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 100px">
          <el-option label="启用" :value="1" />
          <el-option label="禁用" :value="0" />
        </el-select>
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="供应商名称" prop="supplierName" min-width="140" show-overflow-tooltip />
        <el-table-column label="服务名称" prop="serviceName" min-width="120" show-overflow-tooltip />
        <el-table-column label="商户标识" prop="merchantIdentifier" min-width="120" show-overflow-tooltip>
          <template #default="{ row }"><span class="mono-text">{{ row.merchantIdentifier }}</span></template>
        </el-table-column>
        <el-table-column label="回调超时(分)" prop="callbackTimeoutMinutes" min-width="110" align="center" />
        <el-table-column label="状态" min-width="80" align="center">
          <template #default="{ row }">
            <el-switch v-model="row.status" :active-value="1" :inactive-value="0" @change="toggleStatus(row)" />
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="120" fixed="right">
          <template #default="{ row }">
            <el-button text type="warning" size="small" @click="openForm(row)">编辑</el-button>
            <el-button text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑供应商' : '新增供应商'" width="600px" :close-on-click-modal="false">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="110px">
        <el-form-item label="供应商名称" prop="supplierName">
          <el-input v-model="form.supplierName" placeholder="请输入" />
        </el-form-item>
        <el-form-item label="服务名称">
          <el-input v-model="form.serviceName" placeholder="请输入" />
        </el-form-item>
        <el-form-item label="商户标识">
          <el-input v-model="form.merchantIdentifier" placeholder="请输入" />
        </el-form-item>
        <el-form-item label="AppID">
          <el-input v-model="form.appId" placeholder="请输入" />
        </el-form-item>
        <el-form-item label="密钥">
          <el-input v-model="form.secretKey" placeholder="请输入" show-password />
        </el-form-item>
        <el-form-item label="提单地址">
          <el-input v-model="form.orderSubmitUrl" placeholder="https://" />
        </el-form-item>
        <el-form-item label="查询地址">
          <el-input v-model="form.queryStatusUrl" placeholder="https://" />
        </el-form-item>
        <el-form-item label="回调地址">
          <el-input v-model="form.callbackUrl" placeholder="https://" />
        </el-form-item>
        <el-form-item label="回调类型">
          <el-input v-model="form.callbackType" placeholder="default" />
        </el-form-item>
        <el-form-item label="回调超时(分)">
          <el-input-number v-model="form.callbackTimeoutMinutes" :min="1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="form.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="禁用" />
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
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { supplierApi } from '@/api/supplier'
import type { Supplier, SupplierForm, SupplierQuery } from '@/types'

const list = ref<Supplier[]>([])
const total = ref(0)
const loading = ref(false)
const dialogVisible = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const formRef = ref<FormInstance>()
const query = reactive<SupplierQuery>({ pageNumber: 1, pageSize: 20 })

const form = reactive<SupplierForm>({
  supplierName: '', serviceName: '', merchantIdentifier: '', appId: '',
  secretKey: '', orderSubmitUrl: '', queryStatusUrl: '', callbackUrl: '',
  callbackType: 'default', callbackTimeoutMinutes: 30, status: 1,
})

const rules: FormRules = { supplierName: [{ required: true, message: '请输入供应商名称' }] }

async function loadData() {
  loading.value = true
  try {
    const res = await supplierApi.getList(query)
    list.value = res.records
    total.value = res.totalRow
  } finally { loading.value = false }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() { Object.assign(query, { pageNumber: 1, pageSize: 20, supplierName: '', status: undefined }); loadData() }
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

function openForm(row: Supplier | null) {
  isEdit.value = !!row
  if (row) Object.assign(form, { ...row, id: row.id })
  else Object.assign(form, { id: null, supplierName: '', serviceName: '', merchantIdentifier: '', appId: '', secretKey: '', orderSubmitUrl: '', queryStatusUrl: '', callbackUrl: '', callbackType: 'default', callbackTimeoutMinutes: 30, status: 1 })
  dialogVisible.value = true
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    await supplierApi.save(form)
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } finally { saving.value = false }
}

async function toggleStatus(row: Supplier) {
  await supplierApi.updateStatus(row.id, { status: row.status })
  ElMessage.success('状态已更新')
}

async function handleDelete(row: Supplier) {
  await ElMessageBox.confirm(`确认删除供应商「${row.supplierName}」？`, '删除确认', { type: 'warning' })
  await supplierApi.delete(row.id)
  ElMessage.success('删除成功')
  loadData()
}

onMounted(loadData)
</script>

<style scoped>
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #94a3b8; }
</style>
