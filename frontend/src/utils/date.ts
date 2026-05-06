/**
 * 将 daterange picker 返回的结束日期字符串（YYYY-MM-DDTHH:mm:ss）
 * 转为当天 23:59:59.999，符合后端**闭区间**约定（startAt <= t <= endAt）。
 * 带 .999 后缀可覆盖当秒内所有毫秒精度记录。
 *
 * 示例：
 *   toEndOfDay('2026-04-28T00:00:00') => '2026-04-28T23:59:59.999'
 *   toEndOfDay(undefined)             => undefined
 */
export function toEndOfDay(dateStr: string | undefined): string | undefined {
  if (!dateStr) return undefined
  return dateStr.substring(0, 10) + 'T23:59:59.999'
}
