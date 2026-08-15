/** 手动转发操作记录 requestParams 结构（docs/api-order.md） */
export interface OpLogManualForwardParams {
  channelId?: number
  channelName?: string
  supplierId?: number
  supplierName?: string
}

const MANUAL_FORWARD_BIZ_TYPES = new Set([
  'pay.order.manual_forward',
  'withdraw.order.manual_forward',
])

export function isManualForwardOpLog(row: { bizType: string }): boolean {
  return MANUAL_FORWARD_BIZ_TYPES.has(row.bizType)
}

function parseJsonObject(raw: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

/** 格式化操作记录请求参数；手动转发展示「转发到：通道（供应商）」 */
export function formatOpLogRequestParams(row: {
  bizType: string
  requestParams?: string | null
}): string {
  if (!row.requestParams) return '-'

  if (MANUAL_FORWARD_BIZ_TYPES.has(row.bizType)) {
    const params = parseJsonObject(row.requestParams) as OpLogManualForwardParams | null
    if (params) {
      const channelName = params.channelName
        ?? (params.channelId != null ? `#${params.channelId}` : '')
      const supplierName = params.supplierName
        ?? (params.supplierId != null ? `#${params.supplierId}` : '')
      if (channelName && supplierName) return `转发到：${channelName}（${supplierName}）`
      if (channelName) return `转发到：${channelName}`
      if (supplierName) return `转发到：${supplierName}`
    }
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
