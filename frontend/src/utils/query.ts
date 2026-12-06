/** 列表/导出里的单号查询字段。新增单号筛选项时沿用 OrderNo 后缀，或使用 bizRef。 */
export function isOrderSearchParam(key: string): boolean {
  return key === 'bizRef' || key === 'tradeNo' || key.endsWith('OrderNo')
}

/**
 * 查询单号去掉首尾空白。只含空白时视为未填写。
 * 返回新对象，不改传入的表单状态。
 */
export function trimOrderSearchParams<T>(params: T): T {
  if (!params || typeof params !== 'object' || Array.isArray(params)) return params
  const source = params as Record<string, unknown>
  let next: Record<string, unknown> | null = null
  for (const [key, value] of Object.entries(source)) {
    if (typeof value !== 'string' || !isOrderSearchParam(key)) continue
    const trimmed = value.trim()
    if (trimmed === value) continue
    if (!next) next = { ...source }
    if (trimmed) next[key] = trimmed
    else delete next[key]
  }
  return (next ?? params) as T
}
