/** 操作记录展示行（docs/api-order.md §3.8） */
export type OpLogDisplayRow = {
  bizType: string
  bizTypeName?: string | null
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
  'withdraw.order.auto_forward',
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

const ENGLISH_STATIC_BIZ_TYPES = new Set([
  ...MARK_SUCCESS_BIZ_TYPES,
  ...REJECT_BIZ_TYPES,
])

function hasChinese(text: string): boolean {
  return /[\u4e00-\u9fff]/.test(text)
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

/** 旧数据回退：无 bizDescription 时从解析字段 / requestParams 拼接 */
function formatOpLogLegacyDetail(row: OpLogDisplayRow): string {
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

  if (row.requestParams) {
    const parsed = parseJsonValue(row.requestParams)
    if (typeof parsed === 'string' && parsed.trim()) {
      if (REJECT_BIZ_TYPES.has(row.bizType)) return `驳回原因：${parsed.trim()}`
      return parsed.trim()
    }
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const reason = readReasonFromParams(parsed as Record<string, unknown>)
      if (MANUAL_FORWARD_BIZ_TYPES.has(row.bizType)) {
        const parts: string[] = []
        const forward = formatForwardTarget(null, null, parsed as Record<string, unknown>)
        if (forward) parts.push(forward)
        if (row.opStatus === 'fail' && reason) parts.push(`失败原因：${reason}`)
        if (parts.length) return parts.join('；')
      }
      if (MARK_FAILED_BIZ_TYPES.has(row.bizType) && reason) return `失败原因：${reason}`
      if (REJECT_BIZ_TYPES.has(row.bizType) && reason) return `驳回原因：${reason}`
    }
    return row.requestParams
  }

  return ''
}

/** 用户类型列：仅展示 userTypeName，勿暴露 userType code */
export function formatOpLogUserTypeName(row: { userTypeName?: string | null }): string {
  return row.userTypeName?.trim() || '-'
}

/** 操作人：系统自动审核不展示内部账号 */
export function formatOpLogUsername(username?: string | null): string {
  const name = username?.trim()
  if (!name) return '-'
  if (name === 'system:alipay_receipt') return '系统（支付宝回单）'
  if (name === 'system' || name.startsWith('system:')) return '系统'
  return name
}

/** 业务操作列：仅展示 bizTypeName，勿暴露 bizType code */
export function formatOpLogBizTypeName(row: { bizTypeName?: string | null }): string {
  return row.bizTypeName?.trim() || '-'
}

/** 备注列：优先 bizDescription，英文静态描述结合 bizTypeName，旧数据回退 legacy 解析 */
export function formatOpLogRemark(row: OpLogDisplayRow): string {
  const desc = row.bizDescription?.trim()
  if (desc) {
    if (ENGLISH_STATIC_BIZ_TYPES.has(row.bizType) && row.bizTypeName?.trim() && !hasChinese(desc)) {
      return row.bizTypeName.trim()
    }
    return desc
  }

  const legacy = formatOpLogLegacyDetail(row)
  return legacy || '-'
}

/** 旧数据回退内容是否为原始 JSON（需 monospace 样式） */
export function isOpLogRemarkLegacyRaw(row: OpLogDisplayRow): boolean {
  if (row.bizDescription?.trim()) return false
  const legacy = formatOpLogLegacyDetail(row)
  if (!legacy) return false
  return legacy.startsWith('{') || legacy.startsWith('[')
}

/** @deprecated 使用 formatOpLogRemark */
export function formatOpLogRequestParams(row: OpLogDisplayRow): string {
  return formatOpLogRemark(row)
}

/** @deprecated 使用 isOpLogRemarkLegacyRaw */
export function isFormattedOpLogRequestParams(row: OpLogDisplayRow): boolean {
  return !isOpLogRemarkLegacyRaw(row)
}

/** @deprecated */
export function isManualForwardOpLog(row: { bizType: string }): boolean {
  return !isOpLogRemarkLegacyRaw(row)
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
