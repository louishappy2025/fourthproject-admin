/** 操作记录展示行（docs/api-order.md §3.8） */
export type OpLogDisplayRow = {
  bizType: string
  opStatus?: string
  channelName?: string | null
  supplierName?: string | null
  failReason?: string | null
  requestParams?: string | null
  bizDescription?: string | null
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

const FORMATTED_BIZ_TYPES = new Set([
  ...MANUAL_FORWARD_BIZ_TYPES,
  ...MARK_FAILED_BIZ_TYPES,
  ...REJECT_BIZ_TYPES,
  ...MARK_SUCCESS_BIZ_TYPES,
])

/** 是否使用友好文案展示（非原始 JSON monospace） */
export function isFormattedOpLogRequestParams(row: OpLogDisplayRow): boolean {
  if (!FORMATTED_BIZ_TYPES.has(row.bizType)) return false
  if (row.channelName || row.supplierName || row.failReason) return true
  if (row.requestParams) return true
  if (row.bizDescription?.trim()) return true
  return false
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

function readReasonFromParams(params: Record<string, unknown>): string {
  for (const key of ['failReason', 'rejectReason', 'reason'] as const) {
    const val = params[key]
    if (typeof val === 'string' && val.trim()) return val.trim()
  }
  return ''
}

function readReasonFromRequestParams(requestParams?: string | null): string {
  if (!requestParams) return ''
  const parsed = parseJsonValue(requestParams)
  if (typeof parsed === 'string') return parsed.trim()
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    return readReasonFromParams(parsed as Record<string, unknown>)
  }
  return ''
}

function formatForwardTarget(
  channelName?: string | null,
  supplierName?: string | null,
  params?: Record<string, unknown>,
): string {
  const channel = channelName?.trim()
    || (typeof params?.channelName === 'string' ? params.channelName : '')
    || (params?.channelId != null ? `#${params.channelId}` : '')
  const supplier = supplierName?.trim()
    || (typeof params?.supplierName === 'string' ? params.supplierName : '')
    || (params?.supplierId != null ? `#${params.supplierId}` : '')
  if (channel && supplier) return `转发到：${channel}（${supplier}）`
  if (channel) return `转发到：${channel}`
  if (supplier) return `转发到：${supplier}`
  return ''
}

function formatFromRequestParams(row: OpLogDisplayRow): string {
  if (!row.requestParams) return ''

  const parsed = parseJsonValue(row.requestParams)

  if (typeof parsed === 'string') {
    const text = parsed.trim()
    if (MARK_SUCCESS_BIZ_TYPES.has(row.bizType)) return text || ''
    if (REJECT_BIZ_TYPES.has(row.bizType) && text) return `驳回原因：${text}`
    return text
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return row.requestParams
  }

  const params = parsed as Record<string, unknown>
  const reason = readReasonFromParams(params)

  if (MANUAL_FORWARD_BIZ_TYPES.has(row.bizType)) {
    const parts: string[] = []
    const forward = formatForwardTarget(null, null, params)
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

/** 格式化操作详情：优先顶层 channelName/supplierName/failReason，旧数据回退 requestParams / bizDescription */
export function formatOpLogRequestParams(row: OpLogDisplayRow): string {
  if (MANUAL_FORWARD_BIZ_TYPES.has(row.bizType)) {
    const parts: string[] = []
    let forward = formatForwardTarget(row.channelName, row.supplierName)
    if (!forward && row.requestParams) {
      const parsed = parseJsonValue(row.requestParams)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        forward = formatForwardTarget(null, null, parsed as Record<string, unknown>)
      }
    }
    if (forward) parts.push(forward)

    const reason = row.failReason?.trim()
      || (row.opStatus === 'fail' ? readReasonFromRequestParams(row.requestParams) : '')
    if (reason) parts.push(`失败原因：${reason}`)

    if (parts.length) return parts.join('；')
  }

  if (MARK_FAILED_BIZ_TYPES.has(row.bizType)) {
    const reason = row.failReason?.trim() || readReasonFromRequestParams(row.requestParams)
    if (reason) return `失败原因：${reason}`
  }

  if (REJECT_BIZ_TYPES.has(row.bizType)) {
    const fromParams = formatFromRequestParams(row)
    if (fromParams) return fromParams
  }

  if (MARK_SUCCESS_BIZ_TYPES.has(row.bizType)) {
    const fromParams = formatFromRequestParams(row)
    if (fromParams) return fromParams
    return '-'
  }

  if (row.bizDescription?.trim()) return row.bizDescription.trim()

  if (row.requestParams) {
    const legacy = formatFromRequestParams(row)
    if (legacy) return legacy
  }

  return '-'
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
