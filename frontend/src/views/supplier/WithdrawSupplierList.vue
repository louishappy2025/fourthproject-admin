<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>代付供应商</h2>
      <el-button v-if="canWrite" type="primary" :icon="Plus" @click="openForm(null)">新增供应商</el-button>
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
        <el-table-column label="服务名称" prop="serviceName" min-width="100" show-overflow-tooltip />
        <el-table-column label="商户标识" prop="merchantIdentifier" min-width="130" show-overflow-tooltip>
          <template #default="{ row }"><span class="mono-text">{{ row.merchantIdentifier }}</span></template>
        </el-table-column>
        <el-table-column label="余额" prop="balance" min-width="100" align="right">
          <template #default="{ row }">
            <span v-if="row.balance != null" class="amount-green">{{ formatCnyYuan(row.balance) }}</span>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="回调类型" prop="callbackType" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">
            {{ row.callbackTypeName || callbackTypeLabel(row.callbackType) }}
            <el-tooltip v-if="missingUnsignedWhitelist(row)" content="回调不带签名，未填白名单时一律拒绝，订单停在等待回调" placement="top">
              <el-tag type="warning" size="small" style="margin-left: 4px">未填白名单</el-tag>
            </el-tooltip>
          </template>
        </el-table-column>
        <el-table-column label="回调超时(分)" prop="callbackTimeoutMinutes" min-width="110" align="center" />
        <el-table-column label="状态" min-width="80" align="center">
          <template #default="{ row }">
            <el-switch v-if="canWrite" v-model="row.status" :active-value="1" :inactive-value="0" @change="toggleStatus(row)" />
            <el-tag v-else :type="row.status ? 'success' : 'danger'" size="small">{{ row.status ? '启用' : '禁用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="230" fixed="right">
          <template #default="{ row }">
            <el-button v-if="canWrite" text type="primary" size="small" :loading="row._syncing" @click="handleSyncBalance(row)">同步余额</el-button>
            <el-button v-if="canWrite" text type="warning" size="small" @click="openForm(row)">编辑</el-button>
            <el-button v-if="canWrite" text type="info" size="small" @click="openSecretKeyDialog(row)">改密钥</el-button>
            <el-button v-if="canWrite" text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
            <span v-if="!canWrite" class="text-muted">—</span>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑代付供应商' : '新增代付供应商'" width="600px" :close-on-click-modal="false">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="120px">
        <el-form-item label="供应商名称" prop="supplierName">
          <el-input v-model="form.supplierName" placeholder="请输入" />
        </el-form-item>
        <el-form-item label="服务名称">
          <el-input v-model="form.serviceName" placeholder="请输入" />
        </el-form-item>
        <el-form-item label="商户标识">
          <el-input v-model="form.merchantIdentifier" placeholder="请输入" />
        </el-form-item>
        <el-form-item v-if="!isEdit" label="密钥" prop="secretKey">
          <el-input v-model="form.secretKey" placeholder="请输入" show-password />
        </el-form-item>
        <el-form-item v-else label="密钥">
          <span class="text-muted" style="font-size:12px">密钥保存后不再显示。如需更换，请使用「改密钥」。</span>
        </el-form-item>
        <el-form-item label="提单地址">
          <el-input v-model="form.orderSubmitUrl" placeholder="请输入" autocomplete="off" />
        </el-form-item>
        <el-form-item label="查询地址">
          <el-input v-model="form.queryStatusUrl" placeholder="请输入" autocomplete="off" />
        </el-form-item>
        <el-form-item label="余额查询地址">
          <el-input v-model="form.balanceQueryUrl" placeholder="请输入，可选" autocomplete="off" />
        </el-form-item>
        <el-form-item label="回调地址">
          <el-input v-model="form.callbackUrl" placeholder="请输入" autocomplete="off" />
        </el-form-item>
        <el-form-item label="回调类型">
          <el-select v-model="form.callbackType" style="width: 100%" :loading="loadingCallbackTypes" placeholder="请选择">
            <el-option v-for="t in formCallbackTypes" :key="t.code" :label="t.label" :value="t.code" />
          </el-select>
          <p v-if="!loadingCallbackTypes && callbackTypes.length === 0" class="form-hint">当前系统币种没有可用的回调类型。</p>
          <p v-else-if="callbackTypeOutsideCurrency" class="form-hint">该回调类型与当前系统币种不一致。不修改回调类型仍可保存；改成其他类型时须与系统币种一致。</p>
        </el-form-item>
        <el-alert
          v-if="isZhongyingDf"
          type="info"
          :closable="false"
          show-icon
          class="adapter-alert"
          title="众赢代付（zhongying_df）配置"
        >
          <ul class="adapter-hints">
            <li><strong>商户标识</strong>填商户号 mchid，<strong>密钥</strong>填 MD5 密钥</li>
            <li>下单/查单/余额地址由运营填写（文档路径 <code>/v1/dfapi/add</code>、<code>/v1/dfapi/query_order</code>、<code>/v1/dfapi/query_balance</code>）</li>
            <li>金额单位为元，保留 2 位小数。回调地址留空时自动补全为 <code>/api/thirdparty/withdraw/zhongying_df/callback</code></li>
            <li>通道三方产品编号有值时作为 cardtype，默认 0（人民币银行卡）</li>
          </ul>
        </el-alert>
        <el-alert
          v-if="isDfapiDf"
          type="info"
          :closable="false"
          show-icon
          class="adapter-alert"
          title="新支付宝代付（dfapi_df）配置"
        >
          <ul class="adapter-hints">
            <li>与众赢同为通用 DfApi 协议：POST form，MD5 大写，金额单位元，<code>cardtype</code>/<code>success_time</code> 不参与签名</li>
            <li><strong>商户标识</strong>填 mchid，<strong>密钥</strong>填 apikey</li>
            <li>下单/查单/余额地址分别为 <code>/v1/dfapi/add</code>、<code>/v1/dfapi/query_order</code>、<code>/v1/dfapi/query_balance</code>（余额单位：元）</li>
            <li>通道三方产品编号优先作为 cardtype，其次用代付订单卡类型，<strong>默认 6（RMB 支付宝）</strong>；支付宝付款码为 12。bankname/subbranch 缺省按卡类型推断</li>
            <li>回调地址留空时自动补全为 <code>/api/thirdparty/withdraw/dfapi_df/callback</code>，成功应答小写 <code>success</code></li>
          </ul>
        </el-alert>
        <el-alert
          v-if="isJingyingDf"
          type="info"
          :closable="false"
          show-icon
          class="adapter-alert"
          title="精英代付（jingying_df）配置"
        >
          <ul class="adapter-hints">
            <li>与众赢、新支付宝代付同为通用 DfApi 协议：POST form，MD5 大写，金额单位元，<code>cardtype</code>/<code>success_time</code> 不参与签名</li>
            <li><strong>商户标识</strong>填 mchid，<strong>密钥</strong>填 apikey</li>
            <li>下单/查单/余额地址分别为 <code>https://shapi.jingying6688.top/v1/dfapi/add</code>、<code>/v1/dfapi/query_order</code>、<code>/v1/dfapi/query_balance</code>（余额单位：元）</li>
            <li>通道三方产品编号优先作为 cardtype，留空时<strong>默认 0（人民币银行卡）</strong>。bankname/subbranch 缺省按卡类型推断，银行卡类型填「银行」</li>
            <li>回调地址填 <code>/api/thirdparty/withdraw/jingying_df/callback</code>，成功应答小写 <code>success</code></li>
          </ul>
        </el-alert>
        <el-alert
          v-if="isShunshiDf"
          type="info"
          :closable="false"
          show-icon
          class="adapter-alert"
          title="顺势代付（shunshi_df）配置"
        >
          <ul class="adapter-hints">
            <li>与精英、新支付宝代付同为通用 DfApi 协议：POST form，MD5 大写，金额单位元</li>
            <li><strong>商户标识</strong>填 mchid，<strong>密钥</strong>填 apikey</li>
            <li>下单/查单/余额地址分别为 <code>https://shapi.shunshi7799.top/v1/dfapi/add</code>、<code>/v1/dfapi/query_order</code>、<code>/v1/dfapi/query_balance</code>（余额单位：元）</li>
            <li>通道三方产品编号作为 cardtype：<code>0</code> 人民币银行卡，<code>6</code> 支付宝，<code>12</code> 支付宝付款码。留空默认 <code>6</code></li>
            <li>回调地址填 <code>/api/thirdparty/withdraw/shunshi_df/callback</code>。refCode=3 成功，4/5 失败，0/1/2 处理中，成功应答小写 <code>success</code></li>
          </ul>
        </el-alert>
        <el-alert
          v-if="isDidiDf"
          type="info"
          :closable="false"
          show-icon
          class="adapter-alert"
          title="滴滴代付（didi_df）配置"
        >
          <ul class="adapter-hints">
            <li>协议与汇信相同。<strong>商户标识</strong>填滴滴分配的代付 mchNo，<strong>密钥</strong>填签名密钥</li>
            <li>下单填 <code>{滴滴网关}/open/withdraw/createOrder</code>，查单填 <code>{滴滴网关}/open/withdraw/query</code>，余额填 <code>{滴滴网关}/open/withdraw/queryBalance</code>（余额单位：分，系统自动除以 100 转元）</li>
            <li>通道三方产品编号填滴滴分配的代付 productId。金额按分提交</li>
            <li>收款户名、账号、开户行、支行以及境外收款扩展信息会原样透传。下单返回的 withdrawOrderId 记为上游单号</li>
            <li>回调地址留空自动生成 <code>/api/thirdparty/withdraw/didi_df/callback</code>。state=3 成功，4 失败，0/2 处理中，应答小写 <code>success</code>，回调金额（分）会与订单金额核对</li>
          </ul>
        </el-alert>
        <el-alert
          v-if="isDongfengDf"
          type="info"
          :closable="false"
          show-icon
          class="adapter-alert"
          title="东风代付（dongfeng_df）配置"
        >
          <ul class="adapter-hints">
            <li><strong>商户标识</strong>填 AccessKey，<strong>密钥</strong>填 SecretKey</li>
            <li>下单/查单/余额地址分别为 <code>https://merchant.dongfeng5cpay.com/api/WithdrawalV2/submit</code>、<code>/api/WithdrawalV2/queryorder</code>、<code>/api/WithdrawalV2/querybalance</code></li>
            <li>通道三方产品编号填 PayChannelId（代付通道编码）</li>
            <li>回调 IP 白名单填 <code>43.154.253.33</code>。回调地址留空时自动补全为 <code>/api/thirdparty/withdraw/dongfeng_df/json-callback</code></li>
            <li>Status=4 为成功，Status=16 为撤单失败，其余为处理中</li>
          </ul>
        </el-alert>
        <el-alert
          v-if="isV9Withdraw"
          type="info"
          :closable="false"
          show-icon
          class="adapter-alert"
          :title="v9WithdrawTitle"
        >
          <ul class="adapter-hints">
            <li><strong>商户标识</strong>填 MerchantId，<strong>密钥</strong>填 Md5Key</li>
            <li>下单/查单/余额地址分别为 <code>/InterfaceV9/CreateWithdrawOrder/</code>、<code>/InterfaceV9/QueryWithdrawOrder/</code>、<code>/InterfaceV9/GetBalanceAmount/</code></li>
            <li>通道三方产品编号填 WithdrawTypeId，可选：<code>0</code>（智能匹配，默认）、<code>account_bank</code>、<code>account_alipay</code>、<code>mobile_alipay</code>、<code>qr_alipay</code></li>
            <li>金额单位元（2 位小数）。签名含空字符串字段，末尾直接追加 Md5Key，MD5-32 位小写。回调应答大写 <code>SUCCESS</code></li>
          </ul>
        </el-alert>
        <el-form-item label="回调超时(分)">
          <el-input-number v-model="form.callbackTimeoutMinutes" :min="1" style="width: 100%" />
        </el-form-item>
        <el-alert
          v-if="isBoshiDf"
          type="warning"
          :closable="false"
          show-icon
          class="adapter-alert"
          title="博士代付（boshi_df）必须填写回调 IP 白名单"
        >
          <ul class="adapter-hints">
            <li>回调可能不带签名，只能用来源 IP 确认是上游发来的</li>
            <li>白名单为空时回调一律拒绝，订单停留在等待回调</li>
          </ul>
        </el-alert>
        <el-form-item label="回调IP白名单" prop="callbackIpWhitelist" :required="isBoshiDf">
          <el-input
            v-model="form.callbackIpWhitelist"
            :placeholder="isBoshiDf ? '必填，多个 IP 英文逗号分隔' : '多个 IP 英文逗号分隔，留空不校验'"
          />
        </el-form-item>
        <el-form-item label="飞机群ID">
          <el-input-number v-model="form.airplaneGroupId" :controls="false" style="width: 100%" />
        </el-form-item>
        <el-form-item label="单号前缀">
          <el-input v-model="form.singlePrefix" placeholder="可选" />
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

    <!-- 修改密钥弹窗 -->
    <el-dialog v-model="secretKeyDialogVisible" title="修改供应商密钥" width="480px" :close-on-click-modal="false">
      <el-form ref="secretKeyFormRef" :model="secretKeyForm" :rules="secretKeyRules" label-width="110px">
        <el-form-item label="新密钥" prop="secretKey">
          <el-input v-model="secretKeyForm.secretKey" placeholder="请输入新密钥" show-password clearable />
        </el-form-item>
        <el-form-item label="谷歌验证码" prop="googleCode">
          <el-input v-model="secretKeyForm.googleCode" maxlength="6" placeholder="当前账号的 6 位验证码" autocomplete="off" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="secretKeyDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="savingSecretKey" @click="handleUpdateSecretKey">确认修改</el-button>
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
import { withdrawSupplierApi } from '@/api/supplier'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import type { CallbackTypeOption, WithdrawSupplier, WithdrawSupplierForm, WithdrawSupplierQuery } from '@/types'
import { formatBackendCnyYuan, formatCnyYuan } from '@/utils/amountFormat'
import { callbackTypeOptionLabel, normalizeCallbackTypes, withCurrentCallbackType } from '@/utils/callbackType'

const { canWrite } = useTenantBusinessWrite()
const list = ref<WithdrawSupplier[]>([])
const total = ref(0)
const loading = ref(false)
const dialogVisible = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const formRef = ref<FormInstance>()
const query = reactive<WithdrawSupplierQuery>({ pageNumber: 1, pageSize: 20 })

// callbackType 可用值应从后端动态获取（见 frontend_integration.md）
const callbackTypes = ref<CallbackTypeOption[]>([])
const loadingCallbackTypes = ref(false)
const CALLBACK_TYPE_LABELS: Record<string, string> = {
  huiying_df: 'huiying_df（汇盈代付）',
  zhongying_df: 'zhongying_df（众赢代付）',
  dfapi_df: 'dfapi_df（新支付宝代付）',
  jingying_df: 'jingying_df（精英代付）',
  shunshi_df: 'shunshi_df（顺势代付）',
  didi_df: 'didi_df（滴滴代付）',
  huixin_df: 'huixin_df（汇信代付）',
  xinhe_df: 'xinhe_df（信合汇通代付）',
  xinyinlian_df_v2: 'xinyinlian_df_v2（新银联代付V2）',
  g88_df: 'g88_df（G88代付）',
  boshi_df: 'boshi_df（博士代付）',
  dongfeng_df: 'dongfeng_df（东风代付）',
  default: 'default（测试/未配置）',
}
function callbackTypeLabel(code?: string | null): string {
  return callbackTypeOptionLabel(code, callbackTypes.value, CALLBACK_TYPE_LABELS)
}

const secretKeyDialogVisible = ref(false)
const savingSecretKey = ref(false)
const secretKeyFormRef = ref<FormInstance>()
const secretKeyTargetId = ref<number>(0)
const secretKeyForm = reactive({ secretKey: '', googleCode: '' })
const secretKeyRules: FormRules = {
  secretKey: [{ required: true, message: '请输入新密钥', trigger: 'blur' }],
  googleCode: [
    { required: true, message: '请输入谷歌验证码', trigger: 'blur' },
    { pattern: /^\d{6}$/, message: '请输入 6 位数字验证码', trigger: 'blur' },
  ],
}

const EMPTY_FORM: WithdrawSupplierForm = {
  supplierName: '', serviceName: '', merchantIdentifier: '',
  secretKey: '', orderSubmitUrl: '', queryStatusUrl: '', balanceQueryUrl: '',
  callbackUrl: '', callbackType: '', callbackIpWhitelist: '',
  callbackTimeoutMinutes: 60, airplaneGroupId: null, singlePrefix: '', status: 1,
}

const form = reactive<WithdrawSupplierForm>({ ...EMPTY_FORM })
const isZhongyingDf = computed(() => form.callbackType === 'zhongying_df')
const formCallbackTypes = computed(() => withCurrentCallbackType(
  callbackTypes.value,
  form.callbackType,
  callbackTypeLabel(form.callbackType),
))
const callbackTypeOutsideCurrency = computed(() =>
  !!form.callbackType && !callbackTypes.value.some((item) => item.code === form.callbackType),
)
const isDfapiDf = computed(() => form.callbackType === 'dfapi_df')
const isJingyingDf = computed(() => form.callbackType === 'jingying_df')
const isShunshiDf = computed(() => form.callbackType === 'shunshi_df')
const isDidiDf = computed(() => form.callbackType === 'didi_df')
const isV9Withdraw = computed(() => form.callbackType === 'xinyinlian_df_v2' || form.callbackType === 'g88_df')
const isDongfengDf = computed(() => form.callbackType === 'dongfeng_df')
const isBoshiDf = computed(() => form.callbackType === 'boshi_df')
const v9WithdrawTitle = computed(() =>
  form.callbackType === 'g88_df' ? 'G88代付（g88_df）配置' : '新银联代付V2（xinyinlian_df_v2）配置',
)

const rules: FormRules = {
  supplierName: [{ required: true, message: '请输入供应商名称' }],
  secretKey: [{ required: true, message: '请输入密钥', trigger: 'blur' }],
  callbackIpWhitelist: [{
    validator: (_rule, value, callback) => {
      if (form.callbackType === 'boshi_df' && !String(value ?? '').trim()) {
        callback(new Error('博士代付必须填写回调 IP 白名单'))
        return
      }
      callback()
    },
    trigger: 'blur',
  }],
}

function missingUnsignedWhitelist(row: WithdrawSupplier) {
  return row.callbackType === 'boshi_df' && !row.callbackIpWhitelist?.trim()
}

async function loadData() {
  loading.value = true
  try {
    const res = await withdrawSupplierApi.getList(query)
    list.value = res.records
    total.value = res.totalRow
  } finally { loading.value = false }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() { Object.assign(query, { pageNumber: 1, pageSize: 20, supplierName: '', status: undefined }); loadData() }
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

async function openForm(row: WithdrawSupplier | null) {
  isEdit.value = !!row
  if (row) {
    const detail = await withdrawSupplierApi.getDetail(row.id)
    Object.assign(form, { ...EMPTY_FORM, ...detail, id: detail.id, secretKey: '' })
  } else {
    Object.assign(form, {
      ...EMPTY_FORM,
      id: null,
      callbackType: callbackTypes.value[0]?.code ?? '',
    })
  }
  dialogVisible.value = true
}

async function handleSave() {
  if (!form.callbackType?.trim()) {
    ElMessage.warning('当前系统币种没有可用的回调类型')
    return
  }
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    if (isEdit.value && form.id) {
      const { secretKey: _sk, ...payload } = form
      await withdrawSupplierApi.update(form.id, payload)
    } else {
      await withdrawSupplierApi.create(form)
    }
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } finally { saving.value = false }
}

async function toggleStatus(row: WithdrawSupplier) {
  await withdrawSupplierApi.updateStatus(row.id, { status: row.status })
  ElMessage.success('状态已更新')
}

function openSecretKeyDialog(row: WithdrawSupplier) {
  secretKeyTargetId.value = row.id
  secretKeyForm.secretKey = ''
  secretKeyForm.googleCode = ''
  secretKeyDialogVisible.value = true
}

async function handleUpdateSecretKey() {
  const valid = await secretKeyFormRef.value?.validate().catch(() => false)
  if (!valid) return
  savingSecretKey.value = true
  try {
    await withdrawSupplierApi.updateSecretKey(secretKeyTargetId.value, {
      secretKey: secretKeyForm.secretKey,
      googleCode: secretKeyForm.googleCode.trim(),
    })
    ElMessage.success('密钥已更新')
    secretKeyDialogVisible.value = false
  } finally { savingSecretKey.value = false }
}

async function handleSyncBalance(row: WithdrawSupplier & { _syncing?: boolean }) {
  row._syncing = true
  try {
    const balance = await withdrawSupplierApi.syncBalance(row.id)
    row.balance = balance
    ElMessage.success(`余额已同步：${formatBackendCnyYuan(Number(balance))}`)
  } finally { row._syncing = false }
}

async function handleDelete(row: WithdrawSupplier) {
  await ElMessageBox.confirm(`确认删除代付供应商「${row.supplierName}」？`, '删除确认', { type: 'warning' })
  await withdrawSupplierApi.delete(row.id)
  ElMessage.success('删除成功')
  loadData()
}

async function loadCallbackTypes() {
  loadingCallbackTypes.value = true
  try {
    const res = normalizeCallbackTypes(await withdrawSupplierApi.getCallbackTypes())
    callbackTypes.value = res
    if (!form.callbackType && res.length) form.callbackType = res[0].code
  } catch {
    callbackTypes.value = []
  } finally { loadingCallbackTypes.value = false }
}

onMounted(() => { loadData(); loadCallbackTypes() })
</script>

<style scoped>
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }
.text-muted { color: #334155; font-size: 13px; }
.adapter-alert { margin-bottom: 16px; }
.adapter-hints { margin: 8px 0 0; padding-left: 18px; font-size: 13px; line-height: 1.6; }
.adapter-hints code { font-size: 12px; }
.form-hint { margin: 4px 0 0; font-size: 12px; color: #334155; line-height: 1.4; }
</style>
