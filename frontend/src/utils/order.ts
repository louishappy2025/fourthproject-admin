import { ElMessage, ElMessageBox } from 'element-plus'
import { repairOrder } from '@/api/orderRepair'

/** 支行字段在支付宝付款码时是链接 */
export function isHttpLink(value?: string | null) {
  return /^https?:\/\//i.test((value ?? '').trim())
}

/** 会员重新上传后，当前异常说明已清空，仍展示最近一次异常说明 */
export function lastAbnormalRemark(row: {
  matchAbnormalRemark?: string | null
  matchLastAbnormalRemark?: string | null
}) {
  const last = row.matchLastAbnormalRemark?.trim() || ''
  if (!last) return ''
  const current = row.matchAbnormalRemark?.trim() || ''
  if (last === current) return ''
  return last
}

/** 代付来源：系统名和代付商户都有时显示「系统 · 商户」，只有系统名时只显示系统名；都没有则不展示 */
export function withdrawSourceLabel(
  row: { withdrawMerchantName?: string | null; withdrawTenantName?: string | null },
) {
  const system = row.withdrawTenantName?.trim() || ''
  const merchant = row.withdrawMerchantName?.trim() || ''
  if (system && merchant) return `${system} · ${merchant}`
  return system || merchant
}

/** 下拉里与当前系统相同的项显示为本系统 */
export function sourceSystemLabel(id: number, name?: string | null, currentTenantId?: number | null) {
  if (currentTenantId != null && Number(id) === Number(currentTenantId)) return '本系统'
  return name?.trim() || ''
}

/** 订单写操作查询参数：expectedStatus = 页面当前展示的 status（docs/api-order.md 3.0） */
export function orderWriteConfig(
  expectedStatus?: string | null,
  extra?: Record<string, string | number | boolean | null | undefined>,
) {
  const params: Record<string, string | number | boolean> = {}
  if (expectedStatus) params.expectedStatus = expectedStatus
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      if (value !== undefined && value !== null) params[key] = value
    }
  }
  return Object.keys(params).length ? { params } : {}
}

/** 代收冲正：是=扣商户余额，否=不扣只改状态；点关闭则中止（docs/api-order.md 3.9A） */
export async function confirmPayReverseDeductMerchant(): Promise<boolean | null> {
  try {
    await ElMessageBox.confirm('是否扣除商户余额', '是否扣除商户余额', {
      type: 'warning',
      confirmButtonText: '是',
      cancelButtonText: '否',
      distinguishCancelAndClose: true,
      closeOnClickModal: false,
    })
    return true
  } catch (action) {
    if (action === 'cancel') return false
    return null
  }
}

/** 409 状态过期/他人操作中，或 503 锁服务不可用 */
export function isOrderConcurrentConflict(err: unknown): boolean {
  const status = (err as { response?: { status?: number } })?.response?.status
  return status === 409 || status === 503
}

/** 代付手动转发：提交前订单已被收银台撮合或已转发，未提交三方（docs 3.11） */
export function isWithdrawForwardStatusChanged(err: unknown): boolean {
  const status = (err as { response?: { status?: number } })?.response?.status
  if (status !== 400) return false
  return axiosErrorMessage(err).includes('可能已被收银台撮合')
}

/** 代付手动转发：订单已暂停撮合与转发（docs 3.11） */
export function isWithdrawForwardPaused(err: unknown): boolean {
  const status = (err as { response?: { status?: number } })?.response?.status
  if (status !== 400) return false
  return axiosErrorMessage(err).includes('已暂停撮合与转发')
}

/** 代付手动转发：所选供应商此前已受理过该订单，需改选其他供应商（docs 3.11） */
export function isWithdrawForwardSameSupplierTried(err: unknown): boolean {
  const status = (err as { response?: { status?: number } })?.response?.status
  if (status !== 400) return false
  return axiosErrorMessage(err).includes('对方不会按同一订单号重新出款')
}

export function axiosErrorMessage(err: unknown): string {
  const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
  return typeof msg === 'string' ? msg : ''
}

