<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>通道管理</h2>
      <el-button type="primary" :icon="Plus" @click="openForm(null)">新增通道</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="通道名称">
        <el-input v-model="query.channelName" placeholder="请输入" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="通道代码">
        <el-input v-model="query.channelCode" placeholder="请输入" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 100px">
          <el-option label="启用" :value="1" />
          <el-option label="禁用" :value="0" />
        </el-select>
      </el-form-item>
      <el-form-item label="优先级">
        <el-select v-model="query.priorityStatus" placeholder="全部" clearable style="width: 100px">
          <el-option label="优先" :value="1" />
          <el-option label="普通" :value="0" />
        </el-select>
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="通道名称" prop="channelName" min-width="140" show-overflow-tooltip />
        <el-table-column label="通道代码" prop="channelCode" min-width="130">
          <template #default="{ row }"><span class="mono-text">{{ row.channelCode }}</span></template>
        </el-table-column>
        <el-table-column label="供应商" prop="supplierName" min-width="120" show-overflow-tooltip />
        <el-table-column label="费率" prop="rate" min-width="80" align="right">
          <template #default="{ row }">{{ (row.rate * 100).toFixed(3) }}%</template>
        </el-table-column>
        <el-table-column label="权重" prop="weight" min-width="70" align="center" />
        <el-table-column label="单笔费" prop="singleFee" min-width="80" align="right">
          <template #default="{ row }">{{ row.singleFee > 0 ? `¥${row.singleFee}` : '-' }}</template>
        </el-table-column>
        <el-table-column label="优先" min-width="70" align="center">
          <template #default="{ row }">
            <el-switch v-model="row.priorityStatus" :active-value="1" :inactive-value="0" @change="togglePriority(row)" />
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="70" align="center">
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

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑通道' : '新增通道'" width="500px" :close-on-click-modal="false">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="供应商ID" prop="supplierId">
          <el-input-number v-model="form.supplierId" :min="1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="通道名称" prop="channelName">
          <el-input v-model="form.channelName" placeholder="请输入" />
        </el-form-item>
        <el-form-item label="通道代码" prop="channelCode">
          <el-input v-model="form.channelCode" placeholder="如: QUICK_A" />
        </el-form-item>
        <el-form-item label="费率">
          <el-input-number v-model="form.rate" :min="0" :max="1" :step="0.001" :precision="4" style="width: 100%" />
        </el-form-item>
        <el-form-item label="权重">
          <el-input-number v-model="form.weight" :min="0" :max="10000" style="width: 100%" />
        </el-form-item>
        <el-form-item label="单笔费">
          <el-input-number v-model="form.singleFee" :min="0" :precision="2" style="width: 100%" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="状态">
              <el-switch v-model="form.status" :active-value="1" :inactive-value="0" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="优先级">
              <el-switch v-model="form.priorityStatus" :active-value="1" :inactive-value="0" />
            </el-form-item>
          </el-col>
        </el-row>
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
import { channelApi } from '@/api/channel'
import type { Channel, ChannelForm, ChannelQuery } from '@/types'

const list = ref<Channel[]>([])
const total = ref(0)
const loading = ref(false)
const dialogVisible = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const formRef = ref<FormInstance>()
const query = reactive<ChannelQuery>({ pageNumber: 1, pageSize: 20 })

const form = reactive<ChannelForm>({ supplierId: 0, channelName: '', channelCode: '', rate: 0, weight: 100, priorityStatus: 0, singleFee: 0, status: 1 })

const rules: FormRules = {
  supplierId: [{ required: true, type: 'number', min: 1, message: '请输入供应商ID' }],
  channelName: [{ required: true, message: '请输入通道名称' }],
  channelCode: [{ required: true, message: '请输入通道代码' }],
}

async function loadData() {
  loading.value = true
  try {
    const res = await channelApi.getList(query)
    list.value = res.records
    total.value = res.totalRow
  } finally { loading.value = false }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() { Object.assign(query, { pageNumber: 1, pageSize: 20, channelName: '', channelCode: '', status: undefined, priorityStatus: undefined }); loadData() }
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

function openForm(row: Channel | null) {
  isEdit.value = !!row
  if (row) Object.assign(form, { id: row.id, supplierId: row.supplierId, channelName: row.channelName, channelCode: row.channelCode, rate: row.rate, weight: row.weight, priorityStatus: row.priorityStatus, singleFee: row.singleFee, status: row.status })
  else Object.assign(form, { id: null, supplierId: 0, channelName: '', channelCode: '', rate: 0, weight: 100, priorityStatus: 0, singleFee: 0, status: 1 })
  dialogVisible.value = true
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    await channelApi.save(form)
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } finally { saving.value = false }
}

async function toggleStatus(row: Channel) {
  await channelApi.updateStatus(row.id, { status: row.status })
  ElMessage.success('状态已更新')
}

async function togglePriority(row: Channel) {
  await channelApi.updatePriority(row.id, { priorityStatus: row.priorityStatus })
  ElMessage.success('优先级已更新')
}

async function handleDelete(row: Channel) {
  await ElMessageBox.confirm(`确认删除通道「${row.channelName}」？`, '删除确认', { type: 'warning' })
  await channelApi.delete(row.id)
  ElMessage.success('删除成功')
  loadData()
}

onMounted(loadData)
</script>

<style scoped>
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #94a3b8; }
</style>
