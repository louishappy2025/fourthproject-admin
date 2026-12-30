<template>
  <div class="page-container">
    <div class="page-title-bar">
      <div class="page-title-text">
        <h2>收银台订单</h2>
        <span class="page-title-hint">仅收银台撮合成功的代收单</span>
      </div>
      <div class="page-title-bar-actions">
        <ListAutoRefresh v-model:enabled="autoRefreshEnabled" v-model:interval="intervalSeconds" />
        <el-button v-if="canExport" :loading="exporting" @click="onExport">导出 Excel</el-button>
        <el-button type="primary" :icon="Refresh" @click="loadData()">刷新</el-button>
      </div>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="平台订单号">
        <el-input v-model="query.platformOrderNo" placeholder="请输入" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="商户订单号">
        <el-input v-model="query.merchantOrderNo" placeholder="请输入" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="代付订单号">
        <el-input v-model="query.withdrawOrderNo" placeholder="请输入" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 130px">
          <el-option label="已撮合-待付款" value="matched" />
          <el-option label="待审核" value="pending_review" />
          <el-option label="异常" value="abnormal" />
          <el-option label="成功" value="success" />
          <el-option label="失败" value="failed" />
          <el-option label="已过期" value="expired" />
          <el-option label="已取消" value="cancelled" />
          <el-option label="已冲正" value="reversed" />
        </el-select>
      </el-form-item>
      <el-form-item label="成功方式">
        <el-select v-model="query.successSource" placeholder="全部" clearable style="width: 180px">
          <el-option-group label="大类">
            <el-option label="回单完成" value="receipt" />
            <el-option label="凭证完成" value="proof" />
          </el-option-group>
          <el-option-group label="具体方式">
            <el-option v-for="item in SUCCESS_SOURCE_OPTIONS" :key="item.value" :label="item.label" :value="item.value" />
          </el-option-group>
        </el-select>
      </el-form-item>
      <el-form-item label="是否测试">
        <el-select v-model="query.isTest" placeholder="全部" clearable style="width: 100px">
          <el-option label="正式" :value="0" />
          <el-option label="测试" :value="1" />
        </el-select>
      </el-form-item>
      <el-form-item label="金额区间">
        <el-input v-model.number="query.amountMin" placeholder="最小" style="width: 100px" />
        <span class="range-sep">-</span>
        <el-input v-model.number="query.amountMax" placeholder="最大" style="width: 100px" />
      </el-form-item>
      <el-form-item label="创建时间">
        <el-date-picker
          v-model="dateRange"
          type="datetimerange"
          :shortcuts="dateRangeShortcuts"
          :default-time="defaultDateRangeTime"
          :format="dateTimeDisplayFormat"
          range-separator="至"
          start-placeholder="开始"
          end-placeholder="结束"
          :value-format="dateTimeValueFormat"
          style="width: 420px"
        />
      </el-form-item>
      <el-form-item label="完成时间">
        <el-date-picker
          v-model="finishedDateRange"
          type="datetimerange"
          :shortcuts="dateRangeShortcuts"
          :default-time="defaultDateRangeTime"
          :format="dateTimeDisplayFormat"
          range-separator="至"
          start-placeholder="开始"
          end-placeholder="结束"
          :value-format="dateTimeValueFormat"
          style="width: 420px"
        />
      </el-form-item>
      <el-form-item label="商户">
        <el-select v-model="query.merchantId" placeholder="全部" clearable filterable style="width: 160px">
          <el-option v-for="m in merchantOptions" :key="m.id" :label="m.merchantName" :value="m.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="产品">
        <el-select v-model="query.productId" placeholder="全部" clearable filterable style="width: 140px">
          <el-option v-for="p in productOptions" :key="p.id" :label="p.productName" :value="p.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="代理">
        <el-select v-model="query.agentId" placeholder="全部" clearable filterable style="width: 160px">
          <el-option v-for="a in agentOptions" :key="a.id" :label="a.account" :value="a.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="会员 ID">
        <el-input v-model="query.payerUserName" placeholder="精确匹配" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="付款人">
        <el-input v-model="query.payerRealName" placeholder="模糊搜索" clearable style="width: 140px" />
      </el-form-item>
      <el-form-item label="收款人">
        <el-input v-model="query.withdrawAccountName" placeholder="模糊搜索" clearable style="width: 140px" />
      </el-form-item>
      <el-form-item label="代付来源">
        <el-select v-model="query.withdrawTenantId" placeholder="全部" clearable filterable style="width: 160px">
          <el-option v-for="item in sourceOptions" :key="item.id" :label="item.label" :value="item.id" />
        </el-select>
      </el-form-item>
    </SearchBar>

    <div v-if="query.scam" class="scam-filter-bar">
      <el-tag closable type="danger" @close="clearScamFilter">仅看骗单</el-tag>
    </div>

    <div v-loading="statsLoading" class="order-stats order-stats--cols-6">
      <div
        v-for="card in statCards"
        :key="card.key"
        class="order-stat-card"
        :class="`order-stat-card--${card.key}`"
      >
        <div class="order-stat-title">{{ card.title }}</div>
        <div class="order-stat-metrics">
          <span><strong>{{ card.group.count }}</strong> 笔</span>
          <span>金额 <em class="amount-text">{{ formatMoney(card.group.totalAmount) }}</em></span>
          <span>手续费 <em class="fee-text">{{ formatMoney(card.group.totalFee) }}</em></span>
          <span v-if="card.key === 'success'">平均速度 <em>{{ formatAvgSuccessSeconds(stats.avgSuccessSeconds) }}</em></span>
          <span v-if="card.key === 'failed'">拉空单 <em>{{ stats.failedNoMatch?.count ?? 0 }}</em> 笔</span>
        </div>
      </div>
      <div class="order-stat-card order-stat-card--successBreakdown">
        <div class="order-stat-title">成功构成</div>
        <div class="order-stat-metrics">
          <span class="scam-filter-link" @click="filterScamOrders()">
            骗单 <em>{{ stats.scam?.count ?? 0 }}</em> 笔（按下单时间）
            <el-tooltip placement="top" :show-after="200">
              <template #content>
                <div class="scam-help-tip">按订单下单时间统计：被点『骗子』/『拉黑付款方』的订单，及点『骗子』时被一并关闭的订单（同一付款方的其它成功订单不算）。今天点『骗子』标记的往日订单，算在下单那天。</div>
              </template>
              <el-icon class="scam-help-icon" @click.stop><QuestionFilled /></el-icon>
            </el-tooltip>
            ，骗单率 {{ formatScamRate(stats.scamRate) }}
          </span>
          <span class="scam-filter-link" @click="filterScamLossOrders()">损失 <em class="amount-text">{{ formatMoney(stats.scamLoss?.totalAmount ?? 0) }}</em> / {{ stats.scamLoss?.count ?? 0 }} 笔</span>
          <span>回单完成 <em>{{ stats.successReceipt?.count ?? 0 }}</em> 笔（{{ formatScamRate(stats.successReceiptRate) }}）</span>
          <span>凭证完成 <em>{{ stats.successProof?.count ?? 0 }}</em> 笔（{{ formatScamRate(stats.successProofRate) }}）</span>
          <el-tooltip placement="bottom" :show-after="200">
            <template #content>
              <div class="success-source-tip">
                <div v-for="item in successSourceStats" :key="item.successSource">
                  {{ item.name }} {{ item.count }} 笔（{{ formatScamRate(item.rate) }}）
                </div>
              </div>
            </template>
            <span class="success-source-more">成功方式明细</span>
          </el-tooltip>
        </div>
      </div>
    </div>

    <div class="table-card">
      <PageTable
        :data="list"
        :total="total"
        :loading="loading"
        :page="query.pageNumber"
        :size="query.pageSize"
        @page-change="onPageChange"
      >
        <el-table-column label="时间" min-width="190">
          <template #default="{ row }">
            <div class="time-col">
              <span class="time-item"><span class="time-label">创建</span>{{ row.createdAt }}</span>
              <span v-if="row.matchExpireAt" class="time-item"><span class="time-label">超时</span>{{ row.matchExpireAt }}</span>
              <span v-if="matchRemainLabel(row)" class="time-item time-remain"><span class="time-label">剩余</span>{{ matchRemainLabel(row) }}</span>
              <span v-if="row.finishedAt" class="time-item"><span class="time-label">完成</span>{{ row.finishedAt }}</span>
              <span v-if="row.callbackAt" class="time-item"><span class="time-label">回调</span>{{ row.callbackAt }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="订单号" min-width="240">
          <template #default="{ row }">
            <div class="order-nos cashier-order-nos">
              <span class="order-no-title-row">
                <span class="order-no-platform">{{ row.platformOrderNo }}</span>
                <el-button
                  v-if="row.receiptMailId && canViewReceipt"
                  text
                  type="primary"
                  class="receipt-mail-btn"
                  title="查看支付宝回单"
                  @click="openReceipt(row)"
                >
                  <el-icon :size="16"><Message /></el-icon>
                </el-button>
              </span>
              <span class="order-no-sub">商户 {{ row.merchantOrderNo || '-' }}</span>
              <span class="order-no-sub">代付 {{ row.withdrawOrderNo || '-' }}</span>
              <span v-if="withdrawSourceLabel(row)" class="order-no-sub">代付来源 {{ withdrawSourceLabel(row) }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="收款信息" min-width="180">
          <template #default="{ row }">
            <div v-if="isCodeMerchantMatch(row)" class="payee-info cashier-payee">
              <span class="payee-bank">码商：{{ row.codeMerchantAccount || '-' }}{{ row.codeAccountTypeName ? ` · ${row.codeAccountTypeName}` : '' }}</span>
              <span v-if="withdrawPayMethodLabel(row.codeAccountPaymentMethod)" class="payee-bank">{{ withdrawPayMethodLabel(row.codeAccountPaymentMethod) }}</span>
              <span v-if="row.codeAccountName" class="payee-name">{{ row.codeAccountName }}</span>
              <span v-if="row.codeAccountBankName" class="payee-bank">{{ row.codeAccountBankName }}</span>
              <span v-if="row.codeAccountNo" class="payee-account">{{ row.codeAccountNo }}</span>
            </div>
            <div v-else-if="hasPayee(row)" class="payee-info cashier-payee">
              <span v-if="withdrawPayMethodLabel(row.withdrawPaymentMethod)" class="payee-bank">{{ withdrawPayMethodLabel(row.withdrawPaymentMethod) }}</span>
              <span v-if="row.withdrawAccountName" class="payee-name">{{ row.withdrawAccountName }}</span>
              <span v-if="row.withdrawBankName" class="payee-bank">{{ row.withdrawBankName }}</span>
              <span v-if="row.withdrawAccountNo" class="payee-account">{{ row.withdrawAccountNo }}</span>
              <a
                v-if="isHttpLink(row.withdrawSubbranch)"
                class="payee-link"
                :href="row.withdrawSubbranch"
                target="_blank"
                rel="noopener noreferrer"
              >付款码</a>
              <span v-else-if="row.withdrawSubbranch" class="payee-bank">{{ row.withdrawSubbranch }}</span>
              <span v-if="(row.withdrawCashierCancelCount ?? 0) > 0" class="cancel-count">取消撮合 {{ row.withdrawCashierCancelCount }} 次</span>
            </div>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="商户" min-width="168">
          <template #default="{ row }">
            <div class="order-nos status-stack">
              <span class="status-line"><span class="time-label">商户</span>{{ row.merchantName || '-' }}</span>
              <span class="status-line"><span class="time-label">产品</span>{{ row.productName || '-' }}</span>
              <span class="status-line"><span class="time-label">成功</span>{{ row.successSourceName || '-' }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="订单金额" prop="amount" min-width="100" align="right">
          <template #default="{ row }">
            <span class="amount-text">{{ formatCnyYuan(row.amount) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="会员" min-width="220">
          <template #default="{ row }">
            <div class="order-nos">
              <span class="order-no-platform">{{ row.payerUserName || '-' }}</span>
              <span class="order-no-sub">
                付款人
                <PayerNameBlacklistHint
                  :name="row.payerRealName"
                  :flagged="row.payerNameBlacklisted"
                  :user-ids="row.payerNameBlacklistedUserIds"
                />
              </span>
              <div v-if="row.payerStats" class="payer-stats">
                <div :class="{ 'payer-stats-zero': (row.payerStats.totalBuyCount ?? 0) === 0 }">充值次数 {{ row.payerStats.totalBuyCount }}</div>
                <div>近一个月 {{ row.payerStats.monthBuyCount }} / 今日 {{ row.payerStats.todayBuyCount }}</div>
                <div :class="{ 'payer-stats-recent': (row.payerStats.last30MinBuyCount ?? 0) > 0 }">近30分钟 {{ row.payerStats.last30MinBuyCount ?? 0 }} / 近60分钟 {{ row.payerStats.last60MinBuyCount ?? 0 }}</div>
                <div v-if="row.payerStats.maxBuyAmount != null">最高 {{ formatCnyYuan(row.payerStats.maxBuyAmount) }}</div>
                <div v-if="row.payerStats.avgBuyAmount != null">平均 {{ formatCnyYuan(row.payerStats.avgBuyAmount) }}</div>
                <div v-if="row.payerStats.firstSuccessAt">首次成功 {{ formatCashierStatsTime(row.payerStats.firstSuccessAt) }}</div>
              </div>
              <div class="payer-stats">最近3笔回单 <PayerRecentReceipts :uploaded="row.payerRecentReceiptUploaded" :orders="row.payerRecentOrders" /></div>
              <CashierBehaviorHints :hints="row.behaviorHints" compact />
            </div>
          </template>
        </el-table-column>
        <el-table-column label="备注" prop="remark" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="text-muted">{{ row.remark || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" min-width="168">
          <template #default="{ row }">
            <div class="order-nos status-stack">
              <span class="status-line">
                <span class="time-label">订单</span>
                <StatusTag :status="row.status" :status-name="row.statusName" :fail-reason="row.failReason" />
                <el-tag v-if="row.scamMarkedAt" type="danger" size="small">骗单</el-tag>
              </span>
              <span class="status-line">
                <span class="time-label">回调</span>
                <el-tag
                  v-if="row.notifyStatus"
                  :type="row.notifyStatus === 'success' ? 'success' : row.notifyStatus === 'failed' ? 'warning' : 'info'"
                  size="small"
                >{{ row.notifyStatusName || row.notifyStatus }}</el-tag>
                <span v-else class="text-muted">-</span>
              </span>
              <span v-if="row.withdrawOrderStatus" class="status-line">
                <span class="time-label">代付</span>
                <StatusTag :status="row.withdrawOrderStatus" />
              </span>
              <span class="status-line">
                <span class="time-label">撮合</span>
                <el-tag v-if="row.matchStatus" :type="matchStatusTag(row.matchStatus)" size="small">
                  {{ matchStatusLabel(row.matchStatus) }}
                </el-tag>
                <span v-else class="text-muted">-</span>
              </span>
              <span class="status-line">
                <span class="time-label">类型</span>
                <el-tag :type="isPayTestOrder(row.isTest) ? 'warning' : 'success'" size="small">
                  {{ isPayTestOrder(row.isTest) ? '测试' : '正式' }}
                </el-tag>
              </span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="操作" min-width="320" fixed="right" align="center" class-name="cashier-ops-col">
          <template #default="{ row }">
            <div class="table-actions table-actions--cols-3">
              <el-button text type="primary" size="small" @click="viewDetail(row.platformOrderNo)">详情</el-button>
              <el-button
                v-if="row.cashierUrl"
                text
                type="primary"
                size="small"
                @click="copyText(row.cashierUrl)"
              >复制链接</el-button>
              <el-button
                v-if="canMatchReview && canShowPayMatchReview(row)"
                text
                type="primary"
                size="small"
                @click="openMatchReview(row)"
              >审核</el-button>
              <el-button
                v-if="canMatchReview && hasMatchAction(row, 'mark-abnormal')"
                text
                type="warning"
                size="small"
                :loading="abnormalId === row.platformOrderNo"
                @click="handleMarkAbnormal(row)"
              >异常</el-button>
              <el-button
                v-if="canMatchReview && hasMatchAction(row, 'upload-proof')"
                text
                type="primary"
                size="small"
                :loading="uploadingId === row.platformOrderNo"
                @click="handleUploadProof(row)"
              >上传凭证</el-button>
              <el-button
                v-if="canMatchReview && hasMatchAction(row, 'direct-success')"
                text
                type="success"
                size="small"
                :loading="directingId === row.platformOrderNo"
                @click="handleDirectSuccess(row)"
              >强制成功</el-button>
              <el-button
                v-if="canManage && canShowOrderRepair(row.status)"
                text
                type="warning"
                size="small"
                :loading="repairingId === row.platformOrderNo"
                @click="handleRepair(row)"
              >人工补单</el-button>
              <el-button
                v-if="canMatchReview && hasMatchAction(row, 'supplement')"
                text
                type="warning"
                size="small"
                :loading="supplementingId === row.platformOrderNo"
                @click="handleSupplement(row)"
              >补单</el-button>
              <el-button
                v-if="canMatchReview && canShowPayMatchFail(row)"
                text
                type="danger"
                size="small"
                :loading="failingId === row.platformOrderNo"
                @click="handleMatchFail(row)"
              >失败</el-button>
              <el-button
                v-if="canReverse && canShowPayReverse(row)"
                text
                type="danger"
                size="small"
                :loading="reversingId === row.platformOrderNo"
                @click="handleReverse(row.platformOrderNo)"
              >冲正</el-button>
              <el-button
                v-if="canViewRepairLog"
                text
                type="info"
                size="small"
                @click="openRepairLogs(row.platformOrderNo)"
              >补单记录</el-button>
              <el-button
                v-if="canOpLog"
                text
                type="info"
                size="small"
                @click="openOpLogs(row.platformOrderNo)"
              >操作记录</el-button>
              <el-tooltip
                v-if="canShowCashierScammerButton(row, canBlacklist)"
                :disabled="!!cashierScammerPayer(row)"
                content="无付款方 userId"
                placement="top"
              >
                <span class="scammer-action">
                  <el-button
                    text
                    type="danger"
                    size="small"
                    :disabled="cashierScammerButtonDisabled(row)"
                    :loading="blacklistingId === row.platformOrderNo"
                    @click="handleMarkScammer(row)"
                  >{{ cashierScammerButtonLabel(row) }}</el-button>
                  <el-tag v-if="cashierScammerShowBlacklistedTag(row)" type="info" size="small">已拉黑</el-tag>
                </span>
              </el-tooltip>
            </div>
          </template>
        </el-table-column>
      </PageTable>
    </div>
  </div>

  <PayOrderDetail ref="detailDialogRef" @refreshList="loadData" />
  <PayMatchReviewDialog ref="matchReviewRef" @success="loadData" />
  <CashierProofUploadDialog ref="proofUploadRef" />
  <CashierAbnormalReasonDialog ref="abnormalReasonDialogRef" />
  <OrderOpLogsDialog ref="opLogsDialogRef" :fetch-logs="payApi.getOpLogs" />
  <OrderRepairLogsDialog ref="repairLogsDialogRef" order-type="pay" />
  <ReceiptMailPreviewDialog ref="receiptMailRef" />
</template>

<script setup lang="ts">
defineOptions({ name: 'PayCashierOrders' })
import { ref, reactive, watch, onMounted, onActivated, onUnmounted, computed } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { copyText } from '@/utils/clipboard'
import { Message, QuestionFilled, Refresh } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import ListAutoRefresh from '@/components/common/ListAutoRefresh.vue'
import { useListAutoRefresh } from '@/composables/useListAutoRefresh'
import StatusTag from './components/StatusTag.vue'
import PayOrderDetail from './PayOrderDetail.vue'
import PayMatchReviewDialog from '@/components/order/PayMatchReviewDialog.vue'
import PayerRecentReceipts from '@/components/order/PayerRecentReceipts.vue'
import PayerNameBlacklistHint from '@/components/order/PayerNameBlacklistHint.vue'
import CashierBehaviorHints from '@/components/order/CashierBehaviorHints.vue'
import CashierProofUploadDialog from '@/components/order/CashierProofUploadDialog.vue'
import CashierAbnormalReasonDialog from '@/components/order/CashierAbnormalReasonDialog.vue'
import OrderOpLogsDialog from '@/components/order/OrderOpLogsDialog.vue'
import OrderRepairLogsDialog from '@/components/order/OrderRepairLogsDialog.vue'
import ReceiptMailPreviewDialog from '@/components/order/ReceiptMailPreviewDialog.vue'
import { payApi } from '@/api/pay'
import { blacklistCashierPayer, canShowCashierScammerButton, cashierScammerButtonDisabled, cashierScammerButtonLabel, cashierScammerPayer, cashierScammerShouldMarkClicked, cashierScammerShowBlacklistedTag, confirmCashierPayerBlacklist } from '@/utils/cashierPayerBlacklist'
import { payProductApi } from '@/api/product'
import { payMerchantApi } from '@/api/merchant'
import { agentApi } from '@/api/system'
import { useAuthStore } from '@/stores/auth'
import type { CashierOrderStats, CashierOrderStatsQuery, PayOrder, PayOrderQuery, MerchantOption, AgentOption, ProductOption } from '@/types'
import { dateTimeValueFormat, dateTimeDisplayFormat, normalizeRangeStart, normalizeRangeEnd, dateRangeShortcuts, defaultDateRangeTime, todayDateRange } from '@/utils/date'
import {
  canShowPayMatchReview,
  canShowPayMatchFail,
  hasMatchAction,
  isCodeMerchantMatch,
  directSuccessConfirmText,
  matchFailConfirmText,
  supplementConfirmText,
  formatCashierStatsTime,
  canShowPayReverse,
  formatAvgSuccessSeconds,
  formatScamRate,
  isPayTestOrder,
  isOrderConcurrentConflict,
  axiosErrorMessage,
  canShowOrderRepair,
  confirmOrderRepair,
  isHttpLink,
  matchStatusLabel,
  withdrawSourceLabel,
  sourceSystemLabel,
  confirmPayReverseDeductMerchant,
} from '@/utils/order'
import { withdrawPayMethodLabel } from '@/utils/product'
import { formatBackendCny, formatCnyYuan } from '@/utils/amountFormat'
import { withMoney } from '@/utils/settlement'
import { parseCstMs } from '@/utils/serverClock'

const authStore = useAuthStore()
const canOperateOrders = computed(() => !authStore.isSuperAdmin)
const canMatchReview = computed(() => canOperateOrders.value && authStore.hasPermission('pay.order.match_review'))
const canReverse = computed(() => canOperateOrders.value && authStore.hasPermission('pay.order.reverse'))
const canOpLog = computed(() => authStore.hasPermission('pay.order.op_log'))
const canManage = computed(() => canOperateOrders.value && authStore.hasPermission('pay.order.manage'))
const canViewRepairLog = computed(() => authStore.hasPermission('pay.order.view'))
const canExport = computed(() => authStore.hasPermission('pay.order.export'))
const canViewReceipt = computed(() => authStore.hasPermission('cashier.receipt_mail.view'))
const canBlacklist = computed(() => canOperateOrders.value && authStore.hasPermission('cashier.blacklist.manage'))
const exporting = ref(false)

const detailDialogRef = ref<InstanceType<typeof PayOrderDetail> | null>(null)
const matchReviewRef = ref<InstanceType<typeof PayMatchReviewDialog> | null>(null)
const proofUploadRef = ref<InstanceType<typeof CashierProofUploadDialog> | null>(null)
const abnormalReasonDialogRef = ref<InstanceType<typeof CashierAbnormalReasonDialog> | null>(null)
const opLogsDialogRef = ref<InstanceType<typeof OrderOpLogsDialog> | null>(null)
const repairLogsDialogRef = ref<InstanceType<typeof OrderRepairLogsDialog> | null>(null)
const receiptMailRef = ref<InstanceType<typeof ReceiptMailPreviewDialog> | null>(null)
const repairingId = ref<string | null>(null)
const reversingId = ref<string | null>(null)
const failingId = ref<string | null>(null)
const uploadingId = ref<string | null>(null)
const abnormalId = ref<string | null>(null)
const directingId = ref<string | null>(null)
const supplementingId = ref<string | null>(null)
const blacklistingId = ref<string | null>(null)

const EMPTY_GROUP = { count: 0, totalAmount: 0, totalFee: 0 }
const EMPTY_STATS: CashierOrderStats = {
  matched: { ...EMPTY_GROUP },
  pendingReview: { ...EMPTY_GROUP },
  abnormal: { ...EMPTY_GROUP },
  success: { ...EMPTY_GROUP },
  failed: { ...EMPTY_GROUP },
  failedNoMatch: { ...EMPTY_GROUP },
}

const list = ref<PayOrder[]>([])
const total = ref(0)
const loading = ref(false)
const statsLoading = ref(false)
const stats = ref<CashierOrderStats>({ ...EMPTY_STATS })
const initialCreatedRange = todayDateRange()
const dateRange = ref<[string, string] | null>(initialCreatedRange)
const finishedDateRange = ref<[string, string] | null>(null)
const merchantOptions = ref<MerchantOption[]>([])
const productOptions = ref<ProductOption[]>([])
const agentOptions = ref<AgentOption[]>([])
const sourceOptions = ref<{ id: number; label: string }[]>([])

const SUCCESS_SOURCE_OPTIONS = [
  { value: 'receipt_auto', label: '回单自动通过' },
  { value: 'receipt_manual', label: '回单核对后人工通过' },
  { value: 'proof_ai', label: '凭证 AI 自动通过' },
  { value: 'proof_manual', label: '凭证人工审核通过' },
  { value: 'forced', label: '强制成功 / 补单' },
  { value: 'code_confirm', label: '码商确认收款' },
]

const statCards = computed(() => [
  { key: 'matched', title: '待付款', group: stats.value.matched ?? EMPTY_GROUP },
  { key: 'pendingReview', title: '待审核', group: stats.value.pendingReview ?? EMPTY_GROUP },
  { key: 'abnormal', title: '审核异常', group: stats.value.abnormal ?? EMPTY_GROUP },
  { key: 'success', title: '收款成功', group: stats.value.success ?? EMPTY_GROUP },
  { key: 'failed', title: '收款失败', group: stats.value.failed ?? EMPTY_GROUP },
])

const successSourceStats = computed(() => {
  const rows = stats.value.successBySource
  if (rows?.length) return rows
  return SUCCESS_SOURCE_OPTIONS.map(item => ({
    successSource: item.value,
    name: item.label,
    group: '',
    count: 0,
    totalAmount: 0,
    totalFee: 0,
    rate: 0,
  }))
})

function formatMoney(n: number) {
  return withMoney(formatBackendCny(Number(n ?? 0)))
}

function buildStatsParams(): CashierOrderStatsQuery {
  const { pageNumber: _page, pageSize: _size, ...filters } = query
  return { ...filters }
}

const query = reactive<PayOrderQuery>({
  pageNumber: 1,
  pageSize: 20,
  platformOrderNo: '',
  merchantOrderNo: '',
  status: '',
  isTest: undefined,
  amountMin: undefined,
  amountMax: undefined,
  payerUserName: '',
  payerRealName: '',
  withdrawOrderNo: '',
  withdrawAccountName: '',
  withdrawTenantId: undefined,
  successSource: undefined,
  scam: undefined,
  startAt: normalizeRangeStart(initialCreatedRange[0]),
  endAt: normalizeRangeEnd(initialCreatedRange[1]),
  finishedStartAt: undefined,
  finishedEndAt: undefined,
})

watch(dateRange, (v) => {
  query.startAt = normalizeRangeStart(v?.[0])
  query.endAt = normalizeRangeEnd(v?.[1])
})

watch(finishedDateRange, (v) => {
  query.finishedStartAt = normalizeRangeStart(v?.[0])
  query.finishedEndAt = normalizeRangeEnd(v?.[1])
})

async function loadData(opts?: { silent?: boolean }) {
  const silent = !!opts?.silent
  if (!silent) {
    loading.value = true
    statsLoading.value = true
  }
  try {
    const [res, s] = await Promise.all([
      payApi.getCashierOrders(query, silent),
      payApi.getCashierOrdersStats(buildStatsParams(), silent),
    ])
    list.value = res.records
    total.value = res.totalRow
    stats.value = s
  } finally {
    if (!silent) {
      loading.value = false
      statsLoading.value = false
    }
  }
}

const { enabled: autoRefreshEnabled, intervalSeconds } = useListAutoRefresh(
  'pay-cashier-order-list-auto-refresh',
  () => loadData({ silent: true }),
)

async function onExport() {
  exporting.value = true
  try {
    await payApi.exportCashierOrders(query)
  } finally {
    exporting.value = false
  }
}

function onSearch() {
  query.pageNumber = 1
  loadData()
}

function onReset() {
  const today = todayDateRange()
  Object.assign(query, {
    pageNumber: 1,
    pageSize: 20,
    platformOrderNo: '',
    merchantOrderNo: '',
    status: '',
    isTest: undefined,
    amountMin: undefined,
    amountMax: undefined,
    merchantId: undefined,
    productId: undefined,
    agentId: undefined,
    payerUserName: '',
    payerRealName: '',
    withdrawOrderNo: '',
    withdrawAccountName: '',
    withdrawTenantId: undefined,
    successSource: undefined,
    scam: undefined,
    startAt: normalizeRangeStart(today[0]),
    endAt: normalizeRangeEnd(today[1]),
    finishedStartAt: undefined,
    finishedEndAt: undefined,
  })
  dateRange.value = today
  finishedDateRange.value = null
  loadData()
}

function onPageChange(page: number, size: number) {
  query.pageNumber = page
  query.pageSize = size
  loadData()
}

function filterScamOrders() {
  query.scam = true
  query.pageNumber = 1
  loadData()
}

function filterScamLossOrders() {
  query.scam = true
  query.status = 'success'
  query.pageNumber = 1
  loadData()
}

function clearScamFilter() {
  query.scam = undefined
  query.pageNumber = 1
  loadData()
}

const route = useRoute()
let cashierListReady = false

function routeQueryValue(value: unknown) {
  return Array.isArray(value) ? value[0] : value
}

function applyRouteQuery() {
  const scam = routeQueryValue(route.query.scam)
  const payerUserName = routeQueryValue(route.query.payerUserName)
  const merchantIdRaw = routeQueryValue(route.query.merchantId)
  let changed = false
  if (scam === 'true' || scam === '1') {
    query.scam = true
    changed = true
  }
  if (typeof payerUserName === 'string' && payerUserName.trim()) {
    query.payerUserName = payerUserName.trim()
    changed = true
  }
  const merchantId = Number(merchantIdRaw)
  if (Number.isFinite(merchantId) && merchantId > 0) {
    query.merchantId = merchantId
    changed = true
  }
  if (changed && (scam === 'true' || scam === '1') && !route.query.startAt && !route.query.endAt) {
    dateRange.value = null
    query.startAt = undefined
    query.endAt = undefined
  }
  if (changed) query.pageNumber = 1
  return changed
}

function openReceipt(row: PayOrder) {
  if (!row.receiptMailId) return
  receiptMailRef.value?.open(row.receiptMailId, row.platformOrderNo)
}

function viewDetail(platformOrderNo: string) {
  detailDialogRef.value?.open(platformOrderNo, { cashier: true })
}

function markPayerBlacklisted(row: PayOrder, cancelledOrderNos?: string[] | null) {
  const payer = cashierScammerPayer(row)
  if (!payer) return
  const markedAt = new Date().toISOString()
  const cancelled = new Set((cancelledOrderNos || []).map(item => item.trim()).filter(Boolean))
  for (const item of list.value) {
    if (cashierScammerPayer(item) !== payer || item.merchantId !== row.merchantId) continue
    item.payerBlacklisted = true
    if (item.platformOrderNo === row.platformOrderNo) {
      if (cashierScammerShouldMarkClicked(row, cancelledOrderNos)) {
        item.scamMarkedAt = item.scamMarkedAt || markedAt
      }
      continue
    }
    if (cancelled.has(item.platformOrderNo)) {
      item.scamMarkedAt = item.scamMarkedAt || markedAt
    }
  }
}

async function handleMarkScammer(row: PayOrder) {
  if (cashierScammerButtonDisabled(row) || blacklistingId.value) return
  if (!(await confirmCashierPayerBlacklist(row))) return
  blacklistingId.value = row.platformOrderNo
  try {
    const closed = await blacklistCashierPayer(row)
    if (closed) {
      markPayerBlacklisted(row, closed.cancelled)
      loadData()
    }
  } finally {
    blacklistingId.value = null
  }
}

function openOpLogs(platformOrderNo: string) {
  opLogsDialogRef.value?.open(platformOrderNo)
}

function openRepairLogs(platformOrderNo: string) {
  repairLogsDialogRef.value?.open(platformOrderNo)
}

async function handleRepair(row: PayOrder) {
  repairingId.value = row.platformOrderNo
  try {
    if (await confirmOrderRepair('pay', row.platformOrderNo)) loadData()
  } finally {
    repairingId.value = null
  }
}

function hasPayee(row: PayOrder) {
  return !!(
    row.withdrawAccountName?.trim()
    || row.withdrawBankName?.trim()
    || row.withdrawAccountNo?.trim()
    || row.withdrawSubbranch?.trim()
    || row.withdrawPaymentMethod?.trim()
    || (row.withdrawCashierCancelCount ?? 0) > 0
  )
}

function openMatchReview(row: PayOrder) {
  matchReviewRef.value?.open(row.platformOrderNo, row.payerStats)
}

async function handleMarkAbnormal(row: PayOrder) {
  if (!hasMatchAction(row, 'mark-abnormal')) return
  const input = await abnormalReasonDialogRef.value?.prompt(row.matchAbnormalRemark || '', !!row.matchAbnormalShowReceipt, !!row.matchAbnormalForbidUpload)
  const remark = input?.remark.trim() ?? ''
  if (!remark) return
  abnormalId.value = row.platformOrderNo
  try {
    await payApi.matchAbnormal(row.platformOrderNo, remark, row.status, input?.showReceiptUpload, input?.note, input?.forbidMemberUpload)
    ElMessage.success('已标记异常')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
  } finally {
    abnormalId.value = null
  }
}

async function handleUploadProof(row: PayOrder) {
  if (!hasMatchAction(row, 'upload-proof')) return
  const files = await proofUploadRef.value?.prompt()
  if (!files?.length) return
  uploadingId.value = row.platformOrderNo
  try {
    await payApi.matchUploadProof(row.platformOrderNo, files, row.status)
    ElMessage.success('凭证已上传，订单进入待审核')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err) && !axiosErrorMessage(err).includes('凭证保存失败')) loadData()
  } finally {
    uploadingId.value = null
  }
}

async function handleDirectSuccess(row: PayOrder) {
  if (!hasMatchAction(row, 'direct-success')) return
  try {
    await ElMessageBox.confirm(
      directSuccessConfirmText(row),
      '强制成功',
      { type: 'warning', confirmButtonText: '确认成功', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  directingId.value = row.platformOrderNo
  try {
    await payApi.matchDirectSuccess(row.platformOrderNo, row.status)
    ElMessage.success('已强制标记成功')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
  } finally {
    directingId.value = null
  }
}

async function handleSupplement(row: PayOrder) {
  if (!hasMatchAction(row, 'supplement')) return
  try {
    await ElMessageBox.confirm(
      supplementConfirmText(row),
      '补单',
      { type: 'warning', confirmButtonText: '确认补单', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  supplementingId.value = row.platformOrderNo
  try {
    await payApi.supplement(row.platformOrderNo, row.status)
    ElMessage.success('补单成功')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err) || axiosErrorMessage(err).includes('并发冲突')) loadData()
  } finally {
    supplementingId.value = null
  }
}

async function handleMatchFail(row: PayOrder) {
  if (!canShowPayMatchFail(row)) return
  let reason = ''
  try {
    const { value } = await ElMessageBox.prompt(
      matchFailConfirmText(row),
      '强制失败',
      {
        inputPlaceholder: '请填写失败原因',
        inputValidator: (v) => (v?.trim() ? true : '请填写失败原因'),
        confirmButtonText: '确认失败',
        cancelButtonText: '取消',
        type: 'warning',
      },
    )
    reason = String(value ?? '').trim()
  } catch {
    return
  }
  if (!reason) return
  failingId.value = row.platformOrderNo
  try {
    await payApi.matchFail(row.platformOrderNo, reason, row.status)
    ElMessage.success('已标记失败')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
  } finally {
    failingId.value = null
  }
}

function matchStatusTag(status: string): 'success' | 'warning' | 'danger' | 'info' {
  if (status === 'success') return 'success'
  if (status === 'proof_submitted') return 'warning'
  if (status === 'failed') return 'danger'
  return 'info'
}

function expectedStatusOf(platformOrderNo: string) {
  return list.value.find(o => o.platformOrderNo === platformOrderNo)?.status
}

async function handleReverse(platformOrderNo: string) {
  const row = list.value.find(o => o.platformOrderNo === platformOrderNo)
  if (row && isPayTestOrder(row.isTest)) {
    ElMessage.warning('测试订单无需冲正')
    return
  }
  const deductMerchantBalance = await confirmPayReverseDeductMerchant()
  if (deductMerchantBalance == null) return
  reversingId.value = platformOrderNo
  try {
    await payApi.reverse(platformOrderNo, expectedStatusOf(platformOrderNo), deductMerchantBalance)
    ElMessage.success('冲正成功')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
    else ElMessage.error('冲正失败，请稍后重试')
  } finally {
    reversingId.value = null
  }
}

async function loadOptions() {
  const opts = { includeDisabled: true }
  const results = await Promise.allSettled([
    payMerchantApi.getOptions(opts),
    payProductApi.getOptions(opts),
    agentApi.getOptions(opts),
    payApi.listWithdrawSourceTenants(),
  ])
  if (results[0].status === 'fulfilled') merchantOptions.value = (results[0].value as MerchantOption[]) || []
  if (results[1].status === 'fulfilled') productOptions.value = (results[1].value as ProductOption[]) || []
  if (results[2].status === 'fulfilled') agentOptions.value = (results[2].value as AgentOption[]) || []
  if (results[3].status === 'fulfilled') {
    sourceOptions.value = (results[3].value || [])
      .map(item => ({
        id: item.id,
        label: sourceSystemLabel(item.id, item.tenantName, authStore.tenantId),
      }))
      .filter(item => item.label)
  }
}

const nowMs = ref(Date.now())
let remainTimer: ReturnType<typeof setInterval> | null = null

/** 待付款且未到撮合超时时间时，按秒展示剩余时间 */
function matchRemainLabel(row: PayOrder): string | null {
  if (row.status !== 'matched' || !row.matchExpireAt) return null
  const end = parseCstMs(row.matchExpireAt)
  if (end == null) return null
  const remainMs = end - nowMs.value
  if (remainMs <= 0) return null
  const total = Math.ceil(remainMs / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const p = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${p(h)}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`
}

onMounted(() => {
  remainTimer = setInterval(() => { nowMs.value = Date.now() }, 1000)
  applyRouteQuery()
  loadData()
  loadOptions()
  cashierListReady = true
})

onActivated(() => {
  if (!cashierListReady) return
  if (applyRouteQuery()) loadData()
})

onUnmounted(() => {
  if (remainTimer) clearInterval(remainTimer)
})
</script>

<style scoped>
.page-title-text {
  display: flex;
  align-items: baseline;
  gap: 12px;
  min-width: 0;
}

.page-title-hint {
  font-size: 13px;
  font-weight: 500;
  color: #334155;
}

.range-sep {
  padding: 0 6px;
  color: #334155;
}

.amount-text {
  color: #60a5fa;
  font-weight: 600;
}

.text-muted {
  color: #334155;
}

.payer-stats {
  font-size: 12px;
  line-height: 1.45;
  color: #1e293b;
}
.payer-stats-recent { color: #b45309; font-weight: 650; }
.payer-stats-zero { color: #dc2626; font-weight: 650; }

.time-remain {
  color: #dc2626;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.scam-filter-bar {
  margin: -4px 0 12px;
}

.scam-filter-link {
  cursor: pointer;
}

.scam-help-icon {
  margin-left: 2px;
  color: #94a3b8;
  vertical-align: middle;
}

.scam-help-tip {
  max-width: 280px;
  line-height: 1.5;
}

.success-source-more {
  color: #2563eb;
  cursor: default;
}

.success-source-tip {
  display: flex;
  flex-direction: column;
  gap: 4px;
  line-height: 1.45;
}

.status-line {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}

.receipt-mail-btn {
  height: 22px;
  padding: 0;
}

.cashier-order-nos .order-no-platform,
.order-no-sub :deep(.payer-name-blacklist) {
  display: inline-flex;
  vertical-align: top;
}
.cashier-order-nos .order-no-sub,
.cashier-payee .payee-name,
.cashier-payee .payee-bank,
.cashier-payee .payee-account {
  color: #1e293b;
}

:deep(td.cashier-ops-col) {
  height: auto !important;
}

:deep(td.cashier-ops-col .cell) {
  display: flex;
  align-items: center;
  justify-content: center;
  height: auto;
  min-height: 52px;
  padding: 8px 8px;
  overflow: visible;
  white-space: normal;
}

.scammer-action {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
</style>