/** 代付转发：三方已受理出款但本地状态未更新（docs/api-order.md 3.11） */
export function isWithdrawUpstreamAcceptedConflict(err: unknown): boolean {
  const status = (err as { response?: { status?: number } })?.response?.status
  if (status !== 409) return false
  return axiosErrorMessage(err).includes('出款请求已提交')
}

/** 醒目提示且禁止自动重试；已处理则返回 true */
export async function alertWithdrawUpstreamAcceptedIfNeeded(err: unknown): Promise<boolean> {
  if (!isWithdrawUpstreamAcceptedConflict(err)) return false
  const msg = axiosErrorMessage(err) || '出款请求已提交，请勿重复转发。'
  await ElMessageBox.alert(
    `${msg}\n\n请勿再次转发。请联系管理员核实出款结果后，再标记成功或失败。`,
    '请勿重复转发',
    { type: 'error', confirmButtonText: '我知道了' },
  )
  return true
}

const UPSTREAM_RESULT_UNKNOWN_PREFIX = 'upstream_result_unknown:'

/** 提交三方时读超时、连接中断或响应无法解析，上游可能已经出款 */
export function isUpstreamResultUnknown(failReason?: string | null) {
  return (failReason ?? '').trim().startsWith(UPSTREAM_RESULT_UNKNOWN_PREFIX)
}

export function upstreamResultUnknownText(failReason?: string | null) {
  const detail = (failReason ?? '').trim().slice(UPSTREAM_RESULT_UNKNOWN_PREFIX.length).trim()
  const base = '提交通道时读超时或连接中断，上游可能已经出款。订单保持等待回调，余额不退，不能再转发。请等待回调，或先与通道核实后再标记成功或失败。'
  return detail ? `${base}（${detail}）` : base
}

/** 转发接口 409：出款结果未知，禁止自动重试 */
export function isWithdrawUpstreamResultUnknownConflict(err: unknown): boolean {
  const status = (err as { response?: { status?: number } })?.response?.status
  if (status !== 409) return false
  return axiosErrorMessage(err).includes('出款结果未知')
}

export async function alertWithdrawUpstreamResultUnknownIfNeeded(err: unknown): Promise<boolean> {
  if (!isWithdrawUpstreamResultUnknownConflict(err)) return false
  const msg = axiosErrorMessage(err) || '通道响应异常，出款结果未知。请勿重复转发或标记失败。'
  await ElMessageBox.alert(msg, '出款结果未知', { type: 'error', confirmButtonText: '我知道了' })
  return true
}

export async function confirmUpstreamResultUnknownFail(): Promise<boolean> {
  try {
    await ElMessageBox.confirm(
      '这笔订单提交通道时结果未知，上游可能已经出款。未与通道核实前不要标记失败。确认已经核实并继续？',
      '出款结果未知',
      { type: 'warning', confirmButtonText: '已核实，继续', cancelButtonText: '取消' },
    )
    return true
  } catch {
    return false
  }
}

const MATCH_STATUS_LABEL: Record<string, string> = {
  locked: '已锁定',
  proof_submitted: '已上传凭证',
  success: '审核通过',
  failed: '审核驳回',
  released: '已释放',
}

export function matchStatusLabel(status?: string | null): string {
  if (!status) return '-'
  return MATCH_STATUS_LABEL[status] || status
}

/** 代收订单终态（docs/api-order.md） */
const PAY_TERMINAL_STATUSES = ['success', 'failed', 'expired', 'cancelled', 'reversed'] as const

/** 代付普通订单终态（不含 split 父单专用逻辑） */
const WITHDRAW_TERMINAL_STATUSES = ['success', 'failed', 'expired', 'cancelled', 'reversed'] as const

/** 人工补单不可用于终态（docs/api-order.md 3.01，含已拆单） */
const REPAIR_TERMINAL_STATUSES = ['success', 'failed', 'expired', 'cancelled', 'reversed', 'split'] as const

