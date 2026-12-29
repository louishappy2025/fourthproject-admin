<template>
  <el-dialog
    v-model="visible"
    title="支付订单详情"
    width="900px"
    :close-on-click-modal="false"
    destroy-on-close
    class="order-detail-dialog"
  >
    <div v-loading="loading" class="detail-body">
      <div v-if="order" class="detail-grid">
        <!-- 订单信息 -->
        <div class="detail-card">
          <div class="detail-card-title">订单信息</div>
          <div class="detail-rows">
            <div class="detail-row">
              <span class="label">平台订单号</span>
              <span class="value mono order-no-with-mail">
                {{ order.platformOrderNo }}
                <el-button
                  v-if="order.receiptMailId && canViewReceipt"
                  link
                  type="primary"
                  title="查看支付宝回单"
                  @click="receiptMailRef?.open(order.receiptMailId, order.platformOrderNo)"
                >
                  <el-icon :size="16"><Message /></el-icon>
                </el-button>
              </span>
            </div>
            <div class="detail-row">
              <span class="label">商户订单号</span>
              <span class="value mono">{{ order.merchantOrderNo }}</span>
            </div>
            <div class="detail-row">
              <span class="label">订单状态</span>
              <span class="status-with-scam">
                <StatusTag :status="order.status" :status-name="order.statusName" :fail-reason="order.failReason" />
                <el-tag v-if="order.scamMarkedAt" type="danger" size="small">骗单</el-tag>
              </span>
            </div>
            <div v-if="cashierOrder || order.successSourceName" class="detail-row">
              <span class="label">成功方式</span>
              <span class="value">{{ order.successSourceName || '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">通知状态</span>
              <el-tag
                v-if="order.notifyStatus"
                :type="order.notifyStatus === 'success' ? 'success' : order.notifyStatus === 'failed' ? 'warning' : 'info'"
                size="small"
              >{{ order.notifyStatusName || order.notifyStatus }}</el-tag>
              <span v-else class="text-muted">-</span>
            </div>
            <div class="detail-row">
              <span class="label">订单类型</span>
              <el-tag :type="isPayTestOrder(order.isTest) ? 'warning' : 'success'" size="small">
                {{ isPayTestOrder(order.isTest) ? '测试单' : '正式单' }}
              </el-tag>
            </div>
            <div class="detail-row">
              <span class="label">支付金额</span>
              <span class="value amount">{{ formatCnyYuan(order.amount) }}</span>
            </div>
            <div class="detail-row">
              <span class="label">创建时间</span>
              <span class="value">{{ order.createdAt }}</span>
            </div>
            <div class="detail-row">
              <span class="label">转发时间</span>
              <span class="value">{{ order.forwardedAt || '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">完成时间</span>
              <span class="value">{{ order.finishedAt || '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">回调时间</span>
              <span class="value">{{ order.callbackAt || '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">更新时间</span>
              <span class="value">{{ order.updatedAt || '-' }}</span>
            </div>
          </div>
        </div>

        <!-- 三方信息；收银台订单没有供应商和通道，这块改为撮合信息 -->
        <div v-if="!cashierOrder" class="detail-card">
          <div class="detail-card-title">三方信息</div>
          <div class="detail-rows">
            <div class="detail-row">
              <span class="label">供应商</span>
              <span class="value">{{ order.supplierName || order.supplierId }}</span>
            </div>
            <div class="detail-row">
              <span class="label">通道</span>
              <span class="value">{{ order.channelName || order.channelId }}</span>
            </div>
            <div v-if="order.failReason && order.status !== 'forward_failed'" class="detail-row">
              <span class="label">失败原因</span>
              <span class="value" style="color:#f87171">{{ order.failReason }}</span>
            </div>
            <div v-if="order.cancelReason" class="detail-row">
              <span class="label">取消原因</span>
              <span class="value">{{ order.cancelReason }}</span>
            </div>
            <div v-if="order.remark" class="detail-row">
              <span class="label">备注</span>
              <span class="value">{{ order.remark }}</span>
            </div>
          </div>
        </div>
        <div v-else class="detail-card">
          <div class="detail-card-title">收银台撮合</div>
          <div v-if="order.matchProofResubmittedAt" class="resubmit-tip">
            已重新提交凭证（{{ order.matchProofResubmittedAt }}）
          </div>
          <div class="detail-rows">
            <div class="detail-row"><span class="label">订单来源</span><span class="value">{{ order.merchantName || '-' }}</span></div>
            <div class="detail-row"><span class="label">会员 ID</span><span class="value mono">{{ order.payerUserName || '-' }}</span></div>
            <div class="detail-row">
              <span class="label">付款人</span>
              <span class="value payer-name-value">
                <PayerNameBlacklistHint
                  :name="order.payerRealName"
                  :flagged="order.payerNameBlacklisted"
                  :user-ids="order.payerNameBlacklistedUserIds"
                />
                <el-button v-if="canMatchReview" link type="primary" size="small" :loading="renaming" @click="editPayerName">修改</el-button>
              </span>
            </div>
            <template v-if="order.payerStats">
              <div class="detail-row" :class="{ 'payer-stats-zero': (order.payerStats.totalBuyCount ?? 0) === 0 }"><span class="label">充值次数</span><span class="value">{{ order.payerStats.totalBuyCount }}</span></div>
              <div class="detail-row"><span class="label">近一个月买币次数</span><span class="value">{{ order.payerStats.monthBuyCount }}</span></div>
              <div class="detail-row"><span class="label">今日买币次数</span><span class="value">{{ order.payerStats.todayBuyCount }}</span></div>
              <div class="detail-row">
                <span class="label">近30分钟</span>
                <span class="value" :class="{ 'payer-stats-recent': (order.payerStats.last30MinBuyCount ?? 0) > 0 }">{{ order.payerStats.last30MinBuyCount ?? 0 }}</span>
              </div>
              <div class="detail-row">
                <span class="label">近60分钟</span>
                <span class="value">{{ order.payerStats.last60MinBuyCount ?? 0 }}</span>
              </div>
              <div v-if="order.payerStats.maxBuyAmount != null" class="detail-row"><span class="label">历史最高金额</span><span class="value">{{ formatCnyYuan(order.payerStats.maxBuyAmount) }}</span></div>
              <div v-if="order.payerStats.avgBuyAmount != null" class="detail-row"><span class="label">平均金额</span><span class="value">{{ formatCnyYuan(order.payerStats.avgBuyAmount) }}</span></div>
              <div v-if="order.payerStats.firstSuccessAt" class="detail-row"><span class="label">首次成功下单</span><span class="value">{{ formatCashierStatsTime(order.payerStats.firstSuccessAt) }}</span></div>
            </template>
            <div class="detail-row">
              <span class="label">最近3笔回单</span>
              <span class="value"><PayerRecentReceipts :uploaded="order.payerRecentReceiptUploaded" :orders="order.payerRecentOrders" /></span>
            </div>
            <template v-if="isCodeMerchantMatch(order)">
              <div class="detail-row"><span class="label">收款来源</span><span class="value">码商 {{ order.codeMerchantAccount || '-' }}</span></div>
              <div v-if="order.codeAccountTypeName" class="detail-row"><span class="label">收款号类型</span><span class="value">{{ order.codeAccountTypeName }}</span></div>
              <div v-if="order.codeAccountPaymentMethod" class="detail-row"><span class="label">收款方式</span><span class="value">{{ withdrawPayMethodLabel(order.codeAccountPaymentMethod) }}</span></div>
              <div v-if="order.codeAccountName" class="detail-row"><span class="label">收款人</span><span class="value">{{ order.codeAccountName }}</span></div>
              <div v-if="order.codeAccountBankName" class="detail-row"><span class="label">银行</span><span class="value">{{ order.codeAccountBankName }}</span></div>
              <div v-if="order.codeAccountNo" class="detail-row"><span class="label">收款账号</span><span class="value mono">{{ order.codeAccountNo }}</span></div>
              <div v-if="order.codeMerchantRate != null" class="detail-row"><span class="label">码商费率</span><span class="value">{{ (order.codeMerchantRate * 100).toFixed(2) }}%</span></div>
              <div v-if="order.codeMerchantCommission != null" class="detail-row"><span class="label">码商佣金</span><span class="value">{{ formatCnyYuan(order.codeMerchantCommission) }}</span></div>
            </template>
            <template v-else>
            <div class="detail-row"><span class="label">代付单号</span><span class="value mono">{{ order.withdrawOrderNo || '-' }}</span></div>
            <div v-if="order.withdrawOrderStatus" class="detail-row">
              <span class="label">代付状态</span>
              <span class="value"><StatusTag :status="order.withdrawOrderStatus" /></span>
            </div>
            <div v-if="withdrawSourceLabel(order)" class="detail-row"><span class="label">代付来源</span><span class="value">{{ withdrawSourceLabel(order) }}</span></div>
            <div v-if="order.withdrawPaymentMethod" class="detail-row"><span class="label">收款方式</span><span class="value">{{ withdrawPayMethodLabel(order.withdrawPaymentMethod) }}</span></div>
            <div v-if="order.withdrawAccountName" class="detail-row"><span class="label">收款户名</span><span class="value">{{ order.withdrawAccountName }}</span></div>
            <div v-if="order.withdrawBankName" class="detail-row"><span class="label">收款银行</span><span class="value">{{ order.withdrawBankName }}</span></div>
            <div v-if="order.withdrawAccountNo" class="detail-row"><span class="label">收款账号</span><span class="value mono">{{ order.withdrawAccountNo }}</span></div>
            <div v-if="order.withdrawSubbranch" class="detail-row">
              <span class="label">{{ isHttpLink(order.withdrawSubbranch) ? '付款码' : '开户支行' }}</span>
              <a
                v-if="isHttpLink(order.withdrawSubbranch)"
                class="value payee-link"
                :href="order.withdrawSubbranch"
                target="_blank"
                rel="noopener noreferrer"
              >{{ order.withdrawSubbranch }}</a>
              <span v-else class="value">{{ order.withdrawSubbranch }}</span>
            </div>
            <div v-if="(order.withdrawCashierCancelCount ?? 0) > 0" class="detail-row"><span class="label">取消撮合</span><span class="value cancel-count">{{ order.withdrawCashierCancelCount }} 次</span></div>
            </template>
            <div class="detail-row"><span class="label">上传凭证时间</span><span class="value">{{ order.matchProofAt ? formatCashierStatsTime(order.matchProofAt) : '未上传' }}</span></div>
            <div v-if="order.behaviorHints?.length" class="detail-row col">
              <span class="label">可疑行为</span>
              <CashierBehaviorHints :hints="order.behaviorHints" />
            </div>
            <CashierAiAnalysis
              :order="order"
              :can-retry="canRetryAi"
              :retrying="retryingAi"
              @retry="retryAi"
            />
            <div v-if="order.matchAbnormalRemark" class="detail-row"><span class="label">异常说明</span><span class="value">{{ order.matchAbnormalRemark }}</span></div>
            <div v-if="order.matchAbnormalRemark" class="detail-row"><span class="label">显示上传回单</span><span class="value">{{ order.matchAbnormalShowReceipt ? '是' : '否' }}</span></div>
            <div v-if="order.matchAbnormalRemark" class="detail-row"><span class="label">禁止会员上传回单</span><span class="value">{{ order.matchAbnormalForbidUpload ? '是' : '否' }}</span></div>
            <div v-if="order.matchAbnormalAt" class="detail-row"><span class="label">标记异常时间</span><span class="value">{{ order.matchAbnormalAt }}</span></div>
            <div v-if="lastAbnormalRemark(order)" class="detail-row"><span class="label">上次异常</span><span class="value">{{ lastAbnormalRemark(order) }}</span></div>
            <div v-if="order.matchRejectRemark" class="detail-row"><span class="label">驳回内部备注</span><span class="value">{{ order.matchRejectRemark }}</span></div>
            <div v-if="order.failReason && order.status !== 'forward_failed'" class="detail-row">
              <span class="label">失败原因</span>
              <span class="value" style="color:#f87171">{{ order.failReason }}</span>
            </div>
            <div v-if="order.cancelReason" class="detail-row"><span class="label">取消原因</span><span class="value">{{ order.cancelReason }}</span></div>
            <div v-if="order.remark" class="detail-row"><span class="label">备注</span><span class="value">{{ order.remark }}</span></div>
            <div v-if="order.matchProofPath || order.matchProofImages?.length" class="detail-row col">
              <span class="label">转账凭证</span>
              <div v-if="proofUrls.length" class="proof-grid">
                <img
                  v-for="(url, index) in proofUrls"
                  :key="`${url}-${index}`"
                  :src="url"
                  alt="转账凭证"
                  class="proof-img"
                  referrerpolicy="no-referrer"
                  decoding="async"
                  @error="onProofImageError(index)"
                  @click="proofViewerRef?.open(proofUrls, url)"
                >
              </div>
              <p v-else-if="proofLoading" class="proof-empty">凭证加载中</p>
              <p v-else class="proof-empty">凭证加载失败</p>
            </div>
          </div>
        </div>

        <div v-if="showCashierEvents" class="detail-card full-width">
          <CashierEventTimeline :platform-order-no="platformOrderNo" />
        </div>

        <div v-if="!cashierOrder && refunds.length" class="detail-card full-width">
          <div class="detail-card-title">退款记录</div>
          <el-table :data="refunds" size="small" border>
            <el-table-column prop="refundNo" label="退款单号" min-width="180" />
            <el-table-column label="金额" width="110">
              <template #default="{ row }">{{ formatCnyYuan(row.amount) }}</template>
            </el-table-column>
            <el-table-column label="状态" width="96">
              <template #default="{ row }">
                <el-tag size="small" :type="payRefundTagType(row.status)">{{ payRefundStatusLabel(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="reason" label="原因" min-width="140" show-overflow-tooltip />
            <el-table-column label="通道退款单号" min-width="150" show-overflow-tooltip>
              <template #default="{ row }">{{ row.supplierRefundNo || '-' }}</template>
            </el-table-column>
            <el-table-column label="结果" min-width="180" show-overflow-tooltip>
              <template #default="{ row }">{{ row.resultMessage || '-' }}</template>
            </el-table-column>
            <el-table-column label="操作人" width="100" show-overflow-tooltip>
              <template #default="{ row }">{{ row.operatorUsername || '-' }}</template>
            </el-table-column>
            <el-table-column label="发起时间" min-width="168">
              <template #default="{ row }">{{ formatCashierStatsTime(row.createdAt) || '-' }}</template>
            </el-table-column>
            <el-table-column label="完成时间" min-width="168">
              <template #default="{ row }">{{ formatCashierStatsTime(row.finishedAt) || '-' }}</template>
            </el-table-column>
          </el-table>
        </div>

        <!-- 关联信息 -->
        <div class="detail-card">
          <div class="detail-card-title">关联信息</div>
          <div class="detail-rows">
            <div class="detail-row">
              <span class="label">商户</span>
              <span class="value">{{ order.merchantName || order.merchantId }}</span>
            </div>
            <div class="detail-row">
              <span class="label">产品</span>
              <span class="value">{{ order.productName || (order.productId != null ? order.productId : '-') }}</span>
            </div>
            <div class="detail-row">
              <span class="label">代理</span>
              <span class="value">{{ order.agentName || order.agentId || '-' }}</span>
            </div>
          </div>
        </div>

        <!-- 费用信息 -->
        <div class="detail-card">
          <div class="detail-card-title">费用信息</div>
          <div class="detail-rows">
            <div class="detail-row">
              <span class="label">商户费率</span>
              <span class="value">{{ order.merchantRate != null ? (order.merchantRate * 100).toFixed(3) + '%' : '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">单笔固定费</span>
              <span class="value">{{ order.singleFee != null && order.singleFee > 0 ? formatCnyYuan(order.singleFee) : '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">总手续费</span>
              <span class="value fee">{{ formatCnyYuan(order.fee) }}</span>
            </div>
            <div class="detail-row">
              <span class="label">通道单笔费</span>
              <span class="value">{{ order.channelSingleFee != null && order.channelSingleFee > 0 ? formatCnyYuan(order.channelSingleFee) : '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">通道成本</span>
              <span class="value cost">{{ formatCnyYuan(order.cost) }}</span>
            </div>
            <div class="detail-row">
              <span class="label">{{ order.agentCommissionMode === 'percent' ? '代理比例' : '代理费率' }}</span>
              <span class="value">{{ order.agentRate != null ? (order.agentRate * 100).toFixed(3) + '%' : '-' }}</span>
            </div>
            <div v-if="order.agentCommissionMode === 'percent'" class="detail-row">
              <span class="label">代理单笔费</span>
              <span class="value">{{ formatCnyYuan(order.agentSingleFee) }}</span>
            </div>
            <div class="detail-row">
              <span class="label">代理佣金</span>
              <span class="value cost">{{ formatCnyYuan(order.agentCommission) }}</span>
            </div>
            <div class="detail-row">
              <span class="label">平台净收益</span>
              <span class="value income">{{ formatCnyYuan(order.income) }}</span>
            </div>
          </div>
        </div>

        <!-- 回调 & 跳转 -->
        <div class="detail-card">
          <div class="detail-card-title">回调 & 跳转</div>
          <div class="detail-rows">
            <div class="detail-row">
              <span class="label">客户端 IP</span>
              <span class="value mono">{{ order.clientIp || '-' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">通知地址</span>
              <span class="value mono small">{{ order.notifyUrl || '-' }}</span>
            </div>
            <div v-if="order.payUrl" class="detail-row">
              <span class="label">支付链接</span>
              <a :href="order.payUrl" target="_blank" class="value link">{{ order.payUrl }}</a>
            </div>
          </div>
        </div>

        <!-- 原始报文 -->
        <div v-if="order.requestPayload || order.callbackPayload" class="detail-card full-width">
          <div class="detail-card-title">原始报文</div>
          <div class="detail-rows">
            <div v-if="order.requestPayload" class="detail-row col">
              <span class="label">下单请求</span>
              <pre class="payload-pre">{{ formatJson(order.requestPayload) }}</pre>
            </div>
            <div v-if="order.callbackPayload" class="detail-row col">
              <span class="label">三方回调</span>
              <pre class="payload-pre">{{ formatJson(order.callbackPayload) }}</pre>
            </div>
          </div>
        </div>
      </div>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <div class="action-btns">
          <el-button
            v-if="order?.cashierUrl"
            type="primary"
            plain
            @click="copyText(order.cashierUrl)"
          >复制链接</el-button>
          <el-button
            v-if="!cashierOrder && canForward && order && canShowOrderForward(order)"
            type="primary"
            popper-class="ch-dropdown"
          :loading="forwardChannelsLoading"
            @click="openForwardSubDialog"
          >转发</el-button>
          <el-button
            v-if="canMatchReview && order && hasMatchAction(order, 'upload-proof')"
            type="primary"
            :loading="reviewing === 'upload'"
            @click="handleUploadProof"
          >上传凭证</el-button>
          <el-button
            v-if="canMatchReview && order && hasMatchAction(order, 'direct-success')"
            type="success"
            :loading="reviewing === 'direct'"
            @click="handleDirectSuccess"
          >强制成功</el-button>
          <el-button
            v-if="canMatchReview && order && hasMatchAction(order, 'supplement')"
            type="warning"
            :loading="reviewing === 'supplement'"
            @click="handleSupplement"
          >补单</el-button>
          <el-button
            v-if="canMatchReview && order && canShowPayMatchFail(order)"
            type="danger"
            :loading="reviewing === 'fail'"
            @click="handleMatchFail"
          >失败</el-button>
          <el-button
            v-if="canMatchReview && order && hasMatchReviewAction(order, 'approve')"
            type="success"
            :loading="reviewing === 'approve'"
            @click="handleMatchApprove"
          >审核通过</el-button>
          <el-button
            v-if="canMatchReview && order && hasMatchReviewAction(order, 'mark-abnormal')"
            type="warning"
            :loading="reviewing === 'abnormal'"
            @click="handleMatchAbnormal"
          >异常</el-button>
          <el-button
            v-if="canMatchReview && order && hasMatchReviewAction(order, 'reject')"
            type="danger"
            :loading="reviewing === 'reject'"
            @click="handleMatchReject"
          >审核驳回</el-button>
          <el-button
            v-if="!cashierOrder && canMarkSuccess && order && canShowPayMarkSuccess(order)"
            type="success"
            :loading="marking === 'success'"
            @click="handleMarkSuccess"
          >成功</el-button>
          <el-button
            v-if="!cashierOrder && canMarkFailed && order && canShowPayMarkFailed(order)"
            type="danger"
            :loading="marking === 'failed'"
            @click="handleMarkFailed"
          >失败</el-button>
          <el-button
            v-if="!cashierOrder && canAdjustAmount && order && canShowPayAdjustAmount(order)"
            type="warning"
            :loading="adjusting"
            @click="openAdjustDialog"
          >调额入账</el-button>
          <el-button
            v-if="canNotifyRetry && order && canShowPayNotifyRetry(order)"
            type="warning"
            :loading="retrying"
            @click="handleNotifyRetry"
          >重推回调</el-button>
          <el-button
            v-if="canReverse && order && canShowPayReverse(order)"
            type="danger"
            :loading="reversing"
            @click="handleReverse"
          >冲正</el-button>
          <el-button
            v-if="!cashierOrder && canReverse && order && canShowPayRefund(order, latestRefundStatus)"
            type="danger"
            plain
            :loading="refundSubmitting"
            @click="handleRefund"
          >退款</el-button>
          <el-button
            v-if="!cashierOrder && canReverse && order && canShowPayRefundSync(order, latestRefundStatus)"
            type="warning"
            :loading="refundSyncing"
            @click="handleSyncRefund"
          >同步退款结果</el-button>
          <el-button
            v-if="canManage && order"
            type="info"
            :loading="remarkSaving"
            @click="openRemarkDialog"
          >备注</el-button>
          <el-button
            v-if="canManage && order && canShowOrderRepair(order.status)"
            type="warning"
            plain
            :loading="repairing"
            @click="handleRepair"
          >人工补单</el-button>
          <el-button
            v-if="canViewRepairLog && platformOrderNo"
            type="info"
            plain
            @click="openRepairLogs"
          >补单记录</el-button>
          <el-button
            v-if="canOpLog && platformOrderNo"
            type="info"
            plain
            @click="openOpLogs"
          >操作记录</el-button>
          <el-tooltip
            v-if="canShowCashierScammerButton(order, canBlacklist && cashierOrder)"
            :disabled="!!cashierScammerPayer(order)"
            content="无付款方 userId"
            placement="top"
          >
            <span class="scammer-action">
              <el-button
                type="danger"
                plain
                :disabled="cashierScammerButtonDisabled(order)"
                :loading="blacklisting"
                @click="handleMarkScammer"
              >{{ cashierScammerButtonLabel(order) }}</el-button>
              <el-tag v-if="cashierScammerShowBlacklistedTag(order)" type="info" size="small">已拉黑</el-tag>
            </span>
          </el-tooltip>
        </div>
        <el-button @click="visible = false">关闭</el-button>
      </div>
    </template>
  </el-dialog>

  <!-- 转发通道选择子弹窗 -->
  <el-dialog v-model="forwardDialogVisible" title="手动转发订单" width="520px" :close-on-click-modal="false" append-to-body>
    <p class="dialog-tip">选择目标通道后提交，订单将重新提交至所选三方供应商。</p>
    <div class="fd-select-row">
      <el-select
        v-model="forwardChannelId"
        placeholder="请选择目标通道"
        style="flex:1"
        popper-class="ch-dropdown"
          :loading="forwardChannelsLoading"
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
        :loading="syncingForwardBalance"
        @click="syncForwardBalance"
        title="同步供应商余额"
      >查余额</el-button>
    </div>
    <p v-if="!forwardChannelsLoading && forwardChannels.length === 0" class="dialog-empty">暂无可用通道</p>
    <template #footer>
      <el-button @click="forwardDialogVisible = false">取消</el-button>
      <el-button
        type="primary"
        :disabled="!forwardChannelId || forwardChannels.length === 0"
        :loading="forwarding"
        @click="confirmForward"
      >确认转发</el-button>
    </template>
  </el-dialog>

  <OrderOpLogsDialog ref="opLogsDialogRef" :fetch-logs="payApi.getOpLogs" />
  <OrderRepairLogsDialog ref="repairLogsDialogRef" order-type="pay" />
  <CashierAbnormalReasonDialog ref="abnormalReasonDialogRef" />
  <CashierRejectDialog ref="rejectDialogRef" />
  <CashierProofUploadDialog ref="proofUploadRef" />
  <ProofImageViewer ref="proofViewerRef" />

  <el-dialog
    v-model="adjustDialogVisible"
    title="调额入账"
    width="480px"
    :close-on-click-modal="false"
    append-to-body
    @closed="resetAdjustDialog"
  >
    <p v-if="order" class="adjust-origin">原订单金额：<strong>{{ formatCnyYuan(order.amount) }}</strong></p>
    <el-form label-width="120px">
      <el-form-item label="需要入账的金额" required>
        <el-input-number
          v-model="adjustAmountValue"
          :min="0.01"
          :max="order?.amount ?? undefined"
          :precision="2"
          :step="1"
          style="width: 100%"
        />
      </el-form-item>
    </el-form>
    <el-alert type="error" :closable="false" show-icon title="此操作不会给商户发送回调！！！请注意通知商户" />
    <p class="adjust-hint">系统将按新金额自动计算并扣除手续费，订单将标记为成功（不可逆）。</p>
    <template #footer>
      <el-button @click="adjustDialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="adjusting" @click="confirmAdjustAmount">确认入账</el-button>
    </template>
  </el-dialog>

  <el-dialog v-model="remarkDialogVisible" title="修改订单备注" width="400px" :close-on-click-modal="false" append-to-body>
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

  <ReceiptMailPreviewDialog ref="receiptMailRef" />
</template>

<script setup lang="ts">
import { ref, computed, onBeforeUnmount, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Message } from '@element-plus/icons-vue'
import { copyText } from '@/utils/clipboard'
import StatusTag from './components/StatusTag.vue'
import OrderOpLogsDialog from '@/components/order/OrderOpLogsDialog.vue'
import OrderRepairLogsDialog from '@/components/order/OrderRepairLogsDialog.vue'
import PayerRecentReceipts from '@/components/order/PayerRecentReceipts.vue'
import PayerNameBlacklistHint from '@/components/order/PayerNameBlacklistHint.vue'
import CashierBehaviorHints from '@/components/order/CashierBehaviorHints.vue'
import CashierAbnormalReasonDialog from '@/components/order/CashierAbnormalReasonDialog.vue'
import CashierRejectDialog from '@/components/order/CashierRejectDialog.vue'
import CashierProofUploadDialog from '@/components/order/CashierProofUploadDialog.vue'
import ProofImageViewer from '@/components/order/ProofImageViewer.vue'
import CashierAiAnalysis from '@/components/order/CashierAiAnalysis.vue'
import ReceiptMailPreviewDialog from '@/components/order/ReceiptMailPreviewDialog.vue'
import CashierEventTimeline from '@/views/pay/components/CashierEventTimeline.vue'
import { payApi } from '@/api/pay'
import {
  fetchProofBlobUrl,
  isDirectProofUrl,
  loadProofDisplayEntries,
  PROOF_DIRECT_TIMEOUT_MS,
  revokeProofUrls,
  type ProofDisplayEntry,
} from '@/utils/proofDisplay'
import { useAuthStore } from '@/stores/auth'
import { paySupplierApi } from '@/api/supplier'
import type { PayOrder, PayOrderRefund, AvailableChannel } from '@/types'
import { canShowOrderForward, canShowPayNotifyRetry, canShowPayMarkSuccess, canShowPayMarkFailed, canShowPayAdjustAmount, canShowPayReverse, canShowPayRefund, canShowPayRefundSync, canShowPayMatchFail, canShowOrderRepair, confirmOrderRepair, directSuccessConfirmText, formatCashierStatsTime, hasMatchReviewAction, hasMatchAction, isCodeMerchantMatch, isPayTestOrder, isOrderConcurrentConflict, axiosErrorMessage, isHttpLink, lastAbnormalRemark, matchApproveConfirmText, matchFailConfirmText, matchRejectHint, payRefundStatusLabel, payRefundTagType, supplementConfirmText, withdrawSourceLabel, confirmPayReverseDeductMerchant } from '@/utils/order'
import { canRetryCashierAi } from '@/utils/cashierAi'
import { blacklistCashierPayer, canShowCashierScammerButton, cashierScammerButtonDisabled, cashierScammerButtonLabel, cashierScammerPayer, cashierScammerShouldMarkClicked, cashierScammerShowBlacklistedTag, confirmCashierPayerBlacklist } from '@/utils/cashierPayerBlacklist'
import { withdrawPayMethodLabel } from '@/utils/product'
import { formatBackendCnyYuan, formatCnyYuan } from '@/utils/amountFormat'

const emit = defineEmits<{ refreshList: [] }>()

const authStore = useAuthStore()
const canViewReceipt = computed(() => authStore.hasPermission('cashier.receipt_mail.view'))
const visible = ref(false)
const loading = ref(false)
const cashierOrder = ref(false)
const showCashierEvents = computed(() => cashierOrder.value || !!order.value?.cashierUrl)
const order = ref<PayOrder | null>(null)
const receiptMailRef = ref<InstanceType<typeof ReceiptMailPreviewDialog> | null>(null)
const platformOrderNo = ref('')
const retrying = ref(false)
const marking = ref<'success' | 'failed' | null>(null)
const reviewing = ref<'approve' | 'reject' | 'abnormal' | 'fail' | 'upload' | 'direct' | 'supplement' | null>(null)
const reversing = ref(false)
const renaming = ref(false)
const refunds = ref<PayOrderRefund[]>([])
const refundSubmitting = ref(false)
const refundSyncing = ref(false)
const latestRefundStatus = computed(() => refunds.value[0]?.status ?? null)

const canOperateOrders = computed(() => !authStore.isSuperAdmin)
const canNotifyRetry = computed(() => canOperateOrders.value && authStore.hasPermission('pay.order.notify_retry'))
const canForward = computed(() => canOperateOrders.value && authStore.hasPermission('pay.order.forward'))
const canMarkSuccess = computed(() => canOperateOrders.value && authStore.hasPermission('pay.order.mark_success'))
const canMarkFailed = computed(() => canOperateOrders.value && authStore.hasPermission('pay.order.mark_failed'))
const canAdjustAmount = computed(() => canOperateOrders.value && authStore.hasPermission('pay.order.adjust_amount'))
const canReverse = computed(() => canOperateOrders.value && authStore.hasPermission('pay.order.reverse'))
const canOpLog = computed(() => authStore.hasPermission('pay.order.op_log'))
const canManage = computed(() => canOperateOrders.value && authStore.hasPermission('pay.order.manage'))
const canViewRepairLog = computed(() => authStore.hasPermission('pay.order.view'))
const canMatchReview = computed(() => canOperateOrders.value && authStore.hasPermission('pay.order.match_review'))
const canBlacklist = computed(() => canOperateOrders.value && authStore.hasPermission('cashier.blacklist.manage'))
const blacklisting = ref(false)
const canRetryAi = computed(() => canMatchReview.value && canRetryCashierAi(order.value))
const retryingAi = ref(false)

const adjustDialogVisible = ref(false)
const adjustAmountValue = ref(0)
const adjusting = ref(false)

const remarkDialogVisible = ref(false)
const remarkText = ref('')
const remarkSaving = ref(false)

const opLogsDialogRef = ref<InstanceType<typeof OrderOpLogsDialog> | null>(null)
const repairLogsDialogRef = ref<InstanceType<typeof OrderRepairLogsDialog> | null>(null)
const repairing = ref(false)
const abnormalReasonDialogRef = ref<InstanceType<typeof CashierAbnormalReasonDialog> | null>(null)
const rejectDialogRef = ref<InstanceType<typeof CashierRejectDialog> | null>(null)
const proofUploadRef = ref<InstanceType<typeof CashierProofUploadDialog> | null>(null)
const proofViewerRef = ref<InstanceType<typeof ProofImageViewer> | null>(null)
const forwardDialogVisible = ref(false)
const forwardChannelId = ref<number | undefined>(undefined)
const forwardChannels = ref<AvailableChannel[]>([])
const syncingForwardBalance = ref(false)

const selectedForwardChannel = computed(() =>
  forwardChannels.value.find(c => c.id === forwardChannelId.value),
)

async function syncForwardBalance() {
  const ch = selectedForwardChannel.value
  if (!ch) return
  syncingForwardBalance.value = true
  try {
    const balance = await paySupplierApi.syncBalance(ch.supplierId)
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
const forwardChannelsLoading = ref(false)
const forwarding = ref(false)
const proofEntries = ref<ProofDisplayEntry[]>([])
const proofUrls = computed(() => proofEntries.value.map(item => item.url).filter(Boolean))
const proofLoading = ref(false)
let proofLoadSeq = 0
let proofDirectTimers: number[] = []

function clearProofDirectTimers() {
  for (const timer of proofDirectTimers) window.clearTimeout(timer)
  proofDirectTimers = []
}

function revokeProof() {
  proofLoadSeq += 1
  clearProofDirectTimers()
  proofViewerRef.value?.close()
  revokeProofUrls(proofEntries.value.map(item => item.url))
  proofEntries.value = []
  proofLoading.value = false
}

function armProofDirectTimers() {
  clearProofDirectTimers()
  for (const entry of proofEntries.value) {
    if (!isDirectProofUrl(entry.url)) continue
    const url = entry.url
    proofDirectTimers.push(window.setTimeout(() => {
      void fallbackProofByUrl(url)
    }, PROOF_DIRECT_TIMEOUT_MS))
  }
}

function onProofImageError(index: number) {
  const url = proofEntries.value[index]?.url
  if (url) void fallbackProofByUrl(url)
}

async function fallbackProofByUrl(url: string) {
  const index = proofEntries.value.findIndex(item => item.url === url)
  const current = index >= 0 ? proofEntries.value[index] : null
  const orderNo = order.value?.platformOrderNo
  if (!current || !orderNo || !isDirectProofUrl(current.url)) return
  const seq = proofLoadSeq
  const blobUrl = await fetchProofBlobUrl(
    (file) => payApi.getProofImage(orderNo, file),
    current.file,
  )
  if (seq !== proofLoadSeq) {
    if (blobUrl) URL.revokeObjectURL(blobUrl)
    return
  }
  const latest = proofEntries.value.findIndex(item => item.url === url)
  if (latest < 0) {
    if (blobUrl) URL.revokeObjectURL(blobUrl)
    return
  }
  if (!blobUrl) {
    proofEntries.value = proofEntries.value.filter((_, i) => i !== latest)
    return
  }
  const next = [...proofEntries.value]
  next[latest] = { file: current.file, url: blobUrl }
  proofEntries.value = next
}

async function loadMatchExtras(detail: PayOrder) {
  revokeProof()
  if (!detail.matchProofPath && !detail.matchProofImages?.length) return
  const seq = proofLoadSeq
  proofLoading.value = true
  try {
    const entries = await loadProofDisplayEntries({
      images: detail.matchProofImages,
      proofPath: detail.matchProofPath,
      fetchBlob: (file) => payApi.getProofImage(detail.platformOrderNo, file),
    })
    if (seq !== proofLoadSeq) {
      revokeProofUrls(entries.map(item => item.url))
      return
    }
    proofEntries.value = entries
    armProofDirectTimers()
  } finally {
    if (seq === proofLoadSeq) proofLoading.value = false
  }
}

function openOpLogs() {
  if (platformOrderNo.value) opLogsDialogRef.value?.open(platformOrderNo.value)
}

function openRepairLogs() {
  if (platformOrderNo.value) repairLogsDialogRef.value?.open(platformOrderNo.value)
}

async function handleRepair() {
  if (!order.value || !canShowOrderRepair(order.value.status)) return
  repairing.value = true
  try {
    if (await confirmOrderRepair('pay', order.value.platformOrderNo)) reload()
  } finally {
    repairing.value = false
  }
}

async function loadRefunds(orderNo: string, status?: string | null) {
  if (cashierOrder.value || (status !== 'success' && status !== 'reversed')) {
    refunds.value = []
    return
  }
  try {
    refunds.value = await payApi.listRefunds(orderNo)
  } catch {
    refunds.value = []
  }
}

async function open(orderNo: string, opts?: { cashier?: boolean }) {
  cashierOrder.value = !!opts?.cashier
  platformOrderNo.value = orderNo
  order.value = null
  refunds.value = []
  visible.value = true
  loading.value = true
  try {
    order.value = await payApi.getOrderDetail(orderNo)
    if (order.value) {
      if (order.value.matchProofPath || order.value.matchProofImages?.length) proofLoading.value = true
      void loadMatchExtras(order.value)
      await loadRefunds(orderNo, order.value.status)
      startAiPoll()
    }
  } catch {
    ElMessage.error('加载订单详情失败')
  } finally {
    loading.value = false
  }
}

async function handleNotifyRetry() {
  retrying.value = true
  try {
    await payApi.notifyRetry(platformOrderNo.value)
    ElMessage.success('回调重推已触发，请稍后查看结果')
    reload()
  } catch {
    ElMessage.error('重推失败，请稍后重试')
  } finally {
    retrying.value = false
  }
}

async function openForwardSubDialog() {
  forwardChannelId.value = undefined
  forwardChannels.value = []
  forwardDialogVisible.value = true
  forwardChannelsLoading.value = true
  try {
    forwardChannels.value = await payApi.getAvailableChannels(platformOrderNo.value)
  } catch {
    ElMessage.error('获取可用通道失败')
  } finally {
    forwardChannelsLoading.value = false
  }
}

async function confirmForward() {
  if (!forwardChannelId.value) return
  forwarding.value = true
  try {
    await payApi.forward(platformOrderNo.value, forwardChannelId.value, order.value?.status)
    ElMessage.success('转发成功，订单已重新提交至三方')
    forwardDialogVisible.value = false
    reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) reload()
    else ElMessage.error('转发失败，请稍后重试')
  } finally {
    forwarding.value = false
  }
}

async function handleUploadProof() {
  if (!order.value || !hasMatchAction(order.value, 'upload-proof')) return
  const files = await proofUploadRef.value?.prompt()
  if (!files?.length) return
  reviewing.value = 'upload'
  try {
    await payApi.matchUploadProof(platformOrderNo.value, files, order.value.status)
    ElMessage.success('凭证已上传，订单进入待审核')
    reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err) && !axiosErrorMessage(err).includes('凭证保存失败')) reload()
  } finally {
    reviewing.value = null
  }
}

async function handleDirectSuccess() {
  if (!order.value || !hasMatchAction(order.value, 'direct-success')) return
  try {
    await ElMessageBox.confirm(
      directSuccessConfirmText(order.value),
      '强制成功',
      { type: 'warning', confirmButtonText: '确认成功', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  reviewing.value = 'direct'
  try {
    await payApi.matchDirectSuccess(platformOrderNo.value, order.value.status)
    ElMessage.success('已强制标记成功')
    reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) reload()
  } finally {
    reviewing.value = null
  }
}

async function handleSupplement() {
  if (!order.value || !hasMatchAction(order.value, 'supplement')) return
  try {
    await ElMessageBox.confirm(
      supplementConfirmText(order.value),
      '补单',
      { type: 'warning', confirmButtonText: '确认补单', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  reviewing.value = 'supplement'
  try {
    await payApi.supplement(platformOrderNo.value, order.value.status)
    ElMessage.success('补单成功')
    reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err) || axiosErrorMessage(err).includes('并发冲突')) reload()
  } finally {
    reviewing.value = null
  }
}

async function handleMatchFail() {
  if (!order.value || !canShowPayMatchFail(order.value)) return
  let reason = ''
  try {
    const { value } = await ElMessageBox.prompt(
      matchFailConfirmText(order.value),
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
  reviewing.value = 'fail'
  try {
    await payApi.matchFail(platformOrderNo.value, reason, order.value.status)
    ElMessage.success('已标记失败')
    reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) reload()
  } finally {
    reviewing.value = null
  }
}

async function handleMatchApprove() {
  try {
    await ElMessageBox.confirm(matchApproveConfirmText(order.value ?? {}), '审核通过', {
      type: 'warning',
      confirmButtonText: '确认通过',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  reviewing.value = 'approve'
  try {
    await payApi.matchApprove(platformOrderNo.value, order.value?.status)
    ElMessage.success('审核已通过')
    reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) reload()
  } finally {
    reviewing.value = null
  }
}

async function handleMatchAbnormal() {
  const input = await abnormalReasonDialogRef.value?.prompt(order.value?.matchAbnormalRemark || '', !!order.value?.matchAbnormalShowReceipt, !!order.value?.matchAbnormalForbidUpload)
  const remark = input?.remark.trim() ?? ''
  if (!remark) return
  reviewing.value = 'abnormal'
  try {
    await payApi.matchAbnormal(platformOrderNo.value, remark, order.value?.status, input?.showReceiptUpload, input?.note, input?.forbidMemberUpload)
    ElMessage.success('已标记异常')
    reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) reload()
  } finally {
    reviewing.value = null
  }
}

async function handleMatchReject() {
  const input = await rejectDialogRef.value?.prompt(order.value ? matchRejectHint(order.value) : undefined)
  if (!input?.reason) return
  reviewing.value = 'reject'
  try {
    await payApi.matchReject(platformOrderNo.value, input.reason, order.value?.status, input.remark)
    ElMessage.success('已驳回')
    reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) reload()
  } finally {
    reviewing.value = null
  }
}

async function handleMarkSuccess() {
  try {
    await ElMessageBox.confirm('确认将此订单标记为成功？此操作不可逆，商户将收到支付成功回调。', '标记成功', {
      type: 'warning',
      confirmButtonText: '确认标记',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  marking.value = 'success'
  try {
    await payApi.markSuccess(platformOrderNo.value, order.value?.status)
    ElMessage.success('已标记为成功')
    reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) reload()
    else ElMessage.error('操作失败，请稍后重试')
  } finally {
    marking.value = null
  }
}

async function handleMarkFailed() {
  let reason = ''
  try {
    const { value } = await ElMessageBox.prompt(
      '请输入失败原因（将通知商户，操作不可逆）。刚转发至三方的订单，5 分钟内不可强制标记失败。',
      '标记失败',
      {
        inputPlaceholder: '请输入失败原因',
        confirmButtonText: '确认标记',
        cancelButtonText: '取消',
        type: 'warning',
        inputValidator: (v) => (v?.trim() ? true : '失败原因不能为空'),
      },
    )
    reason = value?.trim() ?? ''
  } catch {
    return
  }
  marking.value = 'failed'
  try {
    await payApi.markFailed(platformOrderNo.value, reason, order.value?.status)
    ElMessage.success('已标记为失败')
    reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) reload()
  } finally {
    marking.value = null
  }
}

function openAdjustDialog() {
  if (!order.value) return
  adjustAmountValue.value = order.value.amount
  adjustDialogVisible.value = true
}

function resetAdjustDialog() {
  adjustAmountValue.value = 0
}

async function confirmAdjustAmount() {
  if (!order.value) return
  const amount = adjustAmountValue.value
  if (!amount || amount <= 0) {
    ElMessage.warning('调额金额必须大于 0')
    return
  }
  if (amount > order.value.amount) {
    ElMessage.warning(`调额金额不能超过原订单金额（${formatCnyYuan(order.value.amount)}）`)
    return
  }
  adjusting.value = true
  try {
    await payApi.adjustAmount(platformOrderNo.value, amount, order.value.status)
    ElMessage.success('调额入账成功')
    adjustDialogVisible.value = false
    reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) reload()
  } finally {
    adjusting.value = false
  }
}

function notifyRefundResult(row: PayOrderRefund) {
  if (row.status === 'refunded') {
    ElMessage.success('已退款，订单已冲正')
    return
  }
  if (row.status === 'failed') {
    ElMessage.error(row.resultMessage?.trim() || '退款失败')
    return
  }
  const detail = row.resultMessage?.trim()
  ElMessage.warning(detail && detail !== 'OK' ? detail : '已提交退款，请稍后同步结果')
}

async function handleRefund() {
  if (!order.value || refundSubmitting.value) return
  let reason = ''
  try {
    const { value } = await ElMessageBox.prompt(
      '确认向通道发起整单退款？通道确认后退回订单金额，订单会冲正。',
      '退款',
      {
        inputPlaceholder: '请填写退款原因',
        confirmButtonText: '确认退款',
        cancelButtonText: '取消',
        inputValidator: (val) => {
          const text = (val ?? '').trim()
          if (!text) return '请填写退款原因'
          if (text.length > 255) return '退款原因不能超过 255 个字符'
          return true
        },
      },
    )
    reason = value.trim()
  } catch {
    return
  }
  refundSubmitting.value = true
  try {
    const result = await payApi.refund(platformOrderNo.value, reason, order.value.status)
    notifyRefundResult(result)
    await reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) reload()
  } finally {
    refundSubmitting.value = false
  }
}

async function handleSyncRefund() {
  const refundNo = refunds.value[0]?.refundNo
  if (!refundNo || refundSyncing.value) return
  refundSyncing.value = true
  try {
    const result = await payApi.syncRefund(refundNo)
    notifyRefundResult(result)
    await reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) reload()
  } finally {
    refundSyncing.value = false
  }
}

async function handleReverse() {
  if (order.value && isPayTestOrder(order.value.isTest)) {
    ElMessage.warning('测试订单无需冲正')
    return
  }
  const deductMerchantBalance = await confirmPayReverseDeductMerchant()
  if (deductMerchantBalance == null) return
  reversing.value = true
  try {
    await payApi.reverse(platformOrderNo.value, order.value?.status, deductMerchantBalance)
    ElMessage.success('冲正成功')
    reload()
  } catch (err) {
    if (isOrderConcurrentConflict(err)) reload()
    else ElMessage.error('冲正失败，请稍后重试')
  } finally {
    reversing.value = false
  }
}

async function editPayerName() {
  if (!order.value || renaming.value) return
  let realName = ''
  try {
    const { value } = await ElMessageBox.prompt(
      '按转账凭证填写正确的付款人姓名。保存后，该会员下次下单会自动带出新姓名。',
      '修改付款人',
      {
        inputValue: order.value.payerRealName || '',
        inputPlaceholder: '付款人真实姓名',
        confirmButtonText: '保存',
        cancelButtonText: '取消',
        inputValidator: (val) => {
          const name = val.trim()
          if (!name) return '请填写付款人真实姓名'
          if (name.length > 60) return '付款人真实姓名不能超过 60 个字符'
          return true
        },
      },
    )
    realName = value.trim()
  } catch {
    return
  }
  if (realName === (order.value.payerRealName || '').trim()) return
  renaming.value = true
  try {
    await payApi.updatePayerRealName(order.value.platformOrderNo, realName)
    ElMessage.success('已修改付款人姓名')
    await reload()
  } finally {
    renaming.value = false
  }
}

function openRemarkDialog() {
  remarkText.value = order.value?.remark ?? ''
  remarkDialogVisible.value = true
}

async function handleSaveRemark() {
  remarkSaving.value = true
  try {
    await payApi.updateRemark(platformOrderNo.value, remarkText.value.trim() || '')
    ElMessage.success('备注已更新')
    remarkDialogVisible.value = false
    await reload()
  } finally {
    remarkSaving.value = false
  }
}

async function handleMarkScammer() {
  const current = order.value
  if (!current || cashierScammerButtonDisabled(current) || blacklisting.value) return
  if (!(await confirmCashierPayerBlacklist(current))) return
  blacklisting.value = true
  try {
    const closed = await blacklistCashierPayer(current)
    if (closed && order.value) {
      order.value.payerBlacklisted = true
      if (cashierScammerShouldMarkClicked(current, closed.cancelled)) {
        order.value.scamMarkedAt = order.value.scamMarkedAt || new Date().toISOString()
      }
      emit('refreshList')
      if (closed.cancelled.includes(current.platformOrderNo)) await reload()
    }
  } finally {
    blacklisting.value = false
  }
}

async function retryAi() {
  if (!order.value || retryingAi.value) return
  retryingAi.value = true
  try {
    await payApi.retryAiReview(order.value.platformOrderNo)
    ElMessage.success('已重新提交分析')
    await reload()
  } catch {
    await reload()
  } finally {
    retryingAi.value = false
  }
}

async function reload() {
  loading.value = true
  try {
    order.value = await payApi.getOrderDetail(platformOrderNo.value)
    if (order.value) {
      if (order.value.matchProofPath || order.value.matchProofImages?.length) proofLoading.value = true
      void loadMatchExtras(order.value)
      await loadRefunds(platformOrderNo.value, order.value.status)
      startAiPoll()
    }
    emit('refreshList')
  } catch {
    // ignore
  } finally {
    loading.value = false
  }
}

function formatJson(raw: string | null | undefined): string {
  if (!raw) return ''
  try { return JSON.stringify(JSON.parse(raw), null, 2) } catch { return raw }
}

let aiPollTimer: ReturnType<typeof setInterval> | null = null

function stopAiPoll() {
  if (aiPollTimer) {
    clearInterval(aiPollTimer)
    aiPollTimer = null
  }
}

function startAiPoll() {
  stopAiPoll()
  if (!visible.value || order.value?.matchAiStatus !== 'pending') return
  aiPollTimer = setInterval(() => { void refreshAi() }, 5000)
}

async function refreshAi() {
  if (!visible.value || !order.value || order.value.matchAiStatus !== 'pending') {
    stopAiPoll()
    return
  }
  try {
    const detail = await payApi.getOrderDetail(platformOrderNo.value)
    if (!visible.value || !order.value) return
    order.value = detail
    if (detail.matchAiStatus !== 'pending') stopAiPoll()
  } catch { /* 分析中刷新失败时保留当前结果，下次再试 */ }
}

watch(visible, (open) => {
  if (open) startAiPoll()
  else stopAiPoll()
})

onBeforeUnmount(() => {
  stopAiPoll()
  revokeProof()
})

defineExpose({ open })
</script>

<style scoped>
.order-no-with-mail,
.status-with-scam {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.detail-body {
  max-height: 65vh;
  overflow-y: auto;
  padding-right: 4px;
}

.detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.detail-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 18px 20px;
}

.detail-card.full-width {
  grid-column: span 2;
}

.detail-card-title {
  font-size: 13px;
  font-weight: 600;
  color: #334155;
  margin-bottom: 14px;
  padding-bottom: 10px;
  border-bottom: 1px solid #e2e8f0;
}

.detail-rows {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.detail-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.label {
  font-size: 12px;
  color: #334155;
  width: 96px;
  flex-shrink: 0;
}

.value {
  font-size: 13px;
  color: #1e293b;
}
.payer-name-value {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.payer-stats-recent { color: #b45309; font-weight: 650; }
.payer-stats-zero .label,
.payer-stats-zero .value { color: #dc2626; font-weight: 650; }
.value.cancel-count { color: #b45309; font-weight: 600; }

.value.mono {
  font-family: 'Courier New', monospace;
  font-size: 12px;
  color: #475569;
  word-break: break-all;
}

.value.small {
  font-size: 11px;
  word-break: break-all;
}

.value.amount {
  font-size: 18px;
  font-weight: 700;
  color: #2563eb;
}

.value.link {
  font-size: 12px;
  color: #2563eb;
  word-break: break-all;
}

.value.fee  { color: #f59e0b; font-weight: 600; }
.value.cost { color: #f87171; font-weight: 600; }
.value.income { color: #10b981; font-weight: 600; }
.text-muted { color: #334155; font-size: 13px; }

.detail-row.col {
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}

.payload-pre {
  font-family: 'Courier New', monospace;
  font-size: 11px;
  color: #334155;
  background: #0f172a;
  border-radius: 6px;
  padding: 12px;
  width: 100%;
  overflow-x: auto;
  white-space: pre-wrap;
  word-break: break-all;
  margin: 0;
}

.dialog-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.action-btns {
  display: flex;
  gap: 8px;
}

.scammer-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

@media (max-width: 768px) {
  .detail-grid {
    grid-template-columns: 1fr;
  }
  .detail-card.full-width {
    grid-column: auto;
  }
  .dialog-footer,
  .action-btns {
    flex-wrap: wrap;
    gap: 8px;
  }
}

.dialog-tip  { color: #334155; font-size: 13px; margin-bottom: 12px; }
.dialog-empty { color: #f59e0b; font-size: 13px; margin-top: 8px; }
.adjust-origin { margin: 0 0 16px; font-size: 14px; color: #475569; }
.adjust-hint { margin: 12px 0 0; font-size: 13px; color: #334155; line-height: 1.5; }
.fd-select-row { display: flex; gap: 8px; align-items: center; }
.ch-option { display: flex; flex-direction: column; gap: 1px; padding: 2px 0; }
.ch-name { font-size: 13px; color: #1e293b; }
.ch-meta { font-size: 11px; color: #334155; }
.ch-ok { color: #16a34a; font-weight: 600; }
.ch-low { color: #dc2626; font-weight: 600; }
.proof-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; width: 100%; }
.proof-img { display: block; width: 100%; height: 180px; object-fit: contain; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; cursor: zoom-in; }
.proof-empty { margin: 0; color: #334155; font-size: 13px; }
.resubmit-tip {
  margin-bottom: 10px;
  padding: 8px 12px;
  border-radius: 8px;
  background: #fff7e6;
  color: #ad6800;
  font-size: 13px;
  font-weight: 600;
}
</style>
