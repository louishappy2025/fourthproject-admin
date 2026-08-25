/** 操作记录 requestParams 常见结构（docs/api-order.md §3.8 / §代付 op-logs） */
export interface OpLogForwardParams {
  channelId?: number
  channelName?: string
  supplierId?: number
  supplierName?: string
  failReason?: string
}

const MANUAL_FORWARD_BIZ_TYPES = new Set([
  'pay.order.manual_forward',
  'withdraw.order.manual_forward',
])

const MARK_FAILED_BIZ_TYPES = new Set([
  'pay.order.mark_failed',
  'withdraw.order.mark_failed',
])

const REJECT_BIZ_TYPES = new Set([
  'withdraw.order.reject',
])

const MARK_SUCCESS_BIZ_TYPES = new Set([
  'pay.order.mark_success',
  'withdraw.order.mark_success',
])

/** 是否使用友好文案展示 requestParams（非原始 JSON  monospace） */
export function isFormattedOpLogRequestParams(row: { bizType: string }): boolean {
  return MANUAL_FORWARD_BIZ_TYPES.has(row.bizType)
    || MARK_FAILED_BIZ_TYPES.has(row.bizType)
    || REJECT_BIZ_TYPES.has(row.bizType)
    || MARK_SUCCESS_BIZ_TYPES.has(row.bizType)
}

/** @deprecated 使用 isFormattedOpLogRequestParams */
export function isManualForwardOpLog(row: { bizType: string }): boolean {
  return isFormattedOpLogRequestParams(row)
}

function parseJsonValue(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return null
  }
}

function readReason(params: Record<string, unknown>): string {
  for (const key of ['failReason', 'rejectReason', 'reason'] as const) {
    const val = params[key]
    if (typeof val === 'string' && val.trim()) return val.trim()
  }
  return ''
}

function formatForwardTarget(params: Record<string, unknown>): string {
  const channelName = typeof params.channelName === 'string' && params.channelName
    ? params.channelName
    : (params.channelId != null ? `#${params.channelId}` : '')
  const supplierName = typeof params.supplierName === 'string' && params.supplierName
    ? params.supplierName
    : (params.supplierId != null ? `#${params.supplierId}` : '')
  if (channelName && supplierName) return `转发到：${channelName}（${supplierName}）`
  if (channelName) return `转发到：${channelName}`
  if (supplierName) return `转发到：${supplierName}`
  return ''
}

/** 格式化操作记录请求参数 */
export function formatOpLogRequestParams(row: {
  bizType: string
  opStatus?: string
  requestParams?: string | null
}): string {
  if (!row.requestParams) return '-'

  const parsed = parseJsonValue(row.requestParams)

  if (typeof parsed === 'string') {
    const text = parsed.trim()
    if (MARK_SUCCESS_BIZ_TYPES.has(row.bizType)) return text || '-'
    if (REJECT_BIZ_TYPES.has(row.bizType) && text) return `驳回原因：${text}`
    return text || row.requestParams
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return row.requestParams
  }

  const params = parsed as Record<string, unknown>
  const reason = readReason(params)

  if (MANUAL_FORWARD_BIZ_TYPES.has(row.bizType)) {
    const parts: string[] = []
    const forward = formatForwardTarget(params)
    if (forward) parts.push(forward)
    if (row.opStatus === 'fail' && reason) parts.push(`失败原因：${reason}`)
    if (parts.length) return parts.join('；')
  }

  if (MARK_FAILED_BIZ_TYPES.has(row.bizType) && reason) {
    return `失败原因：${reason}`
  }

  if (REJECT_BIZ_TYPES.has(row.bizType) && reason) {
    return `驳回原因：${reason}`
  }

  return row.requestParams
}

/** 响应结果可能是 JSON 字符串（如 "\"success\""），解析后展示 */
export function formatOpLogResponseResult(value?: string | null): string {
  if (!value) return '-'
  try {
    const parsed = JSON.parse(value) as unknown
    if (typeof parsed === 'string') return parsed
  } catch {
    /* 非 JSON，原样展示 */
  }
  return value
}