export function canShowOrderRepair(status?: string | null): boolean {
  return !!status && !(REPAIR_TERMINAL_STATUSES as readonly string[]).includes(status)
}

/** 确认后重置为等待回调。成功或并发冲突时返回 true，调用方应刷新订单。 */
export async function confirmOrderRepair(orderType: 'pay' | 'withdraw', platformOrderNo: string): Promise<boolean> {
  try {
    await ElMessageBox.confirm(
      `将订单 ${platformOrderNo} 重置为等待回调，等待上游重新通知。`,
      '人工补单',
      { type: 'warning', confirmButtonText: '确认补单', cancelButtonText: '取消' },
    )
  } catch {
    return false
  }
  try {
    await repairOrder(orderType, platformOrderNo)
    ElMessage.success('已重置为等待回调')
    return true
  } catch (err) {
    return isOrderConcurrentConflict(err)
  }
}

export function isPayTerminalStatus(status: string): boolean {
  return (PAY_TERMINAL_STATUSES as readonly string[]).includes(status)
}

export function isWithdrawTerminalStatus(status: string): boolean {
  return (WITHDRAW_TERMINAL_STATUSES as readonly string[]).includes(status)
}

/** 代收：终态且 notifyStatus != success 时显示重推回调 */
export function canShowPayNotifyRetry(row: {
  status: string
  notifyStatus?: string | null
}): boolean {
  return isPayTerminalStatus(row.status) && row.notifyStatus !== 'success'
}

/**
 * 代付重推回调显示条件（docs 3.18）
 * - 子单：永不显示
 * - 拆单父单：split 且已标记过（notifyStatus != pending）且未通知成功
 * - 普通单：终态且 notifyStatus != success
 */
export function canShowWithdrawNotifyRetry(row: {
  status: string
  notifyStatus?: string | null
  parentOrderNo?: string | null
}): boolean {
  if (row.parentOrderNo != null) return false
  if (row.status === 'split') {
    const ns = row.notifyStatus
    return ns != null && ns !== 'pending' && ns !== 'success'
  }
  return isWithdrawTerminalStatus(row.status) && row.notifyStatus !== 'success'
}

/** 代付催驳回：waiting_callback 且已绑定通道供应商（docs 3.19） */
export function canShowWithdrawUrgeReject(row: {
  status: string
  supplierId?: number | null
}): boolean {
  return row.status === 'waiting_callback' && row.supplierId != null
}

/** 代付催加急：与催驳回相同显示条件（docs 3.20） */
export function canShowWithdrawUrgeUrgent(row: {
  status: string
  supplierId?: number | null
}): boolean {
  return canShowWithdrawUrgeReject(row)
}

/** 平均出款速度：整数秒格式化为「X 分 Y 秒」 */
export function formatAvgSuccessSeconds(seconds?: number | null): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return '-'
  const total = Math.round(seconds)
  const m = Math.floor(total / 60)
  const s = total % 60
  if (m <= 0) return `${s} 秒`
  return `${m} 分 ${s} 秒`
}

export function formatScamRate(rate?: number | null): string {
  if (rate == null || !Number.isFinite(Number(rate))) return '0.00%'
  return `${Number(rate).toFixed(2)}%`
}

/**
 * 代收/代付手动转发（docs 3.4 / 3.11）
 * created / forward_failed；历史兼容 waiting_callback 且 channelId 为空。
 * 代付 matchPaused 时隐藏转发（暂停期间不允许手动转发）。
 */
export function canShowOrderForward(row: {
  status: string
  channelId?: number | null
  matchPaused?: boolean | null
  failReason?: string | null
}): boolean {
  if (row.matchPaused === true) return false
  if (isUpstreamResultUnknown(row.failReason)) return false
  if (row.status === 'created' || row.status === 'forward_failed') return true
  return row.status === 'waiting_callback' && row.channelId == null
}

/** 代收强制标记成功（docs 3.5）：waiting_callback / forward_failed / expired */
export function canShowPayMarkSuccess(row: { status: string }): boolean {
  return row.status === 'waiting_callback' || row.status === 'forward_failed' || row.status === 'expired'
}

