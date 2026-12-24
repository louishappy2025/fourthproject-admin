<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>支付通道</h2>
      <div class="page-title-bar-actions">
        <span v-if="canSetAutoCut && autoCutTime" class="auto-cut-hint">每日 {{ autoCutTime }} 日切</span>
        <el-button v-if="canSetAutoCut" @click="openAutoCutDialog">日切设置</el-button>
        <el-button v-if="canReopenRecent" :loading="reopening" @click="handleReopenRecent">打开最近启用</el-button>
        <el-button v-if="canCloseAll" type="danger" plain :loading="closingAll" @click="handleCloseAll">关闭全部</el-button>
        <el-button v-if="canWrite" type="primary" :icon="Plus" @click="openForm(null)">新增通道</el-button>
      </div>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="通道名称">
        <el-input v-model="query.channelName" placeholder="请输入" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="三方产品编号">
        <el-input v-model="query.supplierProductId" placeholder="模糊" clearable style="width: 140px" />
      </el-form-item>
      <el-form-item label="供应商">
        <el-select v-model="query.supplierId" placeholder="全部" clearable filterable style="width: 160px">
          <el-option v-for="s in supplierOptions" :key="s.id" :label="s.supplierName" :value="s.id" />
        </el-select>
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
        <el-table-column label="三方产品编号" min-width="130" show-overflow-tooltip>
          <template #default="{ row }"><span class="mono-text">{{ supplierProductIdOf(row) }}</span></template>
        </el-table-column>
        <el-table-column label="供应商" prop="supplierName" min-width="120" show-overflow-tooltip />
        <el-table-column label="费率" prop="rate" min-width="80" align="right">
          <template #default="{ row }">{{ (row.rate * 100).toFixed(3) }}%</template>
        </el-table-column>
        <el-table-column label="权重" prop="weight" min-width="70" align="center" />
        <el-table-column label="通道类型" min-width="90" align="center">
          <template #default="{ row }">{{ channelTypeLabel(row) }}</template>
        </el-table-column>
        <el-table-column label="单笔费" prop="singleFee" min-width="80" align="right">
          <template #default="{ row }">{{ row.singleFee > 0 ? formatBackendCnyYuan(row.singleFee) : '-' }}</template>
        </el-table-column>
        <el-table-column label="单笔限额" min-width="160" align="right" show-overflow-tooltip>
          <template #default="{ row }">
            <span :class="{ 'text-muted': isOpenAmountLimit(row) }">{{ formatAmountLimit(row) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="优先" min-width="70" align="center">
          <template #default="{ row }">
            <el-switch v-if="canWrite" v-model="row.priorityStatus" :active-value="1" :inactive-value="0" @change="togglePriority(row)" />
            <el-tag v-else :type="row.priorityStatus ? 'success' : 'info'" size="small">{{ row.priorityStatus ? '优先' : '普通' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="70" align="center">
          <template #default="{ row }">
            <el-switch v-if="canWrite" v-model="row.status" :active-value="1" :inactive-value="0" @change="toggleStatus(row)" />
            <el-tag v-else :type="row.status ? 'success' : 'danger'" size="small">{{ row.status ? '启用' : '禁用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="340" fixed="right">
          <template #default="{ row }">
            <el-button text type="primary" size="small" @click="openProducts(row)">关联产品</el-button>
            <el-button v-if="canQueryUpstream(row)" text type="primary" size="small" @click="openUpstreamDialog(row)">上游订单</el-button>
            <el-button v-if="canTest" text type="primary" size="small" @click="openTestDialog(row)">拉单测试</el-button>
            <el-button v-if="canWrite" text type="warning" size="small" @click="openForm(row)">编辑</el-button>
            <el-button v-if="canWrite" text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
            <span v-if="!canWrite && !canTest" class="text-muted">—</span>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑支付通道' : '新增支付通道'" width="560px" :close-on-click-modal="false">
      <el-form ref="formRef" v-loading="formLoading" :model="form" :rules="rules" label-width="110px">
        <el-form-item label="供应商" prop="supplierId">
          <el-select v-model="form.supplierId" filterable placeholder="请选择" style="width: 100%">
            <el-option v-for="s in supplierOptions" :key="s.id" :label="s.supplierName" :value="s.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="通道名称" prop="channelName">
          <el-input v-model="form.channelName" placeholder="请输入" />
        </el-form-item>
        <el-form-item label="三方产品编号" prop="supplierProductId">
          <el-input v-model="form.supplierProductId" placeholder="通道 supplierProductId，如 QUICK_A" />
          <p class="form-hint">皇朝/星河/滴滴填 productId；圣龙/金博填 wayCode（如 901）；PN 填 wayCode（如 ALI_QR / WX_NATIVE）。AIPowerPay 填已报备站点域名，钱包加 |钱包代码，实物加 |PHYSICAL。均以客服或三方后台为准</p>
        </el-form-item>
        <el-form-item label="费率">
          <div class="rate-input">
            <el-input-number
              v-model="channelRatePct"
              :min="0"
              :max="100"
              :step="0.01"
              :precision="2"
              placeholder="如 22.5 表示 22.5%"
              style="width: 100%"
            />
            <span class="rate-suffix">%</span>
          </div>
          <p class="form-hint">按百分比填写，如 22.5 表示 22.5%</p>
        </el-form-item>
        <el-form-item label="权重">
          <el-input-number v-model="form.weight" :min="0" :max="10000" style="width: 100%" />
        </el-form-item>
        <el-form-item label="单笔费">
          <el-input-number v-model="form.singleFee" :min="0" :precision="2" style="width: 100%" />
        </el-form-item>
        <el-form-item label="通道类型">
          <el-select v-model="form.channelType" placeholder="默认三方" style="width: 100%" :clearable="isEdit">
            <el-option label="三方" value="third_party" />
            <el-option label="原生" value="native" />
          </el-select>
          <p class="form-hint">三方：收银台内嵌支付页；原生：展示「立即支付」后跳转。只对之后新发起的收银台订单生效。编辑时不选则保持原值。</p>
        </el-form-item>
        <AmountLimitFields
          v-model:amount-type="form.amountType"
          v-model:min-amount="form.minAmount"
          v-model:max-amount="form.maxAmount"
          v-model:fixed-text="formFixedAmounts"
          kind="channel"
        />
        <el-form-item label="限额规则">
          <el-input v-model="formLimitRules" type="textarea" :rows="2" placeholder="JSON（可选）" />
        </el-form-item>
        <el-form-item label="开放时间">
          <el-input v-model="formOpenTimeRules" type="textarea" :rows="2" placeholder="JSON（可选）" />
        </el-form-item>
        <el-form-item label="测试金额">
          <el-input-number v-model="form.testAmount" :min="0" :precision="2" :controls="false" style="width: 100%" placeholder="留空表示不限制" />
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

    <!-- 关联产品管理弹窗 -->
    <el-dialog v-model="productsDialogVisible" :title="`通道「${currentChannel?.channelName}」关联产品`" width="520px" :close-on-click-modal="false">
      <div class="products-dialog-body">
        <div class="products-list-section">
          <div class="section-title">已关联产品</div>
          <div v-if="channelProducts.length === 0" class="empty-tip">暂无关联产品</div>
          <div v-for="cp in channelProducts" :key="cp.id" class="product-item">
            <span>{{ productNameById(cp.productId) }}</span>
            <el-button v-if="canWrite" text type="danger" size="small" :loading="unlinkingId === cp.id" @click="handleUnlink(cp)">解除</el-button>
          </div>
        </div>
        <el-divider v-if="canWrite" />
        <div v-if="canWrite" class="link-section">
          <div class="section-title">新增关联</div>
          <el-form :inline="true">
            <el-form-item label="选择产品">
              <el-select v-model="linkProductId" filterable placeholder="请选择产品" style="width: 200px" clearable>
                <el-option v-for="p in productOptions" :key="p.id" :label="p.productName" :value="p.id" />
              </el-select>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" size="small" :loading="linking" @click="handleLink">关联</el-button>
            </el-form-item>
          </el-form>
        </div>
      </div>
      <template #footer>
        <el-button @click="productsDialogVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="testDialogVisible"
      :title="`拉单测试 — ${testChannel?.channelName ?? ''}`"
      width="560px"
      :close-on-click-modal="false"
      @closed="resetTestDialog"
    >
      <p class="test-hint">
        向名称为「测试商户」的代收商户发起一笔测试订单（is_test=1，费率/费用全为 0），订单会入库并出现在代收订单列表中，方便观察回调；不修改商户余额、不写账本、不通知商户。
      </p>
      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="前置条件：请先在「代收商户」页面创建名称为「测试商户」、状态正常的商户；系统会自动查找该商户用于拉单。"
        class="test-prereq"
      />
      <el-form label-width="90px">
        <el-form-item label="测试金额">
          <el-input-number v-model="testAmount" :min="0.01" :precision="2" :step="1" style="width: 100%" />
          <p class="form-hint">不传时取通道 testAmount，再不然默认 {{ formatBackendCnyYuan(100) }}</p>
        </el-form-item>
      </el-form>

      <div v-if="testResult" class="test-result" :class="testResult.success ? 'is-success' : 'is-fail'">
        <div class="result-row">
          <span class="result-label">结果</span>
          <el-tag :type="testResult.success ? 'success' : 'danger'" size="small">
            {{ testResult.success ? '成功' : '失败' }}
          </el-tag>
        </div>
        <div v-if="testResult.platformOrderNo" class="result-row">
          <span class="result-label">平台订单号</span>
          <span class="mono-text">{{ testResult.platformOrderNo }}</span>
        </div>
        <div class="result-row">
          <span class="result-label">供应商</span>
          <span>{{ testResult.supplierName }}（{{ testResult.callbackType }}）</span>
        </div>
        <div class="result-row">
          <span class="result-label">说明</span>
          <span>{{ testResult.message }}</span>
        </div>
        <div v-if="testResult.payUrl" class="result-row">
          <span class="result-label">payUrl</span>
          <a v-if="isExternalUrl(testResult.payUrl)" :href="testResult.payUrl" target="_blank" rel="noopener" class="pay-url-link">{{ testResult.payUrl }}</a>
          <span v-else class="mono-text">{{ testResult.payUrl }}</span>
        </div>
        <el-collapse v-if="testResult.rawResponse != null" class="raw-collapse">
          <el-collapse-item title="原始响应 rawResponse" name="raw">
            <pre class="raw-json">{{ formatRawResponse(testResult.rawResponse) }}</pre>
          </el-collapse-item>
        </el-collapse>
      </div>

      <template #footer>
        <el-button @click="testDialogVisible = false">关闭</el-button>
        <el-button type="primary" :loading="testLoading" @click="handleTestOrder">发起测试</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="upstreamDialogVisible"
      :title="upstreamChannel ? `上游订单 · ${upstreamChannel.channelName}` : '上游订单'"
      width="860px"
      :close-on-click-modal="false"
      @closed="resetUpstreamDialog"
    >
      <p class="test-hint">按时间查询该通道在上游的订单，只用于对账，不修改本系统订单。时间跨度不超过 7 天。</p>
      <div class="upstream-query">
        <el-date-picker
          v-model="upstreamRange"
          type="datetimerange"
          range-separator="至"
          start-placeholder="开始"
          end-placeholder="结束"
          value-format="YYYY-MM-DDTHH:mm:ss"
          style="width: 420px"
        />
        <el-button type="primary" :loading="upstreamLoading" @click="searchUpstream">查询</el-button>
      </div>
      <el-table v-loading="upstreamLoading" :data="upstreamRecords" size="small" border empty-text="没有订单">
        <el-table-column
          v-for="col in upstreamColumns"
          :key="col.key"
          :label="col.label"
          :min-width="col.key === 'orderNo' ? 180 : 120"
          show-overflow-tooltip
        >
          <template #default="{ row }">{{ upstreamCell(row[col.key]) }}</template>
        </el-table-column>
      </el-table>
      <div v-if="upstreamTotal > 0" class="upstream-pager">
        <el-pagination
          layout="total, prev, pager, next, sizes"
          :total="upstreamTotal"
          :current-page="upstreamPage"
          :page-size="upstreamSize"
          :page-sizes="[20, 50, 100]"
          @current-change="onUpstreamPage"
          @size-change="onUpstreamSize"
        />
      </div>
    </el-dialog>

    <el-dialog v-model="autoCutDialogVisible" title="通道自动日切" width="420px" :close-on-click-modal="false">
      <p class="test-hint">到达设定时间后，系统会自动关闭全部代收通道。清空时间并保存可取消日切。</p>
      <el-form label-width="90px">
        <el-form-item label="日切时间">
          <el-time-picker
            v-model="autoCutFormTime"
            format="HH:mm"
            value-format="HH:mm"
            placeholder="如 22:00"
            style="width: 100%"
            clearable
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="autoCutDialogVisible = false">取消</el-button>
        <el-button :loading="autoCutSaving" @click="handleClearAutoCut">取消日切</el-button>
        <el-button type="primary" :loading="autoCutSaving" @click="handleSaveAutoCut">保存</el-button>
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
import AmountLimitFields from '@/components/common/AmountLimitFields.vue'
import { payChannelApi } from '@/api/channel'
import { paySupplierApi } from '@/api/supplier'
import { payProductApi } from '@/api/product'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import type { Channel, ChannelForm, ChannelQuery, ChannelProduct, PayChannelType, SupplierOption, ProductOption, ChannelTestOrderResult, UpstreamPayOrderPage } from '@/types'
import { formatBackendCnyYuan } from '@/utils/amountFormat'
import { applyAmountLimit, fixedAmountsToText, formatAmountLimit, isOpenAmountLimit, normalizeAmountType } from '@/utils/amountLimit'
import { pctInputToRate, rateToPctInput } from '@/utils/payMerchantRate'

const { canWrite, hasPermission } = useTenantBusinessWrite()
const canTest = computed(() => canWrite.value && hasPermission('pay.channel.test'))
const canCloseAll = computed(() => canWrite.value && hasPermission('pay.channel.close_all'))
const canReopenRecent = computed(() => canWrite.value && hasPermission('pay.channel.reopen_recent'))
const canSetAutoCut = computed(() => canWrite.value && hasPermission('pay.channel.set_auto_cut'))
const list = ref<Channel[]>([])
const total = ref(0)
const loading = ref(false)
const dialogVisible = ref(false)
const formLoading = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const formRef = ref<FormInstance>()
const query = reactive<ChannelQuery>({ pageNumber: 1, pageSize: 20 })
const supplierOptions = ref<SupplierOption[]>([])
const productOptions = ref<ProductOption[]>([])
const supplierCallbackTypes = ref<Record<number, string>>({})

function productNameById(id: number): string {
  return productOptions.value.find((p) => p.id === id)?.productName ?? `产品 #${id}`
}

function channelTypeLabel(row: Channel) {
  if (row.channelTypeName) return row.channelTypeName
  return row.channelType === 'native' ? '原生' : '三方'
}

function normalizeChannelType(value?: string | null): PayChannelType | undefined {
  if (value === 'native' || value === 'third_party') return value
  return undefined
}

const form = reactive<ChannelForm>({
  supplierId: undefined, channelName: '', supplierProductId: '', rate: 0, weight: 100,
  priorityStatus: 0, singleFee: 0, amountType: 'range', minAmount: null, maxAmount: null, fixedAmounts: null,
  limitRules: null, openTimeRules: null, testAmount: null, channelType: 'third_party', status: 1,
})
const formLimitRules = ref('')
const formOpenTimeRules = ref('')
const formFixedAmounts = ref('')

const channelRatePct = computed({
  get: () => rateToPctInput(form.rate) ?? 0,
  set: (v: number | undefined | null) => {
    form.rate = pctInputToRate(v) ?? 0
  },
})

function jsonToText(val: unknown): string {
  if (val == null || val === '') return ''
  return typeof val === 'string' ? val : JSON.stringify(val, null, 2)
}

function textToJson(val: string): unknown | null {
  const t = val.trim()
  if (!t) return null
  try { return JSON.parse(t) } catch { return t }
}

function assignChannelForm(detail: Channel) {
  Object.assign(form, {
    id: detail.id,
    supplierId: detail.supplierId,
    channelName: detail.channelName,
    supplierProductId: detail.supplierProductId ?? detail.channelCode ?? '',
    rate: detail.rate == null ? 0 : Number(detail.rate),
    weight: detail.weight,
    priorityStatus: detail.priorityStatus,
    singleFee: detail.singleFee,
    amountType: normalizeAmountType(detail.amountType),
    minAmount: detail.minAmount ?? null,
    maxAmount: detail.maxAmount ?? null,
    fixedAmounts: detail.fixedAmounts ?? null,
    limitRules: detail.limitRules ?? null,
    openTimeRules: detail.openTimeRules ?? null,
    testAmount: detail.testAmount ?? null,
    channelType: normalizeChannelType(detail.channelType) ?? 'third_party',
    status: detail.status,
  })
  formLimitRules.value = jsonToText(detail.limitRules)
  formOpenTimeRules.value = jsonToText(detail.openTimeRules)
  formFixedAmounts.value = fixedAmountsToText(detail.fixedAmounts)
}

function resetChannelForm() {
  Object.assign(form, {
    id: null, supplierId: undefined, channelName: '', supplierProductId: '', rate: 0, weight: 100,
    priorityStatus: 0, singleFee: 0, amountType: 'range', minAmount: null, maxAmount: null, fixedAmounts: null,
    limitRules: null, openTimeRules: null, testAmount: null, channelType: 'third_party', status: 1,
  })
  formLimitRules.value = ''
  formOpenTimeRules.value = ''
  formFixedAmounts.value = ''
}

const rules: FormRules = {
  supplierId: [{ required: true, type: 'number', min: 1, message: '请输入供应商ID' }],
  channelName: [{ required: true, message: '请输入通道名称' }],
  supplierProductId: [{ required: true, message: '请输入三方产品编号' }],
}

function supplierProductIdOf(row: Channel) {
  return row.supplierProductId ?? row.channelCode ?? '—'
}

function canQueryUpstream(row: Channel) {
  return supplierCallbackTypes.value[row.supplierId] === 'aipowerpay'
}

const productsDialogVisible = ref(false)
const currentChannel = ref<Channel | null>(null)
const channelProducts = ref<ChannelProduct[]>([])
const linkProductId = ref<number | undefined>(undefined)
const linking = ref(false)
const unlinkingId = ref<number | null>(null)

const testDialogVisible = ref(false)
const testChannel = ref<Channel | null>(null)
const testAmount = ref(100)
const testLoading = ref(false)
const testResult = ref<ChannelTestOrderResult | null>(null)

function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url)
}

function formatRawResponse(raw: unknown): string {
  if (raw == null) return ''
  if (typeof raw === 'string') return raw
  try {
    return JSON.stringify(raw, null, 2)
  } catch {
    return String(raw)
  }
}

function openTestDialog(row: Channel) {
  testChannel.value = row
  testAmount.value = row.testAmount != null && row.testAmount > 0 ? row.testAmount : 100
  testResult.value = null
  testDialogVisible.value = true
}

function resetTestDialog() {
  testChannel.value = null
  testResult.value = null
  testAmount.value = 100
}

async function handleTestOrder() {
  if (!testChannel.value) return
  testLoading.value = true
  try {
    testResult.value = await payChannelApi.testOrder(testChannel.value.id, {
      amount: testAmount.value,
    })
    if (testResult.value.success) {
      ElMessage.success('拉单测试成功')
    } else {
      ElMessage.warning(testResult.value.message || '拉单测试失败')
    }
  } finally {
    testLoading.value = false
  }
}

async function loadData() {
  loading.value = true
  try {
    const res = await payChannelApi.getList(query)
    list.value = res.records
    total.value = res.totalRow
  } finally { loading.value = false }
}

async function loadOptions() {
  const [s, p, all] = await Promise.allSettled([
    paySupplierApi.getOptions(),
    payProductApi.getOptions(),
    paySupplierApi.getOptions({ includeDisabled: true }),
  ])
  if (s.status === 'fulfilled') supplierOptions.value = s.value || []
  if (p.status === 'fulfilled') productOptions.value = p.value || []
  if (all.status === 'fulfilled') {
    const map: Record<number, string> = {}
    for (const item of all.value || []) {
      if (item.callbackType) map[item.id] = item.callbackType
    }
    supplierCallbackTypes.value = map
  }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() { Object.assign(query, { pageNumber: 1, pageSize: 20, channelName: '', supplierProductId: '', supplierId: undefined, status: undefined, priorityStatus: undefined }); loadData() }
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

async function openForm(row: Channel | null) {
  isEdit.value = !!row
  dialogVisible.value = true
  if (row) {
    formLoading.value = true
    try {
      const detail = await payChannelApi.getDetail(row.id)
      assignChannelForm(detail)
    } finally { formLoading.value = false }
  } else {
    resetChannelForm()
  }
}

async function openProducts(row: Channel) {
  currentChannel.value = row
  channelProducts.value = []
  productsDialogVisible.value = true
  try {
    channelProducts.value = await payChannelApi.getProducts(row.id)
  } catch {
    channelProducts.value = []
  }
}

async function handleLink() {
  if (!currentChannel.value || !linkProductId.value) return
  linking.value = true
  try {
    const cp = await payChannelApi.linkProduct(currentChannel.value.id, { productId: linkProductId.value })
    channelProducts.value.push(cp)
    ElMessage.success('关联成功')
    linkProductId.value = undefined
  } finally { linking.value = false }
}

async function handleUnlink(cp: ChannelProduct) {
  if (!currentChannel.value) return
  unlinkingId.value = cp.id
  try {
    await payChannelApi.unlinkProduct(currentChannel.value.id, cp.productId)
    channelProducts.value = channelProducts.value.filter(p => p.id !== cp.id)
    ElMessage.success('已解除关联')
  } finally { unlinkingId.value = null }
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  try {
    applyAmountLimit(form, formFixedAmounts.value)
  } catch (error) {
    ElMessage.warning(error instanceof Error ? error.message : '固定额度格式不正确')
    return
  }
  form.limitRules = textToJson(formLimitRules.value)
  form.openTimeRules = textToJson(formOpenTimeRules.value)
  const channelType = normalizeChannelType(form.channelType)
  saving.value = true
  try {
    if (isEdit.value && form.id) {
      const payload: ChannelForm = { ...form }
      if (channelType) payload.channelType = channelType
      else delete payload.channelType
      await payChannelApi.update(form.id, payload)
    } else {
      await payChannelApi.create({ ...form, channelType: channelType ?? 'third_party' })
    }
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } finally { saving.value = false }
}

async function toggleStatus(row: Channel) {
  await payChannelApi.updateStatus(row.id, { status: row.status })
  ElMessage.success('状态已更新')
}

async function togglePriority(row: Channel) {
  await payChannelApi.updatePriority(row.id, { priorityStatus: row.priorityStatus })
  ElMessage.success('优先级已更新')
}

async function handleDelete(row: Channel) {
  await ElMessageBox.confirm(`确认删除通道「${row.channelName}」？`, '删除确认', { type: 'warning' })
  await payChannelApi.delete(row.id)
  ElMessage.success('删除成功')
  loadData()
}

const closingAll = ref(false)
const reopening = ref(false)
const autoCutTime = ref('')
const autoCutDialogVisible = ref(false)
const autoCutSaving = ref(false)
const autoCutFormTime = ref<string | null>(null)

async function loadAutoCutConfig() {
  if (!canSetAutoCut.value) return
  try {
    const res = await payChannelApi.getAutoCutConfig()
    autoCutTime.value = res.time || ''
  } catch {
    /* 无权限或加载失败不影响列表 */
  }
}

async function handleCloseAll() {
  try {
    await ElMessageBox.confirm(
      '确定关闭全部代收通道？已启用的通道将全部停用。关闭后 2 小时内可通过「打开最近启用」恢复关闭前处于启用状态的通道。',
      '关闭全部通道',
      { type: 'warning', confirmButtonText: '确认关闭' },
    )
  } catch {
    return
  }
  closingAll.value = true
  try {
    const res = await payChannelApi.closeAll()
    ElMessage.success(res.affected > 0 ? `已关闭 ${res.affected} 个通道` : '当前没有启用中的通道')
    loadData()
  } finally {
    closingAll.value = false
  }
}

async function handleReopenRecent() {
  try {
    await ElMessageBox.confirm(
      '确定恢复关闭前处于启用状态的代收通道？关闭全部后 2 小时内可恢复（含长期连续启用的通道）；关闭前已单独停用且近 2 小时未启用过的通道不会被恢复。',
      '打开最近启用',
      { type: 'warning', confirmButtonText: '确认恢复' },
    )
  } catch {
    return
  }
  reopening.value = true
  try {
    const res = await payChannelApi.reopenRecent()
    ElMessage.success(res.affected > 0 ? `已恢复 ${res.affected} 个通道` : '没有可恢复的通道')
    loadData()
  } finally {
    reopening.value = false
  }
}

function openAutoCutDialog() {
  autoCutFormTime.value = autoCutTime.value || null
  autoCutDialogVisible.value = true
}

async function saveAutoCut(time: string) {
  autoCutSaving.value = true
  try {
    const res = await payChannelApi.setAutoCutConfig({ time })
    autoCutTime.value = res.time || ''
    autoCutDialogVisible.value = false
    ElMessage.success(autoCutTime.value ? `已设置每日 ${autoCutTime.value} 自动日切` : '已取消自动日切')
  } finally {
    autoCutSaving.value = false
  }
}

async function handleSaveAutoCut() {
  await saveAutoCut(autoCutFormTime.value || '')
}

async function handleClearAutoCut() {
  await saveAutoCut('')
}

const UPSTREAM_LABELS: Record<string, string> = {
  orderNo: '订单号',
  amount: '金额',
  currency: '币种',
  status: '状态',
}
const UPSTREAM_PREFERRED = ['orderNo', 'amount', 'currency', 'status']
const UPSTREAM_MAX_RANGE_MS = 7 * 24 * 60 * 60 * 1000

const upstreamDialogVisible = ref(false)
const upstreamChannel = ref<Channel | null>(null)
const upstreamRange = ref<[string, string] | null>(null)
const upstreamLoading = ref(false)
const upstreamRecords = ref<Record<string, unknown>[]>([])
const upstreamTotal = ref(0)
const upstreamPage = ref(1)
const upstreamSize = ref(20)

const upstreamColumns = computed(() => {
  const keys = new Set<string>(UPSTREAM_PREFERRED)
  for (const row of upstreamRecords.value) {
    if (row && typeof row === 'object') {
      for (const key of Object.keys(row)) keys.add(key)
    }
  }
  const ordered = [
    ...UPSTREAM_PREFERRED,
    ...[...keys].filter((key) => !UPSTREAM_PREFERRED.includes(key)).sort(),
  ]
  return ordered.map((key) => ({ key, label: UPSTREAM_LABELS[key] || key }))
})

function padTime(value: number) {
  return String(value).padStart(2, '0')
}

function formatLocalDateTime(date: Date) {
  return `${date.getFullYear()}-${padTime(date.getMonth() + 1)}-${padTime(date.getDate())}T${padTime(date.getHours())}:${padTime(date.getMinutes())}:${padTime(date.getSeconds())}`
}

function defaultUpstreamRange(): [string, string] {
  const end = new Date()
  const start = new Date(end.getTime() - 24 * 60 * 60 * 1000)
  return [formatLocalDateTime(start), formatLocalDateTime(end)]
}

function upstreamCell(value: unknown) {
  if (value == null || value === '') return '-'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function resetUpstreamDialog() {
  upstreamChannel.value = null
  upstreamRange.value = null
  upstreamRecords.value = []
  upstreamTotal.value = 0
  upstreamPage.value = 1
  upstreamSize.value = 20
}

function openUpstreamDialog(row: Channel) {
  upstreamChannel.value = row
  upstreamRange.value = defaultUpstreamRange()
  upstreamRecords.value = []
  upstreamTotal.value = 0
  upstreamPage.value = 1
  upstreamSize.value = 20
  upstreamDialogVisible.value = true
  loadUpstreamOrders()
}

function searchUpstream() {
  upstreamPage.value = 1
  loadUpstreamOrders()
}

function onUpstreamPage(page: number) {
  upstreamPage.value = page
  loadUpstreamOrders()
}

function onUpstreamSize(size: number) {
  upstreamSize.value = size
  upstreamPage.value = 1
  loadUpstreamOrders()
}

async function loadUpstreamOrders() {
  const channel = upstreamChannel.value
  const range = upstreamRange.value
  if (!channel || !range?.[0] || !range?.[1]) {
    ElMessage.warning('请选择开始和结束时间')
    return
  }
  const start = new Date(range[0]).getTime()
  const end = new Date(range[1]).getTime()
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end) {
    ElMessage.warning('开始时间必须早于结束时间')
    return
  }
  if (end - start > UPSTREAM_MAX_RANGE_MS) {
    ElMessage.warning('查询时间跨度不能超过 7 天')
    return
  }
  upstreamLoading.value = true
  try {
    const res: UpstreamPayOrderPage = await payChannelApi.listUpstreamOrders(channel.id, {
      startAt: range[0],
      endAt: range[1],
      current: upstreamPage.value,
      size: upstreamSize.value,
    })
    upstreamRecords.value = Array.isArray(res?.records) ? res.records : []
    upstreamTotal.value = Number(res?.total) || 0
    if (res?.current) upstreamPage.value = Number(res.current) || upstreamPage.value
  } catch {
    upstreamRecords.value = []
    upstreamTotal.value = 0
  } finally {
    upstreamLoading.value = false
  }
}

onMounted(() => { loadData(); loadOptions(); loadAutoCutConfig() })
</script>

<style scoped>
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }
.text-muted { color: #334155; font-size: 13px; }
.products-dialog-body { padding: 4px 0; }
.section-title { font-size: 13px; font-weight: 600; color: #334155; margin-bottom: 10px; }
.empty-tip { font-size: 13px; color: #334155; padding: 8px 0; }
.product-item { display: flex; align-items: center; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid rgba(255,255,255,0.04); font-size: 13px; color: #e2e8f0; }
.link-section { padding-top: 4px; }
.test-hint { margin: 0 0 12px; font-size: 13px; color: #334155; line-height: 1.5; }
.test-prereq { margin-bottom: 16px; }
.upstream-query { display: flex; gap: 12px; align-items: center; margin-bottom: 12px; }
.upstream-pager { display: flex; justify-content: flex-end; margin-top: 12px; }
.form-hint { margin: 4px 0 0; font-size: 12px; color: #334155; line-height: 1.4; }
.rate-input { display: flex; align-items: center; gap: 8px; width: 100%; }
.rate-suffix { color: #334155; font-size: 13px; flex-shrink: 0; }
.test-result { margin-top: 8px; padding: 12px; border-radius: 8px; font-size: 13px; }
.test-result.is-success { background: #f0fdf4; border: 1px solid #bbf7d0; }
.test-result.is-fail { background: #fef2f2; border: 1px solid #fecaca; }
.result-row { display: flex; gap: 12px; margin-bottom: 8px; line-height: 1.5; }
.result-row:last-child { margin-bottom: 0; }
.result-label { flex-shrink: 0; width: 72px; color: #334155; }
.pay-url-link { color: #2563eb; word-break: break-all; }
.raw-collapse { margin-top: 10px; border: none; }
.raw-json { margin: 0; font-size: 12px; line-height: 1.5; white-space: pre-wrap; word-break: break-all; max-height: 240px; overflow: auto; }
.auto-cut-hint { font-size: 13px; color: #334155; }
</style>
