<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>支付商户</h2>
      <div class="page-title-bar-actions">
        <span v-if="globalSettleTime" class="settle-hint">全局每日 {{ globalSettleTime }} 结算</span>
        <el-button v-if="canSetSettleTime" @click="openGlobalSettleTime">全局结算时间</el-button>
        <el-button v-if="canSettle" :loading="settlingAll" @click="handleSettleAll">全部结算</el-button>
        <el-button v-if="canExport" :loading="exporting" @click="onExport">导出 Excel</el-button>
        <el-button v-if="canAssignLine" :disabled="!selectedMerchants.length" @click="openLineDialog(selectedMerchants)">设置线路</el-button>
        <el-button v-if="canCreateMerchantUser" type="success" :icon="Plus" @click="merchantUserDialogRef?.open()">新增商户账号</el-button>
        <el-button v-if="canCreate" type="primary" :icon="Plus" @click="openForm(null)">新增支付商户</el-button>
      </div>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="账号">
        <el-input v-model="query.account" placeholder="请输入账号" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 100px">
          <el-option label="启用" :value="1" />
          <el-option label="禁用" :value="0" />
        </el-select>
      </el-form-item>
      <el-form-item label="代理">
        <el-select v-model="query.agentId" placeholder="全部" clearable filterable style="width: 160px">
          <el-option v-for="a in agentOptions" :key="a.id" :label="a.account" :value="a.id" />
        </el-select>
      </el-form-item>
    </SearchBar>

    <div v-if="stats" class="summary-row">
      <div class="summary-item">
        <div class="summary-label">商户数</div>
        <div class="summary-value">{{ stats.total }}</div>
      </div>
      <div class="summary-item">
        <div class="summary-label">预付汇总</div>
        <div class="summary-value amount">{{ formatCnyYuan(stats.totalPrepayCny) }}</div>
      </div>
      <div class="summary-item">
        <div class="summary-label">余额汇总</div>
        <div class="summary-value amount-green">{{ formatCnyYuan(stats.totalBalance) }}</div>
      </div>
      <div class="summary-item">
        <div class="summary-label">差额汇总</div>
        <div class="summary-value" :class="stats.totalDifference < 0 ? 'amount-red' : 'amount'">{{ formatCnyYuan(stats.totalDifference) }}</div>
      </div>
    </div>

    <div class="table-card">
      <PageTable ref="tableRef" class="table-op-grid-table" row-key="id" :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange" @selection-change="onLineSelection" @sort-change="onSortChange">
        <el-table-column v-if="canAssignLine" type="selection" width="42" />
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="账号" prop="account" min-width="130" show-overflow-tooltip />
        <el-table-column label="商户名称" prop="merchantName" min-width="140" show-overflow-tooltip />
        <el-table-column label="代理" prop="agentName" min-width="100" show-overflow-tooltip />
        <el-table-column label="分组" prop="groupName" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ row.groupName || '-' }}</template>
        </el-table-column>
        <el-table-column label="收银台线路" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ row.cashierLineName || '系统收银台域名' }}</template>
        </el-table-column>
        <el-table-column label="状态" min-width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status ? 'success' : 'danger'" size="small">{{ row.status ? '启用' : '禁用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="接单" min-width="70" align="center">
          <template #default="{ row }">
            <el-tag :type="row.orderEnabled ? 'success' : 'info'" size="small">{{ row.orderEnabled ? '开' : '关' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="实时通知" min-width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.realtimeEnabled ? 'success' : 'info'" size="small">{{ row.realtimeEnabled ? '开' : '关' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="预付" prop="prepayCny" min-width="110" align="right" sortable="custom">
          <template #default="{ row }">
            <span v-if="row.prepayCny != null" class="amount">{{ formatCnyYuan(row.prepayCny) }}</span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="余额" prop="balance" min-width="100" align="right" sortable="custom">
          <template #default="{ row }"><span class="amount-green">{{ formatCnyYuan(row.balance) }}</span></template>
        </el-table-column>
        <el-table-column label="差额" prop="difference" min-width="100" align="right" sortable="custom">
          <template #default="{ row }">
            <span v-if="displayDifference(row) != null" :class="Number(displayDifference(row)) < 0 ? 'amount-red' : 'amount'">{{ formatCnyYuan(displayDifference(row)) }}</span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="今日成功金额" prop="todaySuccessAmount" min-width="120" align="right">
          <template #default="{ row }">
            <span v-if="row.todaySuccessAmount != null" class="today-amount">{{ formatCnyYuan(row.todaySuccessAmount) }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="今日平台收益" prop="todayPlatformIncome" min-width="120" align="right">
          <template #default="{ row }">
            <span v-if="row.todayPlatformIncome != null" class="today-income">{{ formatCnyYuan(row.todayPlatformIncome) }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="近1h成功率" prop="last1hSuccessRate" min-width="100" align="center">
          <template #default="{ row }">
            <span v-if="row.last1hSuccessRate != null" :class="row.last1hSuccessRate >= 80 ? 'rate-good' : row.last1hSuccessRate >= 50 ? 'rate-warn' : 'rate-bad'">
              {{ row.last1hSuccessRate.toFixed(1) }}%
            </span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="今日骗单" min-width="120" align="center">
          <template #default="{ row }">
            <span v-if="row.todayScamCount != null || row.todayScamRate != null" :class="Number(row.todayScamRate) > 0 ? 'rate-bad' : ''">
              {{ row.todayScamCount ?? 0 }} 笔 / {{ formatScamRate(row.todayScamRate) }}
            </span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="备注" prop="remark" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="text-muted">{{ row.remark || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="200" fixed="right" align="center" class-name="withdraw-order-op-col">
          <template #default="{ row }">
            <div class="table-actions table-actions--cols-3">
              <el-button text type="primary" size="small" @click="router.push(`/pay/merchants/${row.id}`)">详情</el-button>
              <el-button v-if="canViewApiInfo" text type="primary" size="small" @click="openApiInfo(row)">对接信息</el-button>
              <el-button v-if="canResetSecret" text type="warning" size="small" :loading="resettingSecretId === row.id" @click="resetSecret(row)">重置密钥</el-button>
              <el-button v-if="canAdjustBalance" text type="primary" size="small" @click="openPrepayAdjust(row)">调额</el-button>
              <el-button v-if="canSettle" text type="primary" size="small" :loading="settlingId === row.id" @click="handleSettle(row)">结算</el-button>
              <el-button v-if="canSetSettleTime" text type="primary" size="small" @click="openSettleTime(row)">结算时间</el-button>
              <el-button v-if="canSetRate" text type="primary" size="small" @click="openBatchRates(row)">费率</el-button>
              <el-button v-if="canViewChannels" text type="primary" size="small" @click="openChannelBind(row)">通道</el-button>
              <el-button v-if="canUpdate" text type="warning" size="small" @click="openForm(row)">编辑</el-button>
              <el-button v-if="canUpdate" text type="warning" size="small" @click="openLineDialog([row])">线路</el-button>
              <el-button v-if="canUpdate" text type="warning" size="small" @click="loginAccountRef?.openResetPassword(row.id, row.merchantName)">重置密码</el-button>
              <el-button v-if="canLoginWhitelist" text type="primary" size="small" @click="openLoginWhitelist('merchant', row.account)">登录白名单</el-button>
              <el-button v-if="canUpdate" text type="danger" size="small" @click="loginAccountRef?.resetGoogle(row.id, row.merchantName)">重置谷歌</el-button>
              <el-button v-if="canDelete" text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
            </div>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <!-- 新增/编辑弹窗 -->
    <el-dialog
      v-model="dialogVisible"
      :title="isEdit ? '编辑支付商户' : '新增支付商户'"
      width="560px"
      :close-on-click-modal="false"
    >
      <el-form ref="formRef" v-loading="formLoading" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="账号" prop="account">
          <el-input v-model="form.account" placeholder="请输入账号" :disabled="isEdit" />
        </el-form-item>
        <el-form-item label="商户名称" prop="merchantName">
          <el-input v-model="form.merchantName" placeholder="请输入商户名称" />
        </el-form-item>
        <el-form-item label="代理">
          <el-select v-model="form.agentId" filterable clearable placeholder="选填" style="width: 100%">
            <el-option v-for="a in agentOptions" :key="a.id" :label="a.account" :value="a.id" />
          </el-select>
          <div class="form-hint">更换代理时，按点数代理的佣金不能高于该商户已绑定产品的最低费率，按比例代理的单笔费须小于该商户的最低单笔费。商户实际扣费不变。</div>
        </el-form-item>
        <el-form-item label="商户分组">
          <el-select v-model="form.groupId" filterable clearable placeholder="不分组" style="width: 100%">
            <el-option v-for="g in groupOptions" :key="g.id" :label="g.groupName" :value="g.id" />
          </el-select>
          <div class="form-hint">分组通道作为备用路由，优先级低于商户自身绑定</div>
        </el-form-item>
        <el-form-item label="IP 白名单">
          <el-input v-model="form.orderIpWhitelist" placeholder="多个IP用逗号分隔" />
        </el-form-item>
        <el-form-item label="校验 IP">
          <el-switch v-model="form.ipWhitelistEnabled" :active-value="1" :inactive-value="0" />
          <div class="form-hint">开启后未配置白名单会拒绝下单，配置后只允许名单内 IP。关闭后不校验来源 IP。</div>
        </el-form-item>
        <el-form-item label="支付宝兜底">
          <el-switch
            v-model="form.alipayBankFallbackDisabled"
            :active-value="1"
            :inactive-value="0"
            active-text="只匹配支付宝"
            inactive-text="允许银行卡"
          />
          <div class="form-hint">支付宝产品先匹配支付宝代付单或码商收款号。开启后匹配不到时不再兜底银行卡，推荐金额也只保留支付宝。银行卡产品和向通道下单不受影响。修改后立即生效。</div>
        </el-form-item>
        <el-form-item label="新会员开关">
          <el-switch v-model="form.innerNewMemberEnabled" :active-value="1" :inactive-value="0" />
          <div class="form-hint">仅对收银台（内层）的支付宝产品生效。开启后，新会员按码商单、通道、代付单匹配；老会员不受影响。修改后立即生效。</div>
        </el-form-item>
        <el-form-item label="空单开关">
          <el-switch v-model="form.innerEmptyOrderEnabled" :active-value="1" :inactive-value="0" />
          <div class="form-hint">仅对收银台（内层）的支付宝产品生效。开启后，没有代付单时继续尝试码商单和通道。两个开关都开启时，新会员按新会员开关，老会员按空单开关。修改后立即生效。</div>
        </el-form-item>
        <el-form-item label="提醒金额">
          <el-input-number v-model="form.remindAmount" :min="0" :precision="2" style="width: 100%" />
        </el-form-item>
        <el-form-item label="通知人员">
          <el-input v-model="form.notifyPersons" placeholder="逗号分隔，如 张三,李四" />
        </el-form-item>
        <el-form-item label="飞机群ID">
          <el-input v-model="form.airplaneGroupIds" placeholder="逗号分隔，如 100 或 -100123456789,-100987654321" />
          <div class="form-hint">多个群 ID 用英文逗号分隔；勿与供应商配置中的群 ID 字段混用</div>
        </el-form-item>
        <el-form-item label="U充值上浮">
          <el-input v-model="form.usdtMarkup" placeholder="如 0.10" style="width: 100%" />
          <div class="form-hint">商户 U 充值实际汇率 = 系统底价 + 此上浮；代理加价在代理配置中维护</div>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" placeholder="选填" />
        </el-form-item>
        <template v-if="!isEdit">
          <el-form-item label="登录用户名" prop="loginUsername">
            <el-input v-model="form.loginUsername" placeholder="选填，填写则同步创建门户账号" />
          </el-form-item>
          <el-form-item label="开户密码" prop="loginPassword">
            <el-input v-model="form.loginPassword" type="password" show-password placeholder="创建门户账号时必填" />
            <div class="form-hint">填写登录用户名时必须同时填密码。密码只在创建时使用，保存后无法再查看，请当场告知商户。</div>
          </el-form-item>
        </template>
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="状态">
              <el-switch v-model="form.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="禁用" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="接单">
              <el-switch v-model="form.orderEnabled" :active-value="1" :inactive-value="0" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="实时通知">
              <el-switch v-model="form.realtimeEnabled" :active-value="1" :inactive-value="0" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>

    <PayMerchantApiInfoDialog
      v-model="apiInfoDialogVisible"
      :merchant-id="apiInfoMerchantId"
    />
    <MerchantNewSecretDialog ref="newSecretDialogRef" />

    <SettleTimeDialog
      v-model="settleTimeVisible"
      title="商户自动结算"
      hint="到达设定时间后，系统会对该商户执行结算：余额并入预付并清零，并向绑定群发送报告、静默置顶（没有置顶权限时只发送）。与全局结算时间互相独立，可同时生效。"
      :fetch-time="fetchSettleTime"
      :save-time="saveSettleTime"
    />

    <SettleTimeDialog
      v-model="globalSettleVisible"
      title="全局自动结算"
      hint="到达设定时间后，系统会对全部启用中的代收商户执行结算，并向已配群发送报告、静默置顶（没有置顶权限时只发送）。与单个商户的结算时间互相独立，可同时生效。"
      :fetch-time="fetchGlobalSettleTime"
      :save-time="saveGlobalSettleTime"
      @saved="onGlobalSettleSaved"
    />

    <PayMerchantBatchRateDialog
      v-model="batchRateDialogVisible"
      :merchant-id="batchRateMerchantId"
      :merchant-name="batchRateMerchantName"
    />

    <PayMerchantBatchChannelDialog
      v-model="channelDialogVisible"
      :merchant-id="channelMerchantId"
      :merchant-name="channelMerchantName"
      :merchant-group-id="channelMerchantGroupId"
      :can-edit="canSetChannel"
    />

    <el-dialog v-model="prepayAdjustVisible" title="支付商户预付调额" width="400px" :close-on-click-modal="false">
      <p class="form-hint" style="margin-bottom: 12px">调整商户预付。正数增加，负数减少；不写入资金账本。预付可为负，表示商户欠平台。</p>
      <el-form :model="prepayAdjustForm" label-width="90px">
        <el-form-item label="商户">
          <span>{{ prepayAdjustName }}</span>
        </el-form-item>
        <el-form-item label="调额金额">
          <el-input-number v-model="prepayAdjustForm.amount" :step="100" :precision="2" style="width: 100%" placeholder="正数增加，负数减少" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="prepayAdjustForm.remark" placeholder="商户可见，请勿填写内部信息" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="prepayAdjustVisible = false">取消</el-button>
        <el-button type="primary" :loading="prepayAdjustSaving" @click="handlePrepayAdjust">确认调额</el-button>
      </template>
    </el-dialog>

    <CashierLineAssignDialog
      v-model="lineDialogVisible"
      :title="lineDialogTitle"
      :current-line-id="lineDialogMerchants.length === 1 ? lineDialogMerchants[0].cashierLineId : null"
      :current-line-name="lineDialogMerchants.length === 1 ? lineDialogMerchants[0].cashierLineName : null"
      :saving="lineSaving"
      @confirm="saveCashierLine"
    />

    <CreateMerchantUserDialog ref="merchantUserDialogRef" :merchant-options="merchantUserOptions" />
    <MerchantLoginAccountActions ref="loginAccountRef" kind="pay" />
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'PayMerchants' })
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import PayMerchantApiInfoDialog from '@/components/merchant/PayMerchantApiInfoDialog.vue'
import MerchantNewSecretDialog from '@/components/merchant/MerchantNewSecretDialog.vue'
import CreateMerchantUserDialog from '@/components/system/CreateMerchantUserDialog.vue'
import MerchantLoginAccountActions from '@/components/merchant/MerchantLoginAccountActions.vue'
import PayMerchantBatchRateDialog from '@/components/merchant/PayMerchantBatchRateDialog.vue'
import PayMerchantBatchChannelDialog from '@/components/merchant/PayMerchantBatchChannelDialog.vue'
import CashierLineAssignDialog from '@/components/merchant/CashierLineAssignDialog.vue'
import SettleTimeDialog from '@/components/common/SettleTimeDialog.vue'
import { payMerchantApi } from '@/api/merchant'
import { cashierLineApi } from '@/api/cashierLine'
import { agentApi, merchantGroupApi } from '@/api/system'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import { formatCnyYuan } from '@/utils/amountFormat'
import { formatScamRate } from '@/utils/order'
import { parseSettleCount, parseSettleTime } from '@/utils/settleTime'
import { rejectLongPassword } from '@/utils/password'
import { resetMerchantApiSecret } from '@/utils/merchantSecret'
import type { Merchant, MerchantForm, MerchantQuery, AgentOption, MerchantGroup, MerchantBalanceAdjustReq, PayEntityStats } from '@/types'

const { canWrite, hasPermission } = useTenantBusinessWrite()
/** 按钮权限见 frontend_integration.md §1.2 代收/代付商户 */
const canCreate = computed(() => canWrite.value && hasPermission('pay.merchant.create'))
const canUpdate = computed(() => canWrite.value && hasPermission('pay.merchant.update'))
const canDelete = computed(() => canWrite.value && hasPermission('pay.merchant.delete'))
const canSetRate = computed(() => canWrite.value && hasPermission('pay.merchant.set_rate'))
const canViewChannels = computed(() => hasPermission('pay.merchant.view'))
const canSetChannel = computed(() => canWrite.value && hasPermission('pay.merchant.set_channel'))
const canAdjustBalance = computed(() => canWrite.value && hasPermission('pay.merchant.adjust_balance'))
const canViewApiInfo = computed(() => hasPermission('pay.merchant.view_api_info'))
const canResetSecret = computed(() => canWrite.value && hasPermission('pay.merchant.reset_secret_key'))
const canSettle = computed(() => canWrite.value && hasPermission('pay.merchant.settle'))
const canSetSettleTime = computed(() => canWrite.value && hasPermission('pay.merchant.set_settle_time'))
const canExport = computed(() => hasPermission('pay.merchant.export'))
const canAssignLine = computed(() => canWrite.value && hasPermission('pay.cashier_line.manage'))
const canCreateMerchantUser = computed(() => hasPermission('system.user.create'))
const canLoginWhitelist = computed(() =>
  hasPermission('system.login_whitelist.view') || hasPermission('system.login_whitelist.manage'),
)

function openLoginWhitelist(scopeType: string, scopeKey: string) {
  router.push({ path: '/security/login-whitelists', query: { scopeType, scopeKey } })
}
const merchantUserDialogRef = ref<InstanceType<typeof CreateMerchantUserDialog> | null>(null)
const loginAccountRef = ref<InstanceType<typeof MerchantLoginAccountActions> | null>(null)
const exporting = ref(false)
const tableRef = ref<{ clearSort: () => void } | null>(null)
const selectedMerchants = ref<Merchant[]>([])
const lineDialogVisible = ref(false)
const lineDialogMerchants = ref<Merchant[]>([])
const lineSaving = ref(false)
const lineDialogTitle = computed(() => {
  if (lineDialogMerchants.value.length === 1) return `设置线路 — ${lineDialogMerchants.value[0].merchantName}`
  return `设置线路（${lineDialogMerchants.value.length} 个商户）`
})
const router = useRouter()
const list = ref<Merchant[]>([])
const merchantUserOptions = computed(() => list.value.map(m => ({ account: m.account, merchantName: m.merchantName })))
const total = ref(0)
const loading = ref(false)
const stats = ref<PayEntityStats | null>(null)
const dialogVisible = ref(false)
const batchRateDialogVisible = ref(false)
const batchRateMerchantId = ref(0)
const batchRateMerchantName = ref('')
const channelDialogVisible = ref(false)
const channelMerchantId = ref(0)
const channelMerchantName = ref('')
const channelMerchantGroupId = ref<number | null>(null)
const apiInfoDialogVisible = ref(false)
const apiInfoMerchantId = ref(0)
const newSecretDialogRef = ref<InstanceType<typeof MerchantNewSecretDialog> | null>(null)
const resettingSecretId = ref<number | null>(null)
const settlingAll = ref(false)
const settlingId = ref<number | null>(null)
const settleTimeVisible = ref(false)
const settleTimeMerchantId = ref(0)
const globalSettleVisible = ref(false)
const globalSettleTime = ref('')
const formLoading = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const formRef = ref<FormInstance>()
const agentOptions = ref<AgentOption[]>([])
const groupOptions = ref<MerchantGroup[]>([])

const query = reactive<MerchantQuery>({ pageNumber: 1, pageSize: 20 })

const EMPTY_FORM: MerchantForm = {
  account: '', merchantName: '', agentId: null, groupId: null, orderIpWhitelist: '',
  ipWhitelistEnabled: 1, alipayBankFallbackDisabled: 0,
  innerNewMemberEnabled: 0, innerEmptyOrderEnabled: 0,
  airplaneGroupIds: '', notifyPersons: '', remindAmount: null, usdtMarkup: '',
  status: 1, orderEnabled: 1, realtimeEnabled: 1, remark: '',
  loginUsername: '', loginPassword: '',
}

const form = reactive<MerchantForm>({ ...EMPTY_FORM })

function assignFormFromDetail(detail: Merchant) {
  Object.assign(form, {
    id: detail.id,
    account: detail.account,
    merchantName: detail.merchantName,
    agentId: detail.agentId ?? null,
    groupId: detail.groupId ?? null,
    orderIpWhitelist: detail.orderIpWhitelist || '',
    ipWhitelistEnabled: detail.ipWhitelistEnabled === 0 ? 0 : 1,
    alipayBankFallbackDisabled: detail.alipayBankFallbackDisabled === 1 ? 1 : 0,
    innerNewMemberEnabled: detail.innerNewMemberEnabled === 1 ? 1 : 0,
    innerEmptyOrderEnabled: detail.innerEmptyOrderEnabled === 1 ? 1 : 0,
    airplaneGroupIds: detail.airplaneGroupIds ?? '',
    notifyPersons: detail.notifyPersons ?? '',
    remindAmount: detail.remindAmount ?? null,
    usdtMarkup: detail.usdtMarkup ?? '',
    status: detail.status,
    orderEnabled: detail.orderEnabled,
    realtimeEnabled: detail.realtimeEnabled,
    remark: detail.remark ?? '',
    loginUsername: '',
    loginPassword: '',
  })
}

function buildSavePayload(): MerchantForm {
  const payload: MerchantForm = { ...form }
  delete payload.id
  if (isEdit.value) {
    delete payload.loginUsername
    delete payload.loginPassword
  } else {
    const username = payload.loginUsername?.trim()
    const password = payload.loginPassword?.trim()
    if (username) payload.loginUsername = username
    else delete payload.loginUsername
    if (password) payload.loginPassword = password
    else delete payload.loginPassword
  }
  payload.groupId = payload.groupId ?? null
  payload.ipWhitelistEnabled = payload.ipWhitelistEnabled === 0 ? 0 : 1
  payload.alipayBankFallbackDisabled = payload.alipayBankFallbackDisabled === 1 ? 1 : 0
  payload.innerNewMemberEnabled = payload.innerNewMemberEnabled === 1 ? 1 : 0
  payload.innerEmptyOrderEnabled = payload.innerEmptyOrderEnabled === 1 ? 1 : 0
  return payload
}

const rules: FormRules = {
  account: [{ required: true, message: '请输入账号' }],
  merchantName: [{ required: true, message: '请输入商户名称' }],
  loginPassword: [{
    validator: (_rule, value, callback) => {
      if (form.loginUsername?.trim() && !String(value ?? '').trim()) {
        callback(new Error('创建门户账号时须填写开户密码'))
        return
      }
      if (rejectLongPassword(value, callback)) return
      callback()
    },
  }],
}

async function loadStats() {
  try {
    stats.value = await payMerchantApi.getStats({
      account: query.account || undefined,
      agentId: query.agentId,
      status: query.status,
    })
  } catch {
    stats.value = null
  }
}

async function loadData() {
  loading.value = true
  try {
    const [res] = await Promise.all([payMerchantApi.getList(query), loadStats()])
    list.value = res.records
    total.value = res.totalRow
  } finally {
    loading.value = false
  }
}

async function loadAgentOptions() {
  try {
    agentOptions.value = await agentApi.getOptions() || []
  } catch { /* 加载失败不影响主流程 */ }
}

async function loadGroupOptions() {
  try {
    groupOptions.value = await merchantGroupApi.getOptions() || []
  } catch { /* 加载失败不影响主流程 */ }
}

function displayDifference(m: Pick<Merchant, 'difference' | 'prepayCny' | 'balance'>): number | null {
  if (m.difference != null) return Number(m.difference)
  if (m.prepayCny != null && m.balance != null) return Number(m.prepayCny) - Number(m.balance)
  return null
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() {
  Object.assign(query, {
    pageNumber: 1,
    pageSize: 20,
    account: '',
    agentId: undefined,
    status: undefined,
    sortField: undefined,
    sortOrder: undefined,
  })
  tableRef.value?.clearSort()
}

function onSortChange(payload: { prop: string | null; order: 'ascending' | 'descending' | null }) {
  const field = payload.prop
  const sortable = field === 'prepayCny' || field === 'balance' || field === 'difference'
  if (!payload.order || !sortable) {
    query.sortField = undefined
    query.sortOrder = undefined
  } else {
    query.sortField = field
    query.sortOrder = payload.order === 'ascending' ? 'asc' : 'desc'
  }
  query.pageNumber = 1
  loadData()
}

async function onExport() {
  exporting.value = true
  try {
    await payMerchantApi.exportList(query)
  } finally {
    exporting.value = false
  }
}
function onPageChange(page: number, size: number) { query.pageNumber = page; query.pageSize = size; loadData() }

function onLineSelection(rows: Merchant[]) {
  selectedMerchants.value = rows
}

function openLineDialog(rows: Merchant[]) {
  if (!rows.length) return
  lineDialogMerchants.value = [...rows]
  lineDialogVisible.value = true
}

async function saveCashierLine(lineId: number | null) {
  const rows = lineDialogMerchants.value
  if (!rows.length) return
  lineSaving.value = true
  try {
    if (rows.length === 1 && canUpdate.value) {
      const updated = await payMerchantApi.setCashierLine(rows[0].id, lineId)
      const idx = list.value.findIndex(item => item.id === rows[0].id)
      if (idx >= 0 && updated) {
        list.value[idx] = { ...list.value[idx], cashierLineId: updated.cashierLineId ?? null, cashierLineName: updated.cashierLineName ?? null }
      }
      ElMessage.success('线路已保存')
    } else {
      const res = await cashierLineApi.assign(lineId, rows.map(row => row.id))
      ElMessage.success(`已设置 ${res?.updated ?? rows.length} 个商户`)
      await loadData()
    }
    lineDialogVisible.value = false
  } finally {
    lineSaving.value = false
  }
}

async function openForm(row: Merchant | null) {
  isEdit.value = !!row
  dialogVisible.value = true
  if (row) {
    formLoading.value = true
    try {
      const detail = await payMerchantApi.getDetail(row.id)
      assignFormFromDetail(detail)
    } finally {
      formLoading.value = false
    }
  } else {
    Object.assign(form, { ...EMPTY_FORM, id: null })
  }
}

function openBatchRates(row: Merchant) {
  batchRateMerchantId.value = row.id
  batchRateMerchantName.value = row.merchantName
  batchRateDialogVisible.value = true
}

function openChannelBind(row: Merchant) {
  channelMerchantId.value = row.id
  channelMerchantName.value = row.merchantName
  channelMerchantGroupId.value = row.groupId ?? null
  channelDialogVisible.value = true
}

function openApiInfo(row: Merchant) {
  apiInfoMerchantId.value = row.id
  apiInfoDialogVisible.value = true
}

async function resetSecret(row: Merchant) {
  resettingSecretId.value = row.id
  try {
    const key = await resetMerchantApiSecret('pay', row.id, row.merchantName)
    if (key) newSecretDialogRef.value?.open(key)
  } finally {
    resettingSecretId.value = null
  }
}

function fetchSettleTime() {
  return payMerchantApi.getSettleConfig(settleTimeMerchantId.value)
}

function saveSettleTime(time: string) {
  return payMerchantApi.setSettleConfig(settleTimeMerchantId.value, { time })
}

function openSettleTime(row: Merchant) {
  settleTimeMerchantId.value = row.id
  settleTimeVisible.value = true
}

function fetchGlobalSettleTime() {
  return payMerchantApi.getAutoSettleConfig()
}

function saveGlobalSettleTime(time: string) {
  return payMerchantApi.setAutoSettleConfig({ time })
}

function openGlobalSettleTime() {
  globalSettleVisible.value = true
}

function onGlobalSettleSaved(time: string) {
  globalSettleTime.value = time
}

async function loadGlobalSettleTime() {
  try {
    globalSettleTime.value = parseSettleTime(await payMerchantApi.getAutoSettleConfig())
  } catch {
    globalSettleTime.value = ''
  }
}

async function handleSettle(row: Merchant) {
  try {
    await ElMessageBox.confirm(
      `确定对商户「${row.merchantName}」执行今日结算？将把余额并入预付并清零，并向绑定的 Telegram 群发送报告、静默置顶（没有置顶权限时只发送；未配群则只做账务）。`,
      '确认结算',
      { type: 'warning', confirmButtonText: '确认结算' },
    )
  } catch {
    return
  }
  settlingId.value = row.id
  try {
    const updated = await payMerchantApi.settle(row.id)
    ElMessage.success('结算完成')
    if (updated?.id) {
      const idx = list.value.findIndex(m => m.id === updated.id)
      if (idx >= 0) list.value[idx] = { ...list.value[idx], ...updated }
      loadStats()
    } else {
      loadData()
    }
  } finally {
    settlingId.value = null
  }
}

async function handleSettleAll() {
  try {
    await ElMessageBox.confirm(
      '确定对所有启用中的代收商户执行今日结算？将把各商户余额并入预付并清零；已配群的会发送结算报告并静默置顶（没有置顶权限时只发送）。',
      '全部结算',
      { type: 'warning', confirmButtonText: '确认结算' },
    )
  } catch {
    return
  }
  settlingAll.value = true
  try {
    const count = parseSettleCount(await payMerchantApi.settleAll())
    ElMessage.success(count > 0 ? `已完成 ${count} 个商户的结算` : '没有可结算的商户')
    loadData()
  } finally {
    settlingAll.value = false
  }
}

const prepayAdjustVisible = ref(false)
const prepayAdjustSaving = ref(false)
const prepayAdjustId = ref(0)
const prepayAdjustName = ref('')
const prepayAdjustForm = reactive<MerchantBalanceAdjustReq>({ amount: 0, remark: '' })

function openPrepayAdjust(row: Merchant) {
  prepayAdjustId.value = row.id
  prepayAdjustName.value = `${row.account} · ${row.merchantName}`
  Object.assign(prepayAdjustForm, { amount: 0, remark: '' })
  prepayAdjustVisible.value = true
}

async function handlePrepayAdjust() {
  prepayAdjustSaving.value = true
  try {
    const updated = await payMerchantApi.adjustPrepay(prepayAdjustId.value, {
      amount: prepayAdjustForm.amount,
      remark: prepayAdjustForm.remark || undefined,
    })
    ElMessage.success(`调额成功，预付：${formatCnyYuan(updated.prepayCny)}`)
    prepayAdjustVisible.value = false
    const idx = list.value.findIndex(m => m.id === updated.id)
    if (idx >= 0) list.value[idx] = { ...list.value[idx], ...updated }
    loadStats()
  } finally {
    prepayAdjustSaving.value = false
  }
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    const payload = buildSavePayload()
    if (isEdit.value && form.id) {
      await payMerchantApi.update(form.id, payload)
    } else {
      await payMerchantApi.create(payload)
    }
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } finally {
    saving.value = false
  }
}

async function handleDelete(row: Merchant) {
  await ElMessageBox.confirm(`确认删除支付商户「${row.merchantName}」？`, '删除确认', { type: 'warning' })
  await payMerchantApi.delete(row.id)
  ElMessage.success('删除成功')
  loadData()
}

onMounted(() => { loadData(); loadAgentOptions(); loadGroupOptions(); loadGlobalSettleTime() })
</script>

<style scoped>
.summary-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}
.summary-item {
  min-width: 140px;
  padding: 10px 14px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
}
.summary-label { font-size: 12px; color: #334155; margin-bottom: 4px; }
.summary-value { font-size: 16px; font-weight: 600; color: #1e293b; }
.amount { color: #1e293b; font-weight: 600; }
.amount-green { color: #10b981; font-weight: 600; }
.amount-red { color: #ef4444; font-weight: 600; }
.today-amount { color: #60a5fa; font-weight: 600; }
.today-income { color: #10b981; font-weight: 600; }
.rate-good { color: #10b981; font-weight: 600; }
.rate-warn { color: #f59e0b; font-weight: 600; }
.rate-bad { color: #ef4444; font-weight: 600; }
.text-muted { color: #334155; }
.form-hint { font-size: 12px; color: #334155; margin-top: 6px; line-height: 1.4; }
.settle-hint { font-size: 13px; color: #334155; }
</style>
