<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>商户分组</h2>
      <el-button v-if="canCreate" type="primary" :icon="Plus" @click="openForm(null)">新增分组</el-button>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="分组名称">
        <el-input v-model="query.groupName" placeholder="模糊搜索" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 100px">
          <el-option label="启用" :value="1" />
          <el-option label="停用" :value="0" />
        </el-select>
      </el-form-item>
    </SearchBar>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="分组名称" prop="groupName" min-width="160" show-overflow-tooltip />
        <el-table-column label="说明" prop="description" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">{{ row.description || '-' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status ? 'success' : 'info'" size="small">{{ row.statusName || (row.status ? '启用' : '停用') }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="代收商户" prop="payMerchantCount" width="90" align="right" />
        <el-table-column label="代付商户" prop="withdrawMerchantCount" width="90" align="right" />
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="240" fixed="right">
          <template #default="{ row }">
            <el-button v-if="canUpdate" text type="warning" size="small" @click="openForm(row)">编辑</el-button>
            <el-button v-if="canView" text type="primary" size="small" @click="openPayChannels(row)">代收通道</el-button>
            <el-button v-if="canView" text type="primary" size="small" @click="openWithdrawChannels(row)">代付通道</el-button>
            <el-button v-if="canDelete" text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
            <span v-if="!canView && !canUpdate && !canDelete" class="text-muted">—</span>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑商户分组' : '新增商户分组'" width="480px" :close-on-click-modal="false">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="分组名称" prop="groupName">
          <el-input v-model="form.groupName" placeholder="同租户内唯一" />
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="form.description" type="textarea" :rows="2" placeholder="选填" />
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

    <el-dialog v-model="payDialogVisible" :title="`代收通道 — ${currentGroup?.groupName ?? ''}`" width="720px" :close-on-click-modal="false">
      <p class="hint">分组通道作为商户备用路由：商户自身绑定优先，其次本组，最后产品级通道。</p>
      <el-table v-loading="channelLoading" :data="payBound" size="small" max-height="280" style="width: 100%; margin-bottom: 16px">
        <el-table-column label="通道" prop="channelName" min-width="180" show-overflow-tooltip />
        <el-table-column label="权重" prop="weight" width="80" align="center" />
        <el-table-column v-if="canUpdate" label="操作" width="80" align="center">
          <template #default="{ row }">
            <el-button text type="danger" size="small" :loading="unbindingId === row.channelId" @click="unbindPay(row)">解绑</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-form v-if="canUpdate" inline>
        <el-form-item label="通道">
          <el-select v-model="payBind.channelIds" multiple filterable placeholder="选择代收通道" style="width: 280px">
            <el-option v-for="c in payChannelOptions" :key="c.id" :label="c.channelName" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="权重">
          <el-input-number v-model="payBind.weight" :min="1" :max="10000" :step="1" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="binding" :disabled="!payBind.channelIds.length" @click="bindPay">绑定</el-button>
        </el-form-item>
      </el-form>
    </el-dialog>

    <el-dialog v-model="withdrawDialogVisible" :title="`代付通道 — ${currentGroup?.groupName ?? ''}`" width="780px" :close-on-click-modal="false">
      <p class="hint">代付必须按产品绑定。路由优先级：商户产品通道 → 本组通道 → 产品级兜底。</p>
      <el-table v-loading="channelLoading" :data="withdrawBound" size="small" max-height="280" style="width: 100%; margin-bottom: 16px">
        <el-table-column label="产品" prop="productName" min-width="140" show-overflow-tooltip />
        <el-table-column label="通道" prop="channelName" min-width="160" show-overflow-tooltip />
        <el-table-column label="权重" prop="weight" width="80" align="center" />
        <el-table-column v-if="canUpdate" label="操作" width="80" align="center">
          <template #default="{ row }">
            <el-button text type="danger" size="small" :loading="unbindingId === `${row.productId}-${row.channelId}`" @click="unbindWithdraw(row)">解绑</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-form v-if="canUpdate" inline>
        <el-form-item label="产品">
          <el-select v-model="withdrawBind.productId" filterable placeholder="选择代付产品" style="width: 180px">
            <el-option v-for="p in withdrawProductOptions" :key="p.id" :label="p.productName" :value="p.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="通道">
          <el-select v-model="withdrawBind.channelIds" multiple filterable placeholder="选择代付通道" style="width: 240px">
            <el-option v-for="c in withdrawChannelOptions" :key="c.id" :label="c.channelName" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="权重">
          <el-input-number v-model="withdrawBind.weight" :min="1" :max="10000" :step="1" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="binding" :disabled="!withdrawBind.productId || !withdrawBind.channelIds.length" @click="bindWithdraw">绑定</el-button>
        </el-form-item>
      </el-form>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import { merchantGroupApi } from '@/api/system'
import { payChannelApi, withdrawChannelApi } from '@/api/channel'
import { withdrawProductApi } from '@/api/product'
import { useAuthStore } from '@/stores/auth'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import type {
  ChannelOption,
  MerchantGroup,
  MerchantGroupChannel,
  MerchantGroupForm,
  MerchantGroupQuery,
  ProductOption,
} from '@/types'

const authStore = useAuthStore()
const { canWrite } = useTenantBusinessWrite()
const canView = computed(() => authStore.hasPermission('system.merchant_group.view'))
const canCreate = computed(() => canWrite.value && authStore.hasPermission('system.merchant_group.create'))
const canUpdate = computed(() => canWrite.value && authStore.hasPermission('system.merchant_group.update'))
const canDelete = computed(() => canWrite.value && authStore.hasPermission('system.merchant_group.delete'))

const list = ref<MerchantGroup[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive<MerchantGroupQuery>({ pageNumber: 1, pageSize: 20 })

const dialogVisible = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const editId = ref(0)
const formRef = ref<FormInstance>()
const form = reactive<MerchantGroupForm>({ groupName: '', description: '', status: 1 })
const rules: FormRules = {
  groupName: [{ required: true, message: '请输入分组名称' }],
}

const currentGroup = ref<MerchantGroup | null>(null)
const channelLoading = ref(false)
const binding = ref(false)
const unbindingId = ref<string | number | null>(null)

const payDialogVisible = ref(false)
const payBound = ref<MerchantGroupChannel[]>([])
const payChannelOptions = ref<ChannelOption[]>([])
const payBind = reactive({ channelIds: [] as number[], weight: 1 })

const withdrawDialogVisible = ref(false)
const withdrawBound = ref<MerchantGroupChannel[]>([])
const withdrawChannelOptions = ref<ChannelOption[]>([])
const withdrawProductOptions = ref<ProductOption[]>([])
const withdrawBind = reactive({ productId: undefined as number | undefined, channelIds: [] as number[], weight: 1 })

async function loadData() {
  loading.value = true
  try {
    const res = await merchantGroupApi.getList(query)
    list.value = res.records ?? []
    total.value = res.totalRow ?? 0
  } finally {
    loading.value = false
  }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() {
  Object.assign(query, { pageNumber: 1, pageSize: 20, groupName: '', status: undefined })
  loadData()
}
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

function openForm(row: MerchantGroup | null) {
  isEdit.value = !!row
  editId.value = row?.id ?? 0
  Object.assign(form, {
    groupName: row?.groupName ?? '',
    description: row?.description ?? '',
    status: row?.status ?? 1,
  })
  dialogVisible.value = true
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    const payload: MerchantGroupForm = {
      groupName: form.groupName.trim(),
      description: form.description?.trim() || undefined,
      status: form.status,
    }
    if (isEdit.value) await merchantGroupApi.update(editId.value, payload)
    else await merchantGroupApi.create(payload)
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } finally {
    saving.value = false
  }
}

async function handleDelete(row: MerchantGroup) {
  await ElMessageBox.confirm(`确认删除分组「${row.groupName}」？分组下仍有商户时无法删除。`, '删除确认', { type: 'warning' })
  await merchantGroupApi.delete(row.id)
  ElMessage.success('已删除')
  loadData()
}

async function openPayChannels(row: MerchantGroup) {
  currentGroup.value = row
  payBind.channelIds = []
  payBind.weight = 1
  payDialogVisible.value = true
  channelLoading.value = true
  try {
    const [bound, options] = await Promise.all([
      merchantGroupApi.getPayChannels(row.id),
      payChannelApi.getOptions(),
    ])
    payBound.value = bound ?? []
    payChannelOptions.value = options ?? []
  } finally {
    channelLoading.value = false
  }
}

async function bindPay() {
  if (!currentGroup.value) return
  binding.value = true
  try {
    await merchantGroupApi.bindPayChannels(currentGroup.value.id, {
      channelIds: payBind.channelIds,
      weight: payBind.weight,
    })
    ElMessage.success('已绑定')
    payBind.channelIds = []
    payBound.value = await merchantGroupApi.getPayChannels(currentGroup.value.id)
  } finally {
    binding.value = false
  }
}

async function unbindPay(row: MerchantGroupChannel) {
  if (!currentGroup.value) return
  unbindingId.value = row.channelId
  try {
    await merchantGroupApi.unbindPayChannels(currentGroup.value.id, [row.channelId])
    ElMessage.success('已解绑')
    payBound.value = await merchantGroupApi.getPayChannels(currentGroup.value.id)
  } finally {
    unbindingId.value = null
  }
}

async function openWithdrawChannels(row: MerchantGroup) {
  currentGroup.value = row
  withdrawBind.productId = undefined
  withdrawBind.channelIds = []
  withdrawBind.weight = 1
  withdrawDialogVisible.value = true
  channelLoading.value = true
  try {
    const [bound, channels, products] = await Promise.all([
      merchantGroupApi.getWithdrawChannels(row.id),
      withdrawChannelApi.getOptions(),
      withdrawProductApi.getOptions(),
    ])
    withdrawBound.value = bound ?? []
    withdrawChannelOptions.value = channels ?? []
    withdrawProductOptions.value = products ?? []
  } finally {
    channelLoading.value = false
  }
}

async function bindWithdraw() {
  if (!currentGroup.value || !withdrawBind.productId) return
  binding.value = true
  try {
    await merchantGroupApi.bindWithdrawChannels(currentGroup.value.id, {
      productId: withdrawBind.productId,
      channelIds: withdrawBind.channelIds,
      weight: withdrawBind.weight,
    })
    ElMessage.success('已绑定')
    withdrawBind.channelIds = []
    withdrawBound.value = await merchantGroupApi.getWithdrawChannels(currentGroup.value.id)
  } finally {
    binding.value = false
  }
}

async function unbindWithdraw(row: MerchantGroupChannel) {
  if (!currentGroup.value || row.productId == null) return
  unbindingId.value = `${row.productId}-${row.channelId}`
  try {
    await merchantGroupApi.unbindWithdrawChannels(currentGroup.value.id, {
      productId: row.productId,
      channelIds: [row.channelId],
    })
    ElMessage.success('已解绑')
    withdrawBound.value = await merchantGroupApi.getWithdrawChannels(currentGroup.value.id)
  } finally {
    unbindingId.value = null
  }
}

onMounted(loadData)
</script>

<style scoped>
.hint { margin: 0 0 12px; font-size: 13px; color: #64748b; line-height: 1.5; }
.text-muted { color: #94a3b8; font-size: 13px; }
</style>