/** 代收强制标记失败（docs 3.6）：created / waiting_callback / forward_failed / expired */
export function canShowPayMarkFailed(row: { status: string }): boolean {
  return row.status === 'created'
    || row.status === 'waiting_callback'
    || row.status === 'forward_failed'
    || row.status === 'expired'
}

export type MatchReviewAction = 'approve' | 'reject' | 'mark-abnormal'
export type MatchAction = MatchReviewAction | 'upload-proof' | 'direct-success' | 'fail' | 'supplement'

const MATCH_ACTIONS: readonly MatchAction[] = [
  'approve',
  'reject',
  'mark-abnormal',
  'upload-proof',
  'direct-success',
  'fail',
  'supplement',
]

type MatchReviewRow = {
  status?: string | null
  matchStatus?: string | null
  matchStep?: number | null
  matchAvailableActions?: readonly string[] | null
  withdrawOrderStatus?: string | null
}

const WITHDRAW_FAILED_FINAL = new Set(['failed', 'reversed', 'cancelled', 'expired', 'split'])

/** 代付单已失败、冲正、取消、过期或已拆单 */
export function isWithdrawFailedFinal(status?: string | null): boolean {
  return WITHDRAW_FAILED_FINAL.has(String(status || '').trim())
}

/** 代付单已是终态：成功，或失败/冲正等。驳回和强制失败都不再还原代付单 */
export function isWithdrawTerminal(status?: string | null): boolean {
  const code = String(status || '').trim()
  return code === 'success' || WITHDRAW_FAILED_FINAL.has(code)
}

/** 码商收款号订单：撮合第 5 步，没有代付单 */
export function isCodeMerchantMatch(row: { matchStep?: number | null }): boolean {
  return row.matchStep === 5
}

export function matchApproveConfirmText(row: { withdrawOrderStatus?: string | null }): string {
  if (row.withdrawOrderStatus === 'success') {
    return '确认审核通过？代收订单将标记成功。对应代付订单已是成功，保持原状态，不会重复入账。'
  }
  return '确认审核通过？代收与对应代付订单将同时标记成功。'
}

export function directSuccessConfirmText(row: { matchStep?: number | null; withdrawOrderStatus?: string | null }): string {
  if (isCodeMerchantMatch(row)) {
    return '确认后订单标记成功，扣减码商押金并按费率发放佣金。确认继续？'
  }
  if (row.withdrawOrderStatus === 'success') {
    return '跳过凭证审核，代收订单将强制标记成功并通知商户。对应代付订单已是成功，保持原状态，不会重复入账。确认继续？'
  }
  return '跳过凭证审核，代收订单和对应代付订单将强制标记成功，并通知双方商户。确认继续？'
}

export function matchFailConfirmText(row: { matchStep?: number | null; withdrawOrderStatus?: string | null }): string {
  if (isCodeMerchantMatch(row)) {
    return '确认后订单标记失败并通知商户，码商押金解冻。原因只作内部记录。'
  }
  if (isWithdrawTerminal(row.withdrawOrderStatus)) {
    return '付款方尚未上传凭证。确认后代收订单变为失败并通知商户。对应代付订单已是终态，保持原状态。原因只作内部记录。'
  }
  return '付款方尚未上传凭证。确认后代收订单变为失败并通知商户，对应代付订单恢复为可再次撮合。原因只作内部记录。'
}

export function matchRejectHint(row: { withdrawOrderStatus?: string | null }): string {
  if (isWithdrawTerminal(row.withdrawOrderStatus)) {
    return '驳回后代收单失败并通知商户。对应代付单已是终态，保持原状态，不会还原。驳回原因会展示给付款方，内部备注只在后台订单详情中可见。'
  }
  return '驳回后代收单失败，对应代付单恢复为可撮合。驳回原因会展示给付款方，内部备注只在后台订单详情中可见。'
}

