<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>机器人管理员</h2>
      <el-button v-if="canManage" type="primary" :icon="Plus" @click="openForm">新增管理员</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="账号">
        <el-input v-model="query.account" placeholder="请输入" clearable style="width: 180px" />
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="ID" prop="id" width="80" />
        <el-table-column label="飞机账号" prop="airplaneAccount" min-width="200" />
        <el-table-column label="备注" prop="remark" min-width="200" show-overflow-tooltip />
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="80" fixed="right">
          <template #default="{ row }">
            <el-button v-if="canManage" text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="dialogVisible" title="新增机器人管理员" width="420px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="飞机账号" prop="airplaneAccount">
          <el-input v-model="form.airplaneAccount" placeholder="如: bot_001" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="选填" />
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
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { robotAdminApi } from '@/api/robot'
import { useAuthStore } from '@/stores/auth'
import type { RobotAdmin, RobotAdminForm, RobotAdminQuery } from '@/types'

const authStore = useAuthStore()
/** 文档：system.robot.manage 租户可授权；超管对租户业务只读 */
const canManage = computed(() =>
  authStore.hasPermission('system.robot.manage') && !authStore.isSuperAdmin,
)
const list = ref<RobotAdmin[]>([])
const total = ref(0)
const loading = ref(false)
const dialogVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const query = reactive<RobotAdminQuery>({ pageNumber: 1, pageSize: 20 })
const form = reactive<RobotAdminForm>({ airplaneAccount: '', remark: '' })
const rules: FormRules = { airplaneAccount: [{ required: true, message: '请输入飞机账号' }] }

async function loadData() {
  loading.value = true
  try {
    const res = await robotAdminApi.getList(query)
    list.value = res.records
    total.value = res.totalRow
  } finally { loading.value = false }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() { Object.assign(query, { pageNumber: 1, pageSize: 20, account: '' }); loadData() }
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

function openForm() { Object.assign(form, { airplaneAccount: '', remark: '' }); dialogVisible.value = true }

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    await robotAdminApi.create(form)
    ElMessage.success('添加成功')
    dialogVisible.value = false
    loadData()
  } finally { saving.value = false }
}

async function handleDelete(row: RobotAdmin) {
  await ElMessageBox.confirm(`确认删除管理员「${row.airplaneAccount}」？`, '删除确认', { type: 'warning' })
  await robotAdminApi.delete(row.id)
  ElMessage.success('删除成功')
  loadData()
}

onMounted(loadData)
</script>

<style scoped>
.text-muted { color: #6b7280; font-size: 13px; }
</style>
