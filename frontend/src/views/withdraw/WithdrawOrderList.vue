<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>代付订单</h2>
      <div class="page-title-bar-actions">
        <ListAutoRefresh v-model:enabled="autoRefreshEnabled" v-model:interval="intervalSeconds" />
        <el-button
          v-if="canForward"
          :disabled="!batchSelected.length || batchSubmitting"
          @click="openBatchForward"
        >批量转发{{ batchSelected.length ? `（${batchSelected.length}）` : '' }}</el-button>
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
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 130px">
          <el-option label="已创建" value="created" />
          <el-option label="待回调" value="waiting_callback" />
          <el-option label="转发失败" value="forward_failed" />
          <el-option label="已撮合-待放款" value="matched" />
          <el-option label="成功" value="success" />
          <el-option label="失败" value="failed" />
          <el-option label="已过期" value="expired" />
          <el-option label="已撤销" value="cancelled" />
          <el-option label="已冲正" value="reversed" />
        </el-select>
      </el-form-item>
      <el-form-item label="冲正过滤">
        <el-select v-model="query.isReversed" placeholder="全部" clearable style="width: 120px">
          <el-option label="仅冲正" :value="true" />
          <el-option label="排除冲正" :value="false" />
        </el-select>
      </el-form-item>
      <el-form-item label="拆单过滤">
        <el-select v-model="query.isSplitParent" placeholder="全部" clearable style="width: 160px">
          <el-option label="存在子单的父单" :value="true" />
        </el-select>
      </el-form-item>
      <el-form-item label="共享给">
        <el-select v-model="query.sharedToTenantId" placeholder="全部" clearable filterable style="width: 160px">
          <el-option v-for="item in sharedToOptions" :key="item.id" :label="item.label" :value="item.id" />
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
        <el-date-picker v-model="dateRange" type="datetimerange" :shortcuts="dateRangeShortcuts" :default-time="defaultDateRangeTime" :format="dateTimeDisplayFormat" range-separator="至" start-placeholder="开始" end-placeholder="结束" :value-format="dateTimeValueFormat" style="width: 420px" />
      </el-form-item>
      <el-form-item label="完成时间">
        <el-date-picker v-model="finishedDateRange" type="datetimerange" :shortcuts="dateRangeShortcuts" :default-time="defaultDateRangeTime" :format="dateTimeDisplayFormat" range-separator="至" start-placeholder="开始" end-placeholder="结束" :value-format="dateTimeValueFormat" style="width: 420px" />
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
      <el-form-item label="供应商">
        <el-select v-model="query.supplierId" placeholder="全部" clearable filterable style="width: 140px">
          <el-option v-for="s in supplierOptions" :key="s.id" :label="s.supplierName" :value="s.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="通道">
        <el-select v-model="query.channelId" placeholder="全部" clearable filterable style="width: 140px">
          <el-option v-for="c in channelOptions" :key="c.id" :label="c.channelName" :value="c.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="代理">
        <el-select v-model="query.agentId" placeholder="全部" clearable filterable style="width: 140px">
          <el-option v-for="a in agentOptions" :key="a.id" :label="a.account" :value="a.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="三方订单号">
        <el-input v-model="query.supplierOrderNo" placeholder="精确匹配" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="父单号">
        <el-input v-model="query.parentOrderNo" placeholder="精确匹配" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="通知状态">
        <el-select v-model="query.notifyStatus" placeholder="全部" clearable style="width: 110px">
          <el-option label="待通知" value="pending" />
          <el-option label="已通知" value="success" />
          <el-option label="通知失败" value="failed" />
        </el-select>
      </el-form-item>
      <el-form-item label="收款账号">
        <el-input v-model="query.accountNo" placeholder="模糊搜索" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="收款人">
        <el-input v-model="query.accountName" placeholder="模糊搜索" clearable style="width: 140px" />
      </el-form-item>
      <el-form-item label="收款银行">
        <el-input v-model="query.bankName" placeholder="模糊搜索" clearable style="width: 140px" />
      </el-form-item>
    </SearchBar>
    <p v-if="query.supplierId || query.channelId" class="filter-hint">
      按供应商或通道筛选时，不含尚未出款的已创建订单、收银台撮合中的订单，以及拆单父单。
    </p>

    <div v-loading="statsLoading" class="order-stats order-stats--cols-5">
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
        </div>
      </div>
    </div>
    <p class="order-stats-hint">待出款含已提交支付平台和收银台撮合中的订单；出款失败含失败、过期、取消和冲正。拆单父单不计入，只统计子单。</p>

    <div class="table-card">
      <PageTable
        ref="orderTableRef"
        class="table-op-grid-table"
        row-key="platformOrderNo"
        :data="list"
        :total="total"
        :loading="loading"
        :page="query.pageNumber"
        :size="query.pageSize"
        @page-change="onPageChange"
        @selection-change="onBatchSelection"
      >
        <el-table-column v-if="canForward" type="selection" width="42" reserve-selection :selectable="canBatchSelect" />
        <el-table-column label="订单号" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">
            <div class="order-nos">
              <div class="order-no-title-row">
                <span class="order-no-platform">{{ row.platformOrderNo }}</span>
                <el-tag v-if="row.parentOrderNo" size="small" type="warning" style="margin-left:4px;flex-shrink:0">子单</el-tag>
              </div>
              <span v-if="!row.parentOrderNo" class="order-no-sub">商户：{{ row.merchantOrderNo }}</span>
              <span v-if="row.supplierOrderNo" class="order-no-sub">三方：{{ row.supplierOrderNo }}</span>
              <span v-if="row.parentOrderNo" class="order-no-sub">父单：{{ row.parentOrderNo }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="供应商/通道" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">
            <div class="supplier-channel">
              <span class="sc-supplier">{{ row.supplierName || '-' }}</span>
              <span v-if="row.channelName" class="sc-channel">{{ row.channelName }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="商户" prop="merchantName" min-width="100" show-overflow-tooltip />
        <el-table-column label="收款信息" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">
            <div class="payee-info">
              <span class="payee-name">{{ row.accountName || '-' }}</span>
              <span class="payee-bank">{{ row.bankName || '-' }}</span>
              <span class="payee-account">{{ row.accountNo || '-' }}</span>
              <span v-if="(row.cashierCancelCount ?? 0) > 0" class="cancel-count">取消撮合 {{ row.cashierCancelCount }} 次</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="金额" prop="amount" width="88" align="right">
          <template #default="{ row }">
            <span class="amount-text">{{ formatCnyYuan(row.amount) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="手续费" prop="fee" width="80" align="right">
          <template #default="{ row }">
            <span v-if="row.fee != null" class="fee-text">{{ formatCnyYuan(row.fee) }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="平台收益" prop="income" width="88" align="right">
          <template #default="{ row }">
            <span v-if="row.income != null" class="income-text">{{ formatCnyYuan(row.income) }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" prop="status" min-width="120" align="center" class-name="order-status-col">
          <template #default="{ row }">
            <div class="status-with-pause">
              <StatusTag :status="row.status" :status-name="row.statusName" :fail-reason="row.failReason" :split-summary="row.splitSummary" />
              <span v-if="row.matchPaused" class="match-paused">撮合与转发已暂停</span>
              <el-tooltip v-if="isUpstreamResultUnknown(row.failReason)" :content="upstreamResultUnknownText(row.failReason)" placement="top">
                <span class="result-unknown">结果未知</span>
              </el-tooltip>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="通知状态" prop="notifyStatus" width="88" align="center">
          <template #default="{ row }">
            <el-tag
              v-if="row.notifyStatus"
              :type="row.notifyStatus === 'success' ? 'success' : row.notifyStatus === 'failed' ? 'warning' : 'info'"
              size="small"
            >{{ row.notifyStatusName || row.notifyStatus }}</el-tag>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="类型" width="64" align="center">
          <template #default="{ row }">
            <el-tag :type="row.isTest ? 'warning' : 'success'" size="small">{{ row.isTest ? '测试' : '正式' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="备注" prop="remark" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="text-muted">{{ row.remark || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="时间" min-width="172" show-overflow-tooltip>
          <template #default="{ row }">
            <div class="time-col">
              <span class="time-item"><span class="time-label">创建</span>{{ row.createdAt }}</span>
              <span v-if="row.forwardedAt" class="time-item"><span class="time-label">处理</span>{{ row.forwardedAt }}</span>
              <span v-if="row.finishedAt" class="time-item"><span class="time-label">完成</span>{{ row.finishedAt }}</span>
              <span v-if="row.callbackAt" class="time-item"><span class="time-label">回调</span>{{ row.callbackAt }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="支付凭证" width="108" align="center">
          <template #default="{ row }">
            <el-button
              v-if="row.matchProofPath"
              text
              type="primary"
              size="small"
              :loading="proofLoadingNo === row.platformOrderNo"
              @click="viewCashierProof(row)"
            >查看{{ proofCount(row) > 1 ? ` ${proofCount(row)} 张` : '' }}</el-button>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" min-width="168" fixed="right" align="center" class-name="withdraw-order-op-col">
          <template #default="{ row }">
            <div class="table-actions table-actions--cols-3">
            <el-button text type="primary" size="small" @click="viewDetail(row.platformOrderNo)">详情</el-button>

            <!-- 转发：选通道后自动提交 -->
            <el-popover
              v-if="canForward && canShowOrderForward(row)"
              placement="bottom-end"
              :width="380"
              trigger="click"
              popper-class="forward-popover"
              @show="onForwardShow(row.platformOrderNo)"
            >
              <template #reference>
                <el-button
                  text
                  type="primary"
                  size="small"
                  :loading="forwarding && forwardPopoverOrderNo === row.platformOrderNo"
                >转发</el-button>
              </template>
              <div class="fp-body">
                <p class="fp-tip">选择目标通道后将自动提交</p>
                <div class="fp-select-row">
                  <el-select
                    v-model="forwardChannelId"
                    placeholder="请选择通道"
                    style="flex:1"
                    size="small"
                    popper-class="ch-dropdown"
                    :loading="forwardChannelsLoading || (forwarding && forwardPopoverOrderNo === row.platformOrderNo)"
                    :teleported="false"
                    @change="(channelId: number) => onForwardChannelSelect(row.platformOrderNo, channelId)"
                  >
                    <el-option v-for="c in forwardChannels" :key="c.id" :value="c.id"
            :label="`${c.channelName}（${c.supplierName}）费率${(c.rate * 100).toFixed(2)}% 余额${c.supplierBalance != null ? formatBackendCnyYuan(c.supplierBalance) : '未知'}`">
                      <div class="ch-option">
                        <span class="ch-name">{{ c.channelName }}（{{ c.supplierName }}）</span>
                        <span class="ch-meta">费率{{ (c.rate * 100).toFixed(2) }}% · 余额<b :class="c.supplierBalance != null && c.supplierBalance < 1000 ? 'ch-low' : 'ch-ok'">{{ c.supplierBalance != null ? formatBackendCnyYuan(c.supplierBalance) : '未知' }}</b></span>
                      </div>
                    </el-option>
                  </el-select>
                  <el-button
                    v-if="forwardChannelId"
                    size="small"
                    :loading="syncingForwardBalance"
                    @click.stop="syncForwardBalance"
                    title="同步供应商余额"
                  >查余额</el-button>
                </div>
                <p v-if="!forwardChannelsLoading && forwardChannels.length === 0" class="fp-empty">暂无可用通道</p>
              </div>
            </el-popover>

            <el-button
              v-if="canMarkSuccess && canShowWithdrawMarkSuccess(row)"
              text
              type="success"
              size="small"
              :loading="markingId === row.platformOrderNo + '_success'"
              @click="handleMarkSuccess(row.platformOrderNo)"
            >成功</el-button>
            <el-button
              v-if="canMarkFailed && canShowWithdrawMarkFailed(row)"
              text
              type="danger"
              size="small"
              :loading="markingId === row.platformOrderNo + '_failed'"
              @click="handleMarkFailed(row.platformOrderNo)"
            >失败</el-button>
            <el-button
              v-if="canSplitMarkSuccess && row.status === 'split' && row.parentOrderNo == null && row.notifyStatus === 'pending'"
              text
              type="success"
              size="small"
              :loading="markingId === row.platformOrderNo + '_split_success'"
              @click="handleSplitMarkSuccess(row.platformOrderNo)"
            >标记成功</el-button>
            <el-button
              v-if="canSplitMarkFailed && row.status === 'split' && row.parentOrderNo == null && row.notifyStatus === 'pending'"
              text
              type="danger"
              size="small"
              :loading="markingId === row.platformOrderNo + '_split_failed'"
              @click="handleSplitMarkFailed(row.platformOrderNo)"
            >标记失败</el-button>

            <el-button
              v-if="canMatchControl && withdrawMatchControlAction(row) === 'pause'"
              text
              type="warning"
              size="small"
              :loading="matchControlId === row.platformOrderNo"
              @click="handleMatchControl(row, 'pause')"
            >暂停撮合</el-button>
            <el-button
              v-if="canMatchControl && withdrawMatchControlAction(row) === 'resume'"
              text
              type="primary"
              size="small"
              :loading="matchControlId === row.platformOrderNo"
              @click="handleMatchControl(row, 'resume')"
            >恢复撮合</el-button>

            <!-- 驳回：created / forward_failed（尚未提交三方或转发失败待处置） -->
            <el-button
              v-if="canReject && canShowWithdrawReject(row)"
              text
              type="danger"
              size="small"
              :loading="rejectingId === row.platformOrderNo"
              @click="handleReject(row.platformOrderNo)"
            >驳回</el-button>

            <!-- 备注 -->
            <el-button
              v-if="canManage"
              text
              type="info"
              size="small"
              :loading="remarkingId === row.platformOrderNo"
              @click="openRemarkDialog(row)"
            >备注</el-button>

            <!-- 催驳回 / 催加急：待回调且已绑定通道供应商 -->
            <el-button
              v-if="canUrgeReject && canShowWithdrawUrgeReject(row)"
              text
              type="warning"
              size="small"
              :loading="urgingRejectId === row.platformOrderNo"
              @click="handleUrgeReject(row.platformOrderNo)"
            >催驳回</el-button>
            <el-button
              v-if="canUrgeUrgent && canShowWithdrawUrgeUrgent(row)"
              text
              type="warning"
              size="small"
              :loading="urgingUrgentId === row.platformOrderNo"
              @click="handleUrgeUrgent(row.platformOrderNo)"
            >催加急</el-button>

            <!-- 次要操作：拆单、冲正、重推、操作记录 -->
            <el-dropdown
              v-if="hasMoreActions(row)"
              trigger="click"
              @command="(cmd: string) => handleCommand(cmd, row.platformOrderNo)"
            >
              <el-button text type="primary" size="small">
                更多<el-icon style="margin-left:2px"><ArrowDown /></el-icon>
              </el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item
                    v-if="canOpLog"
                    command="opLogs"
                  >操作记录</el-dropdown-item>
                  <el-dropdown-item
                    v-if="canSplit && canShowWithdrawSplit(row)"
                    command="split"
                  >拆单</el-dropdown-item>
                  <el-dropdown-item
                    v-if="canReverse && row.status === 'success'"
                    command="reverse"
                    class="dropdown-item-danger"
                  >冲正</el-dropdown-item>
                  <el-dropdown-item
                    v-if="canCompensateRefund && canShowWithdrawCompensateRefund(row)"
                    command="compensateRefund"
                    class="dropdown-item-danger"
                  >补偿退款</el-dropdown-item>
                  <el-dropdown-item
                    v-if="canNotifyRetry && canShowWithdrawNotifyRetry(row)"
                    command="notifyRetry"
                    class="dropdown-item-warning"
                  >重推回调</el-dropdown-item>
                  <el-dropdown-item
                    v-if="canManage && canShowOrderRepair(row.status)"
                    command="repair"
                  >人工补单</el-dropdown-item>
                  <el-dropdown-item
                    v-if="canViewRepairLog"
                    command="repairLogs"
                  >补单记录</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
            </div>
          </template>
        </el-table-column>
      </PageTable>
    </div>
  </div>

  <el-dialog
    v-model="batchDialogVisible"
    title="批量转发"
    width="720px"
    :close-on-click-modal="false"
    :close-on-press-escape="!batchSubmitting"
    :show-close="!batchSubmitting"
    append-to-body
    @closed="onBatchDialogClosed"
  >
    <template v-if="!batchResult">
      <p class="batch-summary">
        已选 {{ batchOrders.length }} 笔，可转发 {{ batchPreview?.forwardableCount ?? '-' }} 笔，合计 {{ formatCnyYuan(batchSelectedAmount) }}
      </p>
      <div v-if="batchPreview?.blockedOrders?.length" class="batch-blocked">
        <p v-for="item in batchPreview.blockedOrders" :key="item.platformOrderNo">
          {{ item.platformOrderNo }}：{{ item.reason }}
        </p>
      </div>
      <el-select
        v-model="batchChannelId"
        placeholder="请选择通道"
        style="width: 100%"
        :loading="batchChannelsLoading"
        :disabled="batchSubmitting"
      >
        <el-option
          v-for="channel in batchPreview?.channels || []"
          :key="channel.id"
          :value="channel.id"
          :label="batchChannelLabel(channel)"
          :disabled="channel.availableCount <= 0"
        >
          <div class="ch-option">
            <span class="ch-name">{{ channel.channelName }}（{{ channel.supplierName }}）</span>
            <span class="ch-meta">
              可转 {{ channel.availableCount }}/{{ batchOrders.length }} 笔 · 合计 {{ formatCnyYuan(batchChannelAmount(channel)) }}
              · 费率{{ (channel.rate * 100).toFixed(2) }}%
              · 余额<b :class="channel.supplierBalance != null && channel.supplierBalance < 1000 ? 'ch-low' : 'ch-ok'">{{ channel.supplierBalance != null ? formatBackendCnyYuan(channel.supplierBalance) : '未知' }}</b>
            </span>
          </div>
        </el-option>
      </el-select>
      <p v-if="!batchChannelsLoading && !(batchPreview?.channels || []).length" class="fp-empty">暂无可用通道</p>
      <p v-else-if="selectedBatchChannel && batchSkippedOrders.length" class="batch-skip">
        本次不提交 {{ batchSkippedOrders.length }} 笔：{{ batchSkippedOrders.join('、') }}
      </p>
    </template>
    <template v-else>
      <p class="batch-summary">
        成功 {{ batchResult.successCount }} 笔，未出款 {{ batchResult.failedCount }} 笔，结果未知 {{ batchResult.unknownCount }} 笔，未提交 {{ batchResult.notProcessedCount }} 笔
      </p>
      <el-table :data="batchResult.results" max-height="360" size="small">
        <el-table-column label="订单号" prop="platformOrderNo" min-width="180" />
        <el-table-column label="结果" width="110">
          <template #default="{ row }">
            <span :class="batchResultClass(row.result)">{{ batchResultLabel(row.result) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="说明" min-width="240">
          <template #default="{ row }">
            <span :class="{ 'batch-unknown': row.result === 'unknown' }">{{ row.message || '-' }}</span>
          </template>
        </el-table-column>
      </el-table>
    </template>
    <template #footer>
      <el-button :disabled="batchSubmitting" @click="batchDialogVisible = false">{{ batchResult ? '关闭' : '取消' }}</el-button>
      <el-button
        v-if="!batchResult"
        type="primary"
        :disabled="!selectedBatchChannel || !batchForwardOrders.length"
        :loading="batchSubmitting"
        @click="submitBatchForward"
      >确认转发</el-button>
    </template>
  </el-dialog>

  <!-- 拆单对话框 -->
  <el-dialog v-model="splitDialogVisible" title="拆单操作" width="680px" :close-on-click-modal="false">
    <div class="split-header">
      <span>父单号：<b>{{ splitOrderNo }}</b></span>
      <span style="margin-left:24px">父单金额：<b class="amount-text">{{ formatCnyYuan(splitOrderAmount) }}</b></span>
    </div>

    <div class="split-quick-btns">
      <span class="split-quick-label">快速分笔：</span>
      <el-button
        v-for="n in 9"
        :key="n"
        size="small"
        :type="splitItems.length === n ? 'primary' : 'default'"
        @click="setSplitCount(n)"
      >{{ n }}笔</el-button>
    </div>

    <div class="split-rows">
      <div v-for="(item, idx) in splitItems" :key="idx" class="split-row">
        <span class="split-index">{{ idx + 1 }}</span>
        <el-input-number
          v-model="item.amount"
          :min="0.01"
          :precision="2"
          :controls="false"
          placeholder="金额"
          style="width:130px"
          size="small"
          @change="onSplitAmountChange(idx)"
        />
        <el-select
          v-model="item.channelId"
          placeholder="选择通道"
          style="flex:1"
          size="small"
          popper-class="ch-dropdown"
          :loading="splitChannelsLoading"
        >
          <el-option v-for="c in splitChannels" :key="c.id" :value="c.id"
            :label="`${c.channelName}（${c.supplierName}）费率${(c.rate * 100).toFixed(2)}% 余额${c.supplierBalance != null ? formatBackendCnyYuan(c.supplierBalance) : '未知'}`">
            <div class="ch-option">
              <span class="ch-name">{{ c.channelName }}（{{ c.supplierName }}）</span>
              <span class="ch-meta">费率{{ (c.rate * 100).toFixed(2) }}% · 余额<b :class="c.supplierBalance != null && c.supplierBalance < 1000 ? 'ch-low' : 'ch-ok'">{{ c.supplierBalance != null ? formatBackendCnyYuan(c.supplierBalance) : '未知' }}</b></span>
            </div>
          </el-option>
        </el-select>
        <el-button
          v-if="item.channelId"
          size="small"
          :loading="syncingBalanceIdx === idx"
          @click="syncSplitBalance(idx)"
          title="同步供应商余额"
        >查余额</el-button>
        <el-button
          text
          type="danger"
          size="small"
          :disabled="splitItems.length <= 2"
          @click="removeSplitItem(idx)"
        >删除</el-button>
      </div>
    </div>

    <div class="split-summary">
      <el-button size="small" @click="addSplitItem">+ 增加一笔</el-button>
      <div class="split-summary-nums">
        <span>已分配：<b class="amount-text">{{ formatCalcCnyYuanOrDash(splitTotal) }}</b></span>
        <span :class="['split-remaining', Math.abs(splitRemaining) < 0.001 ? 'ok' : 'err']">
          剩余：{{ formatCalcCnyYuanOrDash(splitRemaining) }}
        </span>
      </div>
    </div>

    <template #footer>
      <el-button @click="splitDialogVisible = false">取消</el-button>
      <el-button type="primary" :disabled="!splitValid" :loading="splitting" @click="confirmSplit">确认拆单</el-button>
    </template>
  </el-dialog>

  <!-- 备注弹窗 -->
  <el-dialog v-model="remarkDialogVisible" title="修改订单备注" width="400px" :close-on-click-modal="false">
    <el-form label-width="60px">
      <el-form-item label="备注">
        <el-input v-model="remarkText" type="textarea" :rows="3" placeholder="留空则清空备注" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="remarkDialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="remarkSaving" @click="handleSaveRemark">保存</el-button>
    </template>
  </el-dialog>

  <!-- 订单详情弹窗 -->
  <WithdrawOrderDetail ref="detailDialogRef" @refreshList="loadData" />
  <ProofImageViewer ref="proofViewerRef" />
  <OrderOpLogsDialog ref="opLogsDialogRef" :fetch-logs="withdrawApi.getOpLogs" />
  <OrderRepairLogsDialog ref="repairLogsDialogRef" order-type="withdraw" />
  <WithdrawFailReasonDialog ref="failReasonDialogRef" />
</template>

<script setup lang="ts">
defineOptions({ name: 'WithdrawOrders' })
import { ref, reactive, watch, onMounted, onUnmounted, computed, nextTick, type Ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Refresh, ArrowDown } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import ListAutoRefresh from '@/components/common/ListAutoRefresh.vue'
import { useListAutoRefresh } from '@/composables/useListAutoRefresh'
import StatusTag from '@/views/pay/components/StatusTag.vue'
import WithdrawOrderDetail from './WithdrawOrderDetail.vue'
import OrderOpLogsDialog from '@/components/order/OrderOpLogsDialog.vue'
import OrderRepairLogsDialog from '@/components/order/OrderRepairLogsDialog.vue'
import WithdrawFailReasonDialog from '@/components/order/WithdrawFailReasonDialog.vue'
import ProofImageViewer from '@/components/order/ProofImageViewer.vue'
import { withdrawApi } from '@/api/withdraw'
import { proofFileNames } from '@/api/pay'
import { revokeProofUrls as revokeBlobProofUrls } from '@/utils/proofDisplay'
import { withdrawMerchantApi } from '@/api/merchant'
import { withdrawProductApi } from '@/api/product'
import { withdrawSupplierApi } from '@/api/supplier'
import { withdrawChannelApi } from '@/api/channel'
import { agentApi } from '@/api/system'
import { useAuthStore } from '@/stores/auth'
import type {
  WithdrawOrder,
  WithdrawOrderQuery,
  WithdrawOrderStats,
  WithdrawOrderStatsGroup,
  WithdrawOrderStatsQuery,
  WithdrawOrderSplitItem,
  MerchantOption,
  ProductOption,
  SupplierOption,
  ChannelOption,
  AgentOption,
  AvailableChannel,
  WithdrawBatchChannel,
  WithdrawBatchChannelResult,
  WithdrawBatchForwardResult,
} from '@/types'
import { dateTimeValueFormat, dateTimeDisplayFormat, normalizeRangeStart, normalizeRangeEnd, dateRangeShortcuts, todayDateRange, defaultDateRangeTime } from '@/utils/date'
import {
  canShowOrderForward,
  canShowWithdrawNotifyRetry,
  canShowWithdrawUrgeReject,
  canShowWithdrawUrgeUrgent,
  canShowWithdrawMarkSuccess,
  canShowWithdrawMarkFailed,
  withdrawMarkSuccessConfirm,
  canShowWithdrawReject,
  canShowWithdrawSplit,
  canShowWithdrawCompensateRefund,
  canShowOrderRepair,
  confirmOrderRepair,
  withdrawMatchControlAction,
  isOrderConcurrentConflict,
  isWithdrawForwardStatusChanged,
  isWithdrawForwardPaused,
  isWithdrawForwardSameSupplierTried,
  alertWithdrawUpstreamAcceptedIfNeeded,
  alertWithdrawUpstreamResultUnknownIfNeeded,
  isUpstreamResultUnknown,
  upstreamResultUnknownText,
  confirmUpstreamResultUnknownFail,
  axiosErrorMessage,
  formatAvgSuccessSeconds,
  sourceSystemLabel,
} from '@/utils/order'
import { formatBackendCny, formatBackendCnyYuan, formatCalcCnyYuanOrDash, formatCnyYuan } from '@/utils/amountFormat'
import { withMoney } from '@/utils/settlement'

const authStore = useAuthStore()
const canOperateOrders = computed(() => !authStore.isSuperAdmin)
const canNotifyRetry = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.notify_retry'))
const canUrgeReject = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.urge_reject'))
const canUrgeUrgent = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.urge_urgent'))
const canForward = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.forward'))
const canMarkSuccess = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.mark_success'))
const canMarkFailed = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.mark_failed'))
const canReject = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.reject'))
const canMatchControl = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.match_control'))
const canManage = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.manage'))
const canViewRepairLog = computed(() => authStore.hasPermission('withdraw.order.view'))
const canReverse = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.reverse'))
const canCompensateRefund = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.compensate_refund'))
const canSplit = computed(() => canOperateOrders.value && authStore.hasPermission('withdraw.order.split'))
// 父单标记：优先用独立权限，兜底复用普通 mark 权限（后端未配置新权限时仍可用）
const canSplitMarkSuccess = computed(() =>
  canOperateOrders.value && (
    authStore.hasPermission('withdraw.order.split_mark_success') ||
    authStore.hasPermission('withdraw.order.mark_success')
  ),
)
const canSplitMarkFailed = computed(() =>
  canOperateOrders.value && (
    authStore.hasPermission('withdraw.order.split_mark_failed') ||
    authStore.hasPermission('withdraw.order.mark_failed')
  ),
)
const canOpLog = computed(() => authStore.hasPermission('withdraw.order.op_log'))
const canExport = computed(() => authStore.hasPermission('withdraw.order.export'))

const detailDialogRef = ref<InstanceType<typeof WithdrawOrderDetail> | null>(null)
const proofViewerRef = ref<InstanceType<typeof ProofImageViewer> | null>(null)
const proofLoadingNo = ref('')
let proofUrls: string[] = []
let proofGen = 0
const exporting = ref(false)
const opLogsDialogRef = ref<InstanceType<typeof OrderOpLogsDialog> | null>(null)
const repairLogsDialogRef = ref<InstanceType<typeof OrderRepairLogsDialog> | null>(null)
const failReasonDialogRef = ref<InstanceType<typeof WithdrawFailReasonDialog> | null>(null)
const retryingId = ref<string | null>(null)
const urgingRejectId = ref<string | null>(null)
const urgingUrgentId = ref<string | null>(null)
const markingId = ref<string | null>(null)
const reversingId = ref<string | null>(null)
const compensatingId = ref<string | null>(null)
const rejectingId = ref<string | null>(null)
const matchControlId = ref<string | null>(null)
const remarkingId = ref<string | null>(null)
const remarkDialogVisible = ref(false)
const remarkOrderNo = ref('')
const remarkText = ref('')
const remarkSaving = ref(false)

// 拆单
const splitDialogVisible = ref(false)
const splitOrderNo = ref('')
const splitOrderAmount = ref(0)
const splitChannels = ref<AvailableChannel[]>([])
const splitChannelsLoading = ref(false)
const splitting = ref(false)
const splitItems: Ref<WithdrawOrderSplitItem[]> = ref([
  { amount: 0, channelId: undefined },
  { amount: 0, channelId: undefined },
])
const splitTotal = computed(() => +splitItems.value.reduce((s, i) => s + (i.amount || 0), 0).toFixed(2))
const splitRemaining = computed(() => +(splitOrderAmount.value - splitTotal.value).toFixed(2))
const splitValid = computed(() =>
  splitItems.value.length >= 2 &&
  Math.abs(splitRemaining.value) < 0.01 &&
  splitItems.value.every(i => i.amount > 0 && !!i.channelId),
)

/** 向上取整平均分：前 n-1 条各 ceil(total/n)，最后一条是精确余数 */
function distributeEvenly(total: number, count: number): number[] {
  if (count <= 0) return []
  if (count === 1) return [Math.max(0, +total.toFixed(2))]
  const perItem = Math.ceil(total / count)
  const result: number[] = Array(count - 1).fill(perItem)
  result.push(Math.max(0, +(total - perItem * (count - 1)).toFixed(2)))
  return result
}

/** 初始化/重置所有子单金额（均分） */
function initSplitAmounts() {
  const amounts = distributeEvenly(splitOrderAmount.value, splitItems.value.length)
  splitItems.value.forEach((item, i) => { item.amount = amounts[i] ?? 0 })
}

/** 用户改了第 changedIdx 条后，重新分配后续条目 */
function onSplitAmountChange(changedIdx: number) {
  const fixed = splitItems.value.slice(0, changedIdx + 1).reduce((s, i) => s + (i.amount || 0), 0)
  const remaining = +(splitOrderAmount.value - fixed).toFixed(2)
  const tail = splitItems.value.slice(changedIdx + 1)
  if (tail.length === 0) return
  const amounts = distributeEvenly(remaining, tail.length)
  tail.forEach((item, i) => { item.amount = amounts[i] ?? 0 })
}

const forwardPopoverOrderNo = ref('')
const forwardChannelId = ref<number | undefined>(undefined)
const forwardChannels = ref<AvailableChannel[]>([])
const forwardChannelsLoading = ref(false)
const forwarding = ref(false)
const syncingForwardBalance = ref(false)

const BATCH_FORWARD_LIMIT = 50
const orderTableRef = ref<{
  clearSelection: () => void
  toggleRowSelection: (row: WithdrawOrder, selected?: boolean) => void
} | null>(null)
const batchSelected = ref<WithdrawOrder[]>([])
const batchOrders = ref<WithdrawOrder[]>([])
const batchDialogVisible = ref(false)
const batchChannelsLoading = ref(false)
const batchSubmitting = ref(false)
const batchPreview = ref<WithdrawBatchChannelResult | null>(null)
const batchChannelId = ref<number | undefined>()
const batchResult = ref<WithdrawBatchForwardResult | null>(null)
const batchKeepSelectedNos = ref<string[]>([])
const batchSubmitted = ref(false)

const batchSelectedAmount = computed(() =>
  batchOrders.value.reduce((sum, row) => sum + (Number(row.amount) || 0), 0),
)
const selectedBatchChannel = computed(() =>
  (batchPreview.value?.channels || []).find(channel => channel.id === batchChannelId.value),
)
const batchForwardOrders = computed(() => {
  const channel = selectedBatchChannel.value
  if (!channel) return []
  const skipped = new Set([
    ...(channel.unavailableOrderNos || []),
    ...(batchPreview.value?.blockedOrders || []).map(item => item.platformOrderNo),
  ])
  return batchOrders.value.filter(row => !skipped.has(row.platformOrderNo))
})
const batchSkippedOrders = computed(() => {
  const forwarding = new Set(batchForwardOrders.value.map(row => row.platformOrderNo))
  return batchOrders.value
    .map(row => row.platformOrderNo)
    .filter(no => !forwarding.has(no))
})

function canBatchSelect(row: WithdrawOrder) {
  if (row.matchPaused === true) return false
  return row.status === 'created' || row.status === 'forward_failed'
}

function onBatchSelection(rows: WithdrawOrder[]) {
  batchSelected.value = rows
}

function batchChannelAmount(channel: WithdrawBatchChannel) {
  const skipped = new Set([
    ...(channel.unavailableOrderNos || []),
    ...(batchPreview.value?.blockedOrders || []).map(item => item.platformOrderNo),
  ])
  return batchOrders.value
    .filter(row => !skipped.has(row.platformOrderNo))
    .reduce((sum, row) => sum + (Number(row.amount) || 0), 0)
}

function batchChannelLabel(channel: WithdrawBatchChannel) {
  return `${channel.channelName}（${channel.supplierName}）可转 ${channel.availableCount}/${batchOrders.value.length} 笔 合计 ${formatCnyYuan(batchChannelAmount(channel))}`
}

function batchResultLabel(result: string) {
  if (result === 'success') return '已提交'
  if (result === 'failed') return '未出款'
  if (result === 'unknown') return '结果未知'
  if (result === 'not_processed') return '本次未提交'
  return result
}

function batchResultClass(result: string) {
  if (result === 'success') return 'batch-ok'
  if (result === 'failed') return 'batch-fail'
  if (result === 'unknown') return 'batch-unknown'
  return 'batch-pending'
}

async function openBatchForward() {
  const orders = batchSelected.value.filter(canBatchSelect)
  if (!orders.length) {
    ElMessage.warning('请先勾选可转发的订单')
    return
  }
  if (orders.length > BATCH_FORWARD_LIMIT) {
    ElMessage.warning('单次最多转发 50 笔，请分批操作')
    return
  }
  batchOrders.value = orders
  batchPreview.value = null
  batchChannelId.value = undefined
  batchResult.value = null
  batchKeepSelectedNos.value = []
  batchSubmitted.value = false
  batchDialogVisible.value = true
  batchChannelsLoading.value = true
  try {
    batchPreview.value = await withdrawApi.batchAvailableChannels(orders.map(row => row.platformOrderNo))
  } catch {
    batchPreview.value = { total: orders.length, forwardableCount: 0, channels: [], blockedOrders: [] }
  } finally {
    batchChannelsLoading.value = false
  }
}

async function submitBatchForward() {
  const channel = selectedBatchChannel.value
  const orders = batchForwardOrders.value
  if (!channel || !orders.length || batchSubmitting.value) return
  try {
    await ElMessageBox.confirm(
      `确认把 ${orders.length} 笔、合计 ${formatCnyYuan(batchChannelAmount(channel))} 转到「${channel.channelName}」？`,
      '确认批量转发',
      { type: 'warning', confirmButtonText: '确认转发', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  batchSubmitting.value = true
  try {
    const result = await withdrawApi.batchForward(
      channel.id,
      orders.map(row => ({ platformOrderNo: row.platformOrderNo, expectedStatus: row.status })),
    )
    batchResult.value = result
    batchSubmitted.value = true
    batchKeepSelectedNos.value = result.results
      .filter(item => item.result === 'not_processed')
      .map(item => item.platformOrderNo)
    if (result.unknownCount > 0) {
      ElMessage.warning('有订单出款结果未知，请核实后再处理，不要再次转发')
    }
  } catch (err) {
    const response = (err as { response?: { status?: number } })?.response
    if (!response) {
      ElMessage.warning('没有收到提交结果。订单可能仍在处理，已刷新列表，请按最新状态处理，不要重复转发。')
      batchSubmitted.value = true
      batchKeepSelectedNos.value = []
      batchDialogVisible.value = false
      return
    }
    const status = response.status
    const message = axiosErrorMessage(err)
    if (status === 403) ElMessage.error(message || '无权限执行此操作')
    else ElMessage.error(message || '批量转发失败')
    if (message.includes('所选通道不存在或未启用')) {
      batchChannelsLoading.value = true
      try {
        batchPreview.value = await withdrawApi.batchAvailableChannels(batchOrders.value.map(row => row.platformOrderNo))
        batchChannelId.value = undefined
      } catch {
        batchPreview.value = { total: batchOrders.value.length, forwardableCount: 0, channels: [], blockedOrders: [] }
      } finally {
        batchChannelsLoading.value = false
      }
    }
  } finally {
    batchSubmitting.value = false
  }
}

async function onBatchDialogClosed() {
  const keep = new Set(batchKeepSelectedNos.value)
  const submitted = batchSubmitted.value
  batchOrders.value = []
  batchPreview.value = null
  batchChannelId.value = undefined
  batchResult.value = null
  batchKeepSelectedNos.value = []
  batchSubmitted.value = false
  if (!submitted) return
  await loadData()
  await nextTick()
  orderTableRef.value?.clearSelection()
  for (const row of list.value) {
    if (keep.has(row.platformOrderNo) && canBatchSelect(row)) {
      orderTableRef.value?.toggleRowSelection(row, true)
    }
  }
}

const selectedForwardChannel = computed(() =>
  forwardChannels.value.find(c => c.id === forwardChannelId.value),
)

async function syncForwardBalance() {
  const ch = selectedForwardChannel.value
  if (!ch) return
  syncingForwardBalance.value = true
  try {
    const balance = await withdrawSupplierApi.syncBalance(ch.supplierId)
    forwardChannels.value = forwardChannels.value.map(c =>
      c.supplierId === ch.supplierId ? { ...c, supplierBalance: balance } : c,
    )
    ElMessage.success(`余额已同步：${formatBackendCnyYuan(Number(balance))}`)
  } catch {
    ElMessage.error('余额同步失败')
  } finally {
    syncingForwardBalance.value = false
  }
}

const syncingBalanceIdx = ref<number | null>(null)

async function syncSplitBalance(idx: number) {
  const ch = splitChannels.value.find(c => c.id === splitItems.value[idx]?.channelId)
  if (!ch) return
  syncingBalanceIdx.value = idx
  try {
    const balance = await withdrawSupplierApi.syncBalance(ch.supplierId)
    splitChannels.value = splitChannels.value.map(c =>
      c.supplierId === ch.supplierId ? { ...c, supplierBalance: balance } : c,
    )
    ElMessage.success(`余额已同步：${formatBackendCnyYuan(Number(balance))}`)
  } catch {
    ElMessage.error('余额同步失败')
  } finally {
    syncingBalanceIdx.value = null
  }
}

const EMPTY_GROUP: WithdrawOrderStatsGroup = { count: 0, totalAmount: 0, totalFee: 0 }

const EMPTY_STATS: WithdrawOrderStats = {
  created: { ...EMPTY_GROUP },
  pending: { ...EMPTY_GROUP },
  waitingCallback: { ...EMPTY_GROUP },
  success: { ...EMPTY_GROUP },
  failed: { ...EMPTY_GROUP },
}

const list = ref<WithdrawOrder[]>([])
const total = ref(0)
const loading = ref(false)
const statsLoading = ref(false)
const stats = ref<WithdrawOrderStats>({ ...EMPTY_STATS })
const initialCreatedRange = todayDateRange()
const dateRange = ref<[string, string] | null>(initialCreatedRange)
const finishedDateRange = ref<[string, string] | null>(null)

const statCards = computed(() => [
  { key: 'created', title: '待转发', group: stats.value.created ?? EMPTY_GROUP },
  { key: 'pending', title: '待处理', group: stats.value.pending },
  { key: 'waitingCallback', title: '待出款', group: stats.value.waitingCallback },
  { key: 'success', title: '出款成功', group: stats.value.success },
  { key: 'failed', title: '出款失败', group: stats.value.failed },
])

function formatMoney(n: number) {
  return withMoney(formatBackendCny(Number(n ?? 0)))
}

function buildStatsParams(): WithdrawOrderStatsQuery {
  const { pageNumber: _page, pageSize: _size, ...filters } = query
  return { ...filters }
}
const merchantOptions = ref<MerchantOption[]>([])
const productOptions = ref<ProductOption[]>([])
const supplierOptions = ref<SupplierOption[]>([])
const channelOptions = ref<ChannelOption[]>([])
const agentOptions = ref<AgentOption[]>([])
const sharedToOptions = ref<{ id: number; label: string }[]>([])

const query = reactive<WithdrawOrderQuery>({
  pageNumber: 1,
  pageSize: 20,
  platformOrderNo: '',
  merchantOrderNo: '',
  status: '',
  isTest: undefined,
  amountMin: undefined,
  amountMax: undefined,
  sharedToTenantId: undefined,
  startAt: normalizeRangeStart(initialCreatedRange[0]),
  endAt: normalizeRangeEnd(initialCreatedRange[1]),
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
      withdrawApi.getOrders(query, silent),
      withdrawApi.getOrdersStats(buildStatsParams(), silent),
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

const { enabled: autoRefreshEnabled, intervalSeconds } = useListAutoRefresh('withdraw-order-list-auto-refresh', () => loadData({ silent: true }))

async function onExport() {
  exporting.value = true
  try {
    await withdrawApi.exportOrders(query)
  } finally {
    exporting.value = false
  }
}

function onSearch() {
  query.pageNumber = 1
  orderTableRef.value?.clearSelection()
  loadData()
}
function onReset() {
  orderTableRef.value?.clearSelection()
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
    supplierId: undefined,
    channelId: undefined,
    agentId: undefined,
    startAt: normalizeRangeStart(today[0]),
    endAt: normalizeRangeEnd(today[1]),
    finishedStartAt: undefined,
    finishedEndAt: undefined,
    supplierOrderNo: undefined,
    notifyStatus: undefined,
    accountNo: undefined,
    accountName: undefined,
    bankName: undefined,
    parentOrderNo: undefined,
    isReversed: undefined,
    isSplitParent: undefined,
    sharedToTenantId: undefined,
  })
  dateRange.value = today
  finishedDateRange.value = null
  loadData()
}
function onPageChange(page: number, size: number) { query.pageNumber = page; query.pageSize = size; loadData() }

function viewDetail(platformOrderNo: string) {
  detailDialogRef.value?.open(platformOrderNo)
}

function openOpLogs(platformOrderNo: string) {
  opLogsDialogRef.value?.open(platformOrderNo)
}

function openRepairLogs(platformOrderNo: string) {
  repairLogsDialogRef.value?.open(platformOrderNo)
}

async function handleRepair(platformOrderNo: string) {
  if (await confirmOrderRepair('withdraw', platformOrderNo)) loadData()
}

function hasMoreActions(row: WithdrawOrder): boolean {
  const notifyRetryVisible = canNotifyRetry.value && canShowWithdrawNotifyRetry(row)
  return (
    canOpLog.value ||
    canViewRepairLog.value ||
    (canManage.value && canShowOrderRepair(row.status)) ||
    (canSplit.value && canShowWithdrawSplit(row)) ||
    (canReverse.value && row.status === 'success') ||
    (canCompensateRefund.value && canShowWithdrawCompensateRefund(row)) ||
    notifyRetryVisible
  )
}

function handleCommand(command: string, platformOrderNo: string) {
  const row = list.value.find(r => r.platformOrderNo === platformOrderNo)
  if (command === 'opLogs') openOpLogs(platformOrderNo)
  else if (command === 'repairLogs') openRepairLogs(platformOrderNo)
  else if (command === 'repair') void handleRepair(platformOrderNo)
  else if (command === 'split' && row) openSplitDialog(row)
  else if (command === 'reverse') handleReverse(platformOrderNo)
  else if (command === 'compensateRefund') handleCompensateRefund(platformOrderNo)
  else if (command === 'notifyRetry') handleNotifyRetry(platformOrderNo)
}

async function handleMatchControl(row: WithdrawOrder, action: 'pause' | 'resume') {
  const pausing = action === 'pause'
  try {
    await ElMessageBox.confirm(
      pausing
        ? '暂停后，这笔订单不再参与新的收银台撮合，延迟自动转发和手动转发也会停掉。已经撮合上的订单会保留当前关系，付款和审核不受影响。'
        : '恢复后，这笔订单可以再次参与收银台撮合。若已配置延迟转发且尚未出款，会按剩余时间自动转发；时间已到则立即转发。',
      pausing ? '暂停撮合' : '恢复撮合',
      { type: 'warning', confirmButtonText: pausing ? '确认暂停' : '确认恢复', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  matchControlId.value = row.platformOrderNo
  try {
    if (pausing) await withdrawApi.matchPause(row.platformOrderNo)
    else await withdrawApi.matchResume(row.platformOrderNo)
    ElMessage.success(pausing ? '已暂停撮合' : '已恢复撮合')
    loadData()
  } catch {
    loadData()
  } finally {
    matchControlId.value = null
  }
}

async function handleUrgeReject(platformOrderNo: string) {
  urgingRejectId.value = platformOrderNo
  try {
    await withdrawApi.urgeReject(platformOrderNo)
    ElMessage.success('催驳回消息已发送')
    loadData()
  } catch {
    // HTTP 拦截器已展示后端 message（如状态已变更）
    loadData()
  } finally {
    urgingRejectId.value = null
  }
}

async function handleUrgeUrgent(platformOrderNo: string) {
  urgingUrgentId.value = platformOrderNo
  try {
    await withdrawApi.urgeUrgent(platformOrderNo)
    ElMessage.success('催加急消息已发送')
    loadData()
  } catch {
    loadData()
  } finally {
    urgingUrgentId.value = null
  }
}

async function handleNotifyRetry(platformOrderNo: string) {
  retryingId.value = platformOrderNo
  try {
    await withdrawApi.notifyRetry(platformOrderNo)
    ElMessage.success('回调重推已触发，请稍后查看结果')
  } catch {
    ElMessage.error('重推失败，请稍后重试')
  } finally {
    retryingId.value = null
  }
}

async function onForwardShow(platformOrderNo: string) {
  forwardPopoverOrderNo.value = platformOrderNo
  forwardChannelId.value = undefined
  forwardChannels.value = []
  forwardChannelsLoading.value = true
  try {
    forwardChannels.value = await withdrawApi.getAvailableChannels(platformOrderNo)
  } catch {
    ElMessage.error('获取可用通道失败')
  } finally {
    forwardChannelsLoading.value = false
  }
}

function expectedStatusOf(platformOrderNo: string) {
  return list.value.find(o => o.platformOrderNo === platformOrderNo)?.status
}

async function onForwardChannelSelect(platformOrderNo: string, channelId: number) {
  if (!channelId || forwarding.value) return
  await confirmForward(platformOrderNo, channelId)
}

async function confirmForward(platformOrderNo: string, channelId?: number) {
  const targetChannelId = channelId ?? forwardChannelId.value
  if (!targetChannelId) return
  forwarding.value = true
  forwardPopoverOrderNo.value = platformOrderNo
  try {
    await withdrawApi.forward(platformOrderNo, targetChannelId, expectedStatusOf(platformOrderNo))
    ElMessage.success('转发成功，订单已重新提交至三方')
    forwardChannelId.value = undefined
    loadData()
  } catch (err) {
    if (await alertWithdrawUpstreamResultUnknownIfNeeded(err)) loadData()
    else if (await alertWithdrawUpstreamAcceptedIfNeeded(err)) loadData()
    else if (isWithdrawForwardSameSupplierTried(err)) {
      // 状态不变，保留通道选择，方便改选其他供应商
    }
    else if (isOrderConcurrentConflict(err) || isWithdrawForwardStatusChanged(err) || isWithdrawForwardPaused(err)) loadData()
    else ElMessage.error('转发失败，请稍后重试')
  } finally {
    forwarding.value = false
  }
}

async function handleMarkSuccess(platformOrderNo: string) {
  const row = list.value.find(item => item.platformOrderNo === platformOrderNo)
  try {
    await ElMessageBox.confirm(withdrawMarkSuccessConfirm(row ?? {}), '标记成功', {
      type: 'warning',
      confirmButtonText: '确认标记',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  markingId.value = platformOrderNo + '_success'
  try {
    await withdrawApi.markSuccess(platformOrderNo, expectedStatusOf(platformOrderNo))
    ElMessage.success('已标记为成功')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
    else ElMessage.error('操作失败，请稍后重试')
  } finally {
    markingId.value = null
  }
}

async function handleMarkFailed(platformOrderNo: string) {
  const row = list.value.find(item => item.platformOrderNo === platformOrderNo)
  if (isUpstreamResultUnknown(row?.failReason) && !await confirmUpstreamResultUnknownFail()) return
  const reason = await failReasonDialogRef.value?.prompt({ child: row?.parentOrderNo != null })
  if (!reason) return
  markingId.value = platformOrderNo + '_failed'
  try {
    await withdrawApi.markFailed(platformOrderNo, reason, expectedStatusOf(platformOrderNo))
    ElMessage.success('已标记为失败')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
  } finally {
    markingId.value = null
  }
}

async function handleReject(platformOrderNo: string) {
  let reason = ''
  try {
    const { value } = await ElMessageBox.prompt(
      '请输入驳回原因（将通知商户并退还余额，操作不可逆）',
      '驳回代付订单',
      {
        inputPlaceholder: '请输入驳回原因',
        confirmButtonText: '确认驳回',
        cancelButtonText: '取消',
        type: 'warning',
        inputValidator: (v) => (v?.trim() ? true : '驳回原因不能为空'),
      },
    )
    reason = value?.trim() ?? ''
  } catch {
    return
  }
  rejectingId.value = platformOrderNo
  try {
    await withdrawApi.reject(platformOrderNo, reason, expectedStatusOf(platformOrderNo))
    ElMessage.success('已驳回，商户余额已退还')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
    else ElMessage.error('驳回失败，请稍后重试')
  } finally {
    rejectingId.value = null
  }
}

function openRemarkDialog(row: WithdrawOrder) {
  remarkOrderNo.value = row.platformOrderNo
  remarkText.value = row.remark ?? ''
  remarkDialogVisible.value = true
}

async function handleSaveRemark() {
  remarkSaving.value = true
  remarkingId.value = remarkOrderNo.value
  try {
    await withdrawApi.updateRemark(remarkOrderNo.value, remarkText.value || null)
    ElMessage.success('备注已更新')
    remarkDialogVisible.value = false
    loadData()
  } finally {
    remarkSaving.value = false
    remarkingId.value = null
  }
}

async function handleSplitMarkSuccess(platformOrderNo: string) {
  try {
    await ElMessageBox.confirm(
      '子单结果不一致时，确认按成功通知商户？全成功或全失败由系统自动处理，无需手动标记。',
      '父单标记成功',
      { type: 'warning', confirmButtonText: '确认', cancelButtonText: '取消' },
    )
  } catch { return }
  markingId.value = platformOrderNo + '_split_success'
  try {
    await withdrawApi.splitMarkSuccess(platformOrderNo)
    ElMessage.success('已标记成功，商户回调已触发')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
    else ElMessage.error('操作失败，请确认所有子单已处于终态后重试')
  } finally {
    markingId.value = null
  }
}

async function handleSplitMarkFailed(platformOrderNo: string) {
  try {
    await ElMessageBox.confirm(
      '子单结果不一致时，确认按失败通知商户并退回余额？全成功或全失败由系统自动处理，无需手动标记。',
      '父单标记失败',
      { type: 'error', confirmButtonText: '确认', cancelButtonText: '取消' },
    )
  } catch { return }
  markingId.value = platformOrderNo + '_split_failed'
  try {
    await withdrawApi.splitMarkFailed(platformOrderNo)
    ElMessage.success('已标记失败，商户回调已触发')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
    else ElMessage.error('操作失败，请确认所有子单已处于终态后重试')
  } finally {
    markingId.value = null
  }
}

async function openSplitDialog(row: WithdrawOrder) {
  splitOrderNo.value = row.platformOrderNo
  splitOrderAmount.value = row.amount
  splitItems.value = [
    { amount: 0, channelId: undefined },
    { amount: 0, channelId: undefined },
  ]
  initSplitAmounts()
  splitDialogVisible.value = true
  splitChannelsLoading.value = true
  splitChannels.value = []
  try {
    splitChannels.value = await withdrawApi.getAvailableChannels(row.platformOrderNo)
  } catch {
    ElMessage.error('获取可用通道失败')
  } finally {
    splitChannelsLoading.value = false
  }
}

function setSplitCount(n: number) {
  const current = splitItems.value.length
  if (n === current) return
  if (n > current) {
    for (let i = current; i < n; i++) splitItems.value.push({ amount: 0, channelId: undefined })
  } else {
    splitItems.value.splice(n)
  }
  initSplitAmounts()
}

function addSplitItem() {
  splitItems.value.push({ amount: 0, channelId: undefined })
  initSplitAmounts()
}

function removeSplitItem(idx: number) {
  if (splitItems.value.length > 2) {
    splitItems.value.splice(idx, 1)
    initSplitAmounts()
  }
}

async function confirmSplit() {
  if (!splitValid.value) return
  splitting.value = true
  try {
    await withdrawApi.split(splitOrderNo.value, { splits: splitItems.value }, expectedStatusOf(splitOrderNo.value))
    ElMessage.success('拆单成功，子单已提交三方')
    splitDialogVisible.value = false
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
    else ElMessage.error('拆单失败，请稍后重试')
  } finally {
    splitting.value = false
  }
}

async function handleReverse(platformOrderNo: string) {
  try {
    await ElMessageBox.confirm(
      '确认对此订单执行冲正？\n操作不可逆：订单将进入终态「已冲正」，商户本金及手续费将退还，代理佣金将扣回。',
      '代付冲正',
      { type: 'error', confirmButtonText: '确认冲正', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  reversingId.value = platformOrderNo
  try {
    await withdrawApi.reverse(platformOrderNo, expectedStatusOf(platformOrderNo))
    ElMessage.success('冲正成功')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
    else ElMessage.error('冲正失败，请稍后重试')
  } finally {
    reversingId.value = null
  }
}

async function handleCompensateRefund(platformOrderNo: string) {
  try {
    await ElMessageBox.confirm(
      '仅在账本流水中确认该订单号缺少「代付退款」条目时使用。\n若已有退款记录，继续操作可能导致双重退款。\n确认执行补偿退款？',
      '补偿退款',
      { type: 'error', confirmButtonText: '确认补偿', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  compensatingId.value = platformOrderNo
  try {
    await withdrawApi.compensateRefund(platformOrderNo, expectedStatusOf(platformOrderNo))
    ElMessage.success('补偿退款成功')
    loadData()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) loadData()
    else ElMessage.error('补偿退款失败，请确认账本是否已有退款记录')
  } finally {
    compensatingId.value = null
  }
}

async function loadOptions() {
  const opts = { includeDisabled: true }
  const results = await Promise.allSettled([
    withdrawMerchantApi.getOptions(opts),
    withdrawProductApi.getOptions(opts),
    withdrawSupplierApi.getOptions(opts),
    withdrawChannelApi.getOptions(opts),
    agentApi.getOptions(opts),
    withdrawApi.listSharedToTenants(),
  ])
  if (results[0].status === 'fulfilled') merchantOptions.value = results[0].value || []
  if (results[1].status === 'fulfilled') productOptions.value = results[1].value || []
  if (results[2].status === 'fulfilled') supplierOptions.value = results[2].value || []
  if (results[3].status === 'fulfilled') channelOptions.value = results[3].value || []
  if (results[4].status === 'fulfilled') agentOptions.value = results[4].value || []
  if (results[5].status === 'fulfilled') {
    sharedToOptions.value = (results[5].value || [])
      .map(item => ({
        id: item.id,
        label: sourceSystemLabel(item.id, item.tenantName, authStore.tenantId),
      }))
      .filter(item => item.label)
  }
}

function proofCount(row: WithdrawOrder) {
  return proofFileNames(row.matchProofPath).length
}

function revokeProofUrls() {
  proofViewerRef.value?.close()
  revokeBlobProofUrls(proofUrls)
  proofUrls = []
}

async function viewCashierProof(row: WithdrawOrder) {
  const names = proofFileNames(row.matchProofPath)
  if (!names.length) return
  const gen = ++proofGen
  proofLoadingNo.value = row.platformOrderNo
  revokeProofUrls()
  try {
    const loaded = await Promise.all(names.map(async (file) => {
      try {
        const blob = await withdrawApi.getProofImage(row.platformOrderNo, file)
        if (blob instanceof Blob && blob.size > 0 && blob.type !== 'application/json') {
          return URL.createObjectURL(blob)
        }
      } catch { /* 单张失败时继续展示其余凭证 */ }
      return ''
    }))
    if (gen !== proofGen) {
      for (const url of loaded) if (url) URL.revokeObjectURL(url)
      return
    }
    proofUrls = loaded.filter(Boolean)
    if (!proofUrls.length) {
      ElMessage.error('凭证加载失败')
      return
    }
    proofViewerRef.value?.open(proofUrls)
  } finally {
    if (proofLoadingNo.value === row.platformOrderNo) proofLoadingNo.value = ''
  }
}

onMounted(() => { loadData(); loadOptions() })
onUnmounted(() => { revokeProofUrls() })
</script>

<style scoped>
.order-stats-hint { margin: -8px 0 16px; color: #334155; font-size: 12px; }
.filter-hint { margin: -4px 0 12px; color: #334155; font-size: 12px; line-height: 1.4; }
.range-sep { padding: 0 6px; color: #334155; }
.income-text { color: #10b981; font-weight: 600; }
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }
.text-muted { color: #334155; font-size: 13px; }
.match-paused { display: block; margin-top: 4px; font-size: 12px; font-weight: 600; color: #b45309; line-height: 1.4; }
.result-unknown { display: block; margin-top: 4px; font-size: 12px; font-weight: 600; color: #b45309; line-height: 1.4; cursor: help; }
.status-with-pause { display: flex; flex-direction: column; align-items: center; }

/* order-nos / order-no-* 已移至全局 style.css */

/* supplier-channel / sc-supplier / sc-channel 已移至全局 style.css */
.dialog-tip { color: #334155; font-size: 13px; margin-bottom: 12px; }
/* payee-info / payee-* 已移至全局 style.css */

.split-header { font-size: 13px; color: #475569; margin-bottom: 12px; }
.split-quick-btns {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 14px;
  padding: 8px 10px;
  background: #f8fafc;
  border-radius: 6px;
}
.split-quick-label { font-size: 12px; color: #334155; white-space: nowrap; }
.split-rows { display: flex; flex-direction: column; gap: 10px; }
.split-row { display: flex; align-items: center; gap: 8px; }
.split-index { width: 20px; text-align: center; font-size: 12px; color: #334155; flex-shrink: 0; }
.split-summary {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid #f1f5f9;
}
.split-summary-nums { display: flex; gap: 20px; font-size: 13px; }
.split-remaining.ok { color: #10b981; font-weight: 600; }
.split-remaining.err { color: #f87171; font-weight: 600; }
.batch-summary { margin: 0 0 12px; font-size: 13px; color: #334155; }
.batch-blocked {
  margin: 0 0 12px;
  padding: 8px 10px;
  background: #fff7ed;
  border-radius: 6px;
  color: #9a3412;
  font-size: 12px;
  line-height: 1.6;
}
.batch-blocked p { margin: 0; }
.batch-skip { margin: 8px 0 0; font-size: 12px; color: #b45309; line-height: 1.5; white-space: normal; }
.batch-ok { color: #16a34a; }
.batch-fail { color: #d97706; }
.batch-unknown { color: #dc2626; font-weight: 600; white-space: normal; }
.batch-pending { color: #334155; }
</style>

<style>
.dropdown-item-success { color: #10b981 !important; }
.dropdown-item-danger  { color: #f87171 !important; }
.dropdown-item-warning { color: #f59e0b !important; }

.forward-popover { overflow: visible !important; }
.forward-popover .fp-body { overflow: visible; }
.forward-popover .fp-tip { font-size: 12px; color: #334155; margin: 0 0 8px; }
.forward-popover .fp-empty { font-size: 12px; color: #f59e0b; margin: 6px 0 0; }
.forward-popover .fp-footer { display: flex; justify-content: flex-end; margin-top: 10px; }
.forward-popover .fp-select-row { display: flex; gap: 6px; align-items: center; }
.ch-option { display: flex; flex-direction: column; gap: 1px; padding: 2px 0; }
.ch-name { font-size: 13px; color: #1e293b; }
.ch-meta { font-size: 11px; color: #334155; }
.ch-ok { color: #16a34a; font-weight: 600; }
.ch-low { color: #dc2626; font-weight: 600; }

</style>