export function supplementConfirmText(row: { matchStep?: number | null }): string {
  if (isCodeMerchantMatch(row)) {
    return '订单已超时。确认会员已付款后，订单标记成功，扣减码商押金并按费率发放佣金。'
  }
  return '订单已超时。确认会员已付款后，代收订单标记成功并入账，对应代付订单一并处理。'
}

function isMatchAction(action: string): action is MatchAction {
  return (MATCH_ACTIONS as readonly string[]).includes(action)
}

/** 代付单已失败或冲正时，只保留驳回和强制失败 */
function applyWithdrawOrderLimit(row: MatchReviewRow, actions: MatchAction[]): MatchAction[] {
  if (!isWithdrawFailedFinal(row.withdrawOrderStatus)) return actions
  return actions.filter((action) => action === 'reject' || action === 'fail')
}

/** 优先用订单上的 matchAvailableActions；字段未下发时按 status 兜底 */
export function matchActions(row: MatchReviewRow): MatchAction[] {
  if (Array.isArray(row.matchAvailableActions)) {
    return applyWithdrawOrderLimit(row, row.matchAvailableActions.filter(isMatchAction))
  }
  if (row.matchAvailableActions === null) return []
  const status = String(row.status || '').trim()
  let actions: MatchAction[] = []
  if (status === 'pending_review') actions = ['approve', 'reject', 'mark-abnormal']
  else if (status === 'abnormal') {
    actions = row.matchStatus === 'locked'
      ? ['upload-proof', 'direct-success', 'fail', 'mark-abnormal']
      : ['approve', 'reject', 'mark-abnormal']
  } else if (status === 'matched') {
    actions = row.matchStep === 5
      ? ['direct-success', 'fail']
      : ['upload-proof', 'direct-success', 'fail', 'mark-abnormal']
  } else if (status === 'expired') actions = ['supplement']
  return applyWithdrawOrderLimit(row, actions)
}

export function hasMatchAction(row: MatchReviewRow, action: MatchAction): boolean {
  return matchActions(row).includes(action)
}

/** 优先用详情里的 matchAvailableActions；字段未下发时按 status 兜底 */
export function matchReviewActions(row: MatchReviewRow): MatchReviewAction[] {
  return matchActions(row).filter(
    (action): action is MatchReviewAction =>
      action === 'approve' || action === 'reject' || action === 'mark-abnormal',
  )
}

/** 收银台凭证审核入口：仍可审核通过或驳回。待付款仅标记异常时不进审核弹窗。 */
export function canShowPayMatchReview(row: MatchReviewRow): boolean {
  return hasMatchReviewAction(row, 'approve') || hasMatchReviewAction(row, 'reject')
}

export function hasMatchReviewAction(row: MatchReviewRow, action: MatchReviewAction): boolean {
  return matchReviewActions(row).includes(action)
}

/** 收银台统计时间：去掉 T，保留到秒 */
export function formatCashierStatsTime(value?: string | null) {
  if (!value) return ''
  return value.replace('T', ' ').slice(0, 19)
}

/** 代收调额入账（docs 3.7）：created / waiting_callback / forward_failed */
export function canShowPayAdjustAmount(row: { status: string }): boolean {
  return row.status === 'created' || row.status === 'waiting_callback' || row.status === 'forward_failed'
}

/** 代收订单是否测试单（兼容 number / boolean / 字符串） */
export function isPayTestOrder(isTest?: number | boolean | string | null): boolean {
  return isTest === 1 || isTest === true || isTest === '1'
}

/** 代收冲正（docs 3.9A）：status == success；权限 pay.order.reverse 由页面控制 */
export function canShowPayReverse(row: { status: string }): boolean {
  return row.status === 'success'
}

/** 代收退款记录状态（docs 3.9B） */
export function payRefundStatusLabel(status?: string | null): string {
  if (status === 'refunding') return '退款中'
  if (status === 'refunded') return '已退款'
  if (status === 'failed') return '退款失败'
  return status || '—'
}

export function payRefundTagType(status?: string | null): 'warning' | 'success' | 'danger' | 'info' {
  if (status === 'refunding') return 'warning'
  if (status === 'refunded') return 'success'
  if (status === 'failed') return 'danger'
  return 'info'
}

