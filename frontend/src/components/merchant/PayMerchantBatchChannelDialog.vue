<template>
  <el-dialog
    :model-value="modelValue"
    :title="`通道绑定${merchantName ? ` — ${merchantName}` : ''}`"
    width="820px"
    append-to-body
    :close-on-click-modal="false"
    @update:model-value="$emit('update:modelValue', $event)"
    @open="onOpen"
  >
    <p class="hint">
      <template v-if="canEdit">
        通道费率在「支付通道」页面统一维护，绑定时仅配置选路权重。若商户存在启用的通道绑定，选路仅在这些通道中按权重加权随机。
      </template>
      <template v-else>
        当前为只读查看。通道费率请在「支付通道」页面维护；商户产品费率请查看商户详情「产品费率」。
      </template>
    </p>
    <div v-if="canEdit" class="import-row">
      <el-select v-model="importGroupIds" multiple filterable clearable collapse-tags collapse-tags-tooltip placeholder="从商户分组导入（可多选）" style="flex: 1">
        <el-option v-for="g in groupOptions" :key="g.id" :label="g.groupName" :value="g.id" />
      </el-select>
      <el-button :loading="importing" :disabled="!importGroupIds.length" @click="importFromGroup">导入</el-button>
    </div>
    <p v-if="canEdit" class="tab-hint">可一次选多个分组，通道取并集；相同通道只导入一次，已绑定的会跳过。</p>

    <template v-if="canEdit">
      <el-tabs v-model="activeTab">
        <el-tab-pane label="批量绑定" name="bind">
          <el-table
            ref="bindTableRef"
            v-loading="loading"
            :data="bindRows"
            size="small"
            style="width: 100%"
            max-height="420"
            row-key="channelId"
            @selection-change="onBindSelectionChange"
          >
            <el-table-column type="selection" width="42" :selectable="isBindRowSelectable" reserve-selection />
            <el-table-column label="通道" prop="channelName" min-width="130" show-overflow-tooltip />
            <el-table-column label="通道状态" width="88" align="center">
              <template #default="{ row }">
                <el-tag :type="row.channelStatus ? 'success' : 'info'" size="small">{{ row.channelStatus ? '启用' : '禁用' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="通道费率" width="96" align="right">
              <template #default="{ row }">{{ formatChannelRate(row.channelRate) }}</template>
            </el-table-column>
            <el-table-column label="通道单笔费" width="96" align="right">
              <template #default="{ row }">{{ formatChannelSingleFee(row.channelSingleFee) }}</template>
            </el-table-column>
            <el-table-column label="权重" width="110" align="center">
              <template #default="{ row }">
                <el-input-number
                  v-model="row.weight"
                  :min="1"
                  :max="10000"
                  :step="1"
                  size="small"
                  style="width: 100%"
                />
              </template>
            </el-table-column>
            <el-table-column label="已绑定" width="72" align="center">
              <template #default="{ row }">
                <el-tag v-if="row.bound" type="warning" size="small">是</el-tag>
                <span v-else class="text-muted">否</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="88" fixed="right" align="center">
              <template #default="{ row }">
                <el-button
                  v-if="!row.bound"
                  text
                  type="primary"
                  size="small"
                  :loading="rowActionId === row.channelId"
                  @click="handleRowBind(row)"
                >
                  绑定
                </el-button>
                <el-button
                  v-else
                  text
                  type="danger"
                  size="small"
                  :loading="rowActionId === row.channelId"
                  @click="handleRowUnbind(row)"
                >
                  解绑
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="批量解绑" name="unbind">
          <p class="tab-hint">勾选要解绑的通道；未绑定的通道会被静默跳过。</p>
          <el-table
            ref="unbindTableRef"
            v-loading="loading"
            :data="unbindRows"
            size="small"
            style="width: 100%"
            max-height="420"
            row-key="channelId"
            @selection-change="onUnbindSelectionChange"
          >
            <el-table-column type="selection" width="42" />
            <el-table-column label="通道" prop="channelName" min-width="130" show-overflow-tooltip />
            <el-table-column label="权重" width="72" align="center" prop="weight" />
            <el-table-column label="绑定状态" width="88" align="center">
              <template #default="{ row }">
                <el-tag :type="row.bindingStatus ? 'success' : 'info'" size="small">{{ row.bindingStatus ? '启用' : '禁用' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="通道费率" width="96" align="right">
              <template #default="{ row }">{{ formatChannelRate(row.channelRate) }}</template>
            </el-table-column>
          </el-table>
          <p v-if="!loading && unbindRows.length === 0" class="empty-tip">暂无已绑定通道</p>
        </el-tab-pane>
      </el-tabs>
    </template>

    <el-table
      v-else
      v-loading="loading"
      :data="viewRows"
      size="small"
      style="width: 100%"
      max-height="420"
    >
      <el-table-column label="通道" prop="channelName" min-width="130" show-overflow-tooltip />
      <el-table-column label="权重" width="72" align="center" prop="weight" />
      <el-table-column label="绑定状态" width="88" align="center">
        <template #default="{ row }">
          <el-tag :type="row.bindingStatus ? 'success' : 'info'" size="small">{{ row.bindingStatus ? '启用' : '禁用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="通道状态" width="88" align="center">
        <template #default="{ row }">
          <el-tag :type="row.channelStatus ? 'success' : 'info'" size="small">{{ row.channelStatus ? '启用' : '禁用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="通道费率" width="96" align="right">
        <template #default="{ row }">{{ formatChannelRate(row.channelRate) }}</template>
      </el-table-column>
      <el-table-column label="通道单笔费" width="96" align="right">
        <template #default="{ row }">{{ formatChannelSingleFee(row.channelSingleFee) }}</template>
      </el-table-column>
    </el-table>
    <p v-if="!loading && !canEdit && viewRows.length === 0" class="empty-tip">暂无通道绑定</p>

    <template #footer>
      <el-button @click="$emit('update:modelValue', false)">{{ canEdit ? '取消' : '关闭' }}</el-button>
      <el-button
        v-if="canEdit && activeTab === 'bind'"
        type="primary"
        :loading="saving"
        :disabled="bindSelected.length === 0"
        @click="handleBind"
      >
        确认绑定（{{ bindSelected.length }}）
      </el-button>
      <el-button
        v-else-if="canEdit"
        type="danger"
        :loading="saving"
        :disabled="unbindSelected.length === 0"
        @click="handleUnbind"
      >
        确认解绑（{{ unbindSelected.length }}）
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { TableInstance } from 'element-plus'
import { payMerchantApi } from '@/api/merchant'
import { merchantGroupApi } from '@/api/system'
import { payChannelApi } from '@/api/channel'
import { formatCnyYuan } from '@/utils/amountFormat'
import type { MerchantChannel, MerchantGroup } from '@/types'

interface BindRow {
  channelId: number
  channelName: string
  channelStatus: number
  channelRate: number
  channelSingleFee: number
  weight: number
  bound: boolean
}

interface UnbindRow {
  channelId: number
  channelName: string
  weight: number
  bindingStatus: number
  channelRate: number
  channelSingleFee: number
  channelStatus: number
}

const props = withDefaults(defineProps<{
  modelValue: boolean
  merchantId: number
  merchantName?: string
  merchantGroupId?: number | null
  /** 需 pay.merchant.set_channel；否则只读展示已绑定通道（pay.merchant.view） */
  canEdit?: boolean
}>(), {
  merchantGroupId: null,
  canEdit: true,
})

const emit = defineEmits<{
  (e: 'update:modelValue', v: boolean): void
  (e: 'success'): void
}>()

const loading = ref(false)
const saving = ref(false)
const rowActionId = ref<number | null>(null)
const activeTab = ref<'bind' | 'unbind'>('bind')
const bindRows = ref<BindRow[]>([])
const unbindRows = ref<UnbindRow[]>([])
const viewRows = ref<UnbindRow[]>([])
const bindSelected = ref<BindRow[]>([])
const unbindSelected = ref<UnbindRow[]>([])
const bindTableRef = ref<TableInstance>()
const unbindTableRef = ref<TableInstance>()
const groupOptions = ref<MerchantGroup[]>([])
const importGroupIds = ref<number[]>([])
const importing = ref(false)

function formatChannelRate(rate: number | null | undefined): string {
  return rate != null ? `${(rate * 100).toFixed(2)}%` : '—'
}

function formatChannelSingleFee(fee: number | null | undefined): string {
  return fee != null && fee > 0 ? formatCnyYuan(fee) : '—'
}

function mapBinding(item: MerchantChannel): UnbindRow {
  return {
    channelId: item.channelId,
    channelName: item.channelName,
    weight: item.weight,
    bindingStatus: item.status,
    channelRate: item.channelRate,
    channelSingleFee: item.channelSingleFee,
    channelStatus: item.channelStatus,
  }
}

function isBindRowSelectable(row: BindRow): boolean {
  return !row.bound
}

function onBindSelectionChange(selection: BindRow[]) {
  bindSelected.value = selection
}

function onUnbindSelectionChange(selection: UnbindRow[]) {
  unbindSelected.value = selection
}

async function onOpen() {
  importGroupIds.value = props.merchantGroupId ? [props.merchantGroupId] : []
  await Promise.all([loadRows(), loadGroupOptions()])
}

async function loadGroupOptions() {
  if (!props.canEdit) return
  try {
    groupOptions.value = await merchantGroupApi.getOptions() || []
  } catch { /* 下拉失败不影响主流程 */ }
}

async function importFromGroup() {
  if (!importGroupIds.value.length) {
    ElMessage.warning('请至少选择一个商户分组')
    return
  }
  const names = groupOptions.value
    .filter(g => importGroupIds.value.includes(g.id))
    .map(g => g.groupName)
  const label = names.length ? names.join('、') : '所选分组'
  try {
    await ElMessageBox.confirm(
      `将「${label}」中的代收通道导入到本商户。多个分组取并集，相同通道只导入一次；已绑定的会跳过。`,
      '从分组导入',
      { type: 'info' },
    )
  } catch {
    return
  }
  importing.value = true
  try {
    const res = await payMerchantApi.importChannelsFromGroup(props.merchantId, {
      groupIds: importGroupIds.value,
    })
    const added = res?.added ?? 0
    ElMessage.success(added > 0 ? `已导入 ${added} 条通道` : '没有可导入的新通道')
    emit('success')
    await loadRows()
  } finally {
    importing.value = false
  }
}

async function loadRows() {
  loading.value = true
  bindSelected.value = []
  unbindSelected.value = []
  activeTab.value = 'bind'
  try {
    const bindings = await payMerchantApi.getChannels(props.merchantId)
    const bindingMap = new Map<number, MerchantChannel>()
    for (const item of bindings) bindingMap.set(item.channelId, item)

    if (!props.canEdit) {
      viewRows.value = (bindings || []).map(mapBinding)
      return
    }

    const channels = await payChannelApi.getOptions()
    bindRows.value = (channels || []).map(c => {
      const existing = bindingMap.get(c.id)
      return {
        channelId: c.id,
        channelName: c.channelName,
        channelStatus: existing?.channelStatus ?? c.status,
        channelRate: existing?.channelRate ?? c.rate ?? 0,
        channelSingleFee: existing?.channelSingleFee ?? 0,
        weight: existing?.weight ?? 100,
        bound: !!existing,
      }
    })
    unbindRows.value = (bindings || []).map(mapBinding)

    await nextTick()
    bindTableRef.value?.clearSelection()
    for (const row of bindRows.value) {
      if (!row.bound) bindTableRef.value?.toggleRowSelection(row, true)
    }
    unbindTableRef.value?.clearSelection()
  } finally {
    loading.value = false
  }
}

async function handleBind() {
  if (bindSelected.value.length === 0) {
    ElMessage.warning('请至少勾选一个未绑定的通道')
    return
  }
  saving.value = true
  try {
    await payMerchantApi.batchChannels(props.merchantId, {
      items: bindSelected.value.map(row => ({
        channelId: row.channelId,
        weight: row.weight,
      })),
    })
    ElMessage.success('批量绑定成功')
    emit('success')
    await loadRows()
  } finally {
    saving.value = false
  }
}

async function handleRowBind(row: BindRow) {
  rowActionId.value = row.channelId
  try {
    await payMerchantApi.batchChannels(props.merchantId, {
      items: [{ channelId: row.channelId, weight: row.weight }],
    })
    ElMessage.success(`「${row.channelName}」绑定成功`)
    emit('success')
    await loadRows()
  } finally {
    rowActionId.value = null
  }
}

async function handleRowUnbind(row: BindRow) {
  try {
    await ElMessageBox.confirm(
      `确定解绑通道「${row.channelName}」？解绑后该商户将不再从此通道选路。`,
      '解绑确认',
      { type: 'warning' },
    )
  } catch {
    return
  }
  rowActionId.value = row.channelId
  try {
    await payMerchantApi.deleteChannel(props.merchantId, row.channelId)
    ElMessage.success(`「${row.channelName}」已解绑`)
    emit('success')
    await loadRows()
  } finally {
    rowActionId.value = null
  }
}

async function handleUnbind() {
  if (unbindSelected.value.length === 0) {
    ElMessage.warning('请至少勾选一个已绑定的通道')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确定解绑选中的 ${unbindSelected.value.length} 个通道？解绑后该商户将不再从这些通道选路。`,
      '批量解绑确认',
      { type: 'warning' },
    )
  } catch {
    return
  }
  saving.value = true
  try {
    await payMerchantApi.unbindChannels(props.merchantId, {
      channelIds: unbindSelected.value.map(row => row.channelId),
    })
    ElMessage.success('批量解绑成功')
    emit('success')
    await loadRows()
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.hint { margin: 0 0 12px; font-size: 13px; color: #64748b; line-height: 1.5; }
.import-row { display: flex; gap: 8px; align-items: center; margin-bottom: 8px; }
.tab-hint { margin: 0 0 12px; font-size: 13px; color: #64748b; }
.text-muted { color: #94a3b8; font-size: 12px; }
.empty-tip { margin: 12px 0 0; font-size: 13px; color: #94a3b8; text-align: center; }
</style>