/** 支付成功且没有进行中或已完成的退款时，可以发起整单退款。测试单不支持。 */
export function canShowPayRefund(
  row: { status: string; isTest?: number | boolean | string | null },
  latestRefundStatus?: string | null,
): boolean {
  if (row.status !== 'success' || isPayTestOrder(row.isTest)) return false
  return !latestRefundStatus || latestRefundStatus === 'failed'
}

/** 最新退款仍在处理中时，改为同步结果，不再发起新退款。 */
export function canShowPayRefundSync(
  row: { status: string },
  latestRefundStatus?: string | null,
): boolean {
  return row.status === 'success' && latestRefundStatus === 'refunding'
}

/** 代付撮合暂停/恢复（docs 3.11-C）。返回 pause / resume，不可操作时为 null */
export function withdrawMatchControlAction(row: {
  status: string
  matchPaused?: boolean | null
}): 'pause' | 'resume' | null {
  const paused = row.matchPaused === true
  if ((row.status === 'created' || row.status === 'matched') && !paused) return 'pause'
  if ((row.status === 'created' || row.status === 'matched' || row.status === 'forward_failed') && paused) {
    return 'resume'
  }
  return null
}

/** 代付强制标记成功（docs 3.12）：created / waiting_callback / forward_failed / matched，含子单 */
export function canShowWithdrawMarkSuccess(row: { status: string }): boolean {
  return row.status === 'created'
    || row.status === 'waiting_callback'
    || row.status === 'forward_failed'
    || row.status === 'matched'
}

/** 代付强制标记失败（docs 3.13）：created / waiting_callback / forward_failed，含子单 */
export function canShowWithdrawMarkFailed(row: { status: string }): boolean {
  return row.status === 'created' || row.status === 'waiting_callback' || row.status === 'forward_failed'
}

/** 收银台已撮合、付款方尚未上传凭证时，运营可强制失败 */
export function canShowPayMatchFail(row: MatchReviewRow): boolean {
  return hasMatchAction(row, 'fail')
}

/** 代付驳回（docs 3.13.1）：普通单 created / forward_failed。子单不通知商户，不显示驳回 */
export function canShowWithdrawReject(row: {
  status: string
  parentOrderNo?: string | null
}): boolean {
  if (row.parentOrderNo != null) return false
  return row.status === 'created' || row.status === 'forward_failed'
}

export function withdrawMarkSuccessConfirm(row: {
  status?: string | null
  parentOrderNo?: string | null
  failReason?: string | null
}): string {
  if (isUpstreamResultUnknown(row.failReason)) {
    return '这笔订单提交通道时结果未知，上游可能已经出款。请先与通道核实后再标记成功。确认继续？'
  }
  if (row.status === 'matched') {
    return '确认将此代付单标记为成功？此操作不可逆。收银台订单会继续按自己的付款和审核流程处理。'
  }
  if (row.parentOrderNo != null) {
    return '确认将此子单标记为成功？此操作不可逆，不会通知商户。商户通知由父单统一负责。'
  }
  return '确认将此订单标记为成功？此操作不可逆，商户将收到代付成功回调。'
}

/**
 * 代付拆单（docs 3.16）
 * created、forward_failed 不论是否已分配通道均可拆；waiting_callback 仅无产品时可拆。子单不可再拆。
 */
export function canShowWithdrawSplit(row: {
  status: string
  productId?: number | null
  parentOrderNo?: string | null
}): boolean {
  if (row.parentOrderNo != null) return false
  if (row.status === 'created' || row.status === 'forward_failed') return true
  return row.status === 'waiting_callback' && row.productId == null
}

/** 代付补偿退款（docs 3.15）：failed / cancelled / reversed；权限 withdraw.order.compensate_refund */
export function canShowWithdrawCompensateRefund(row: { status: string }): boolean {
  return row.status === 'failed' || row.status === 'cancelled' || row.status === 'reversed'
}
