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

/**
 * datetimerange 结束时间为 00:00:00 时（日历点选未改时间），视为选到当天结束。
 * 用户手动指定其他时刻则原样保留。
 */
export function normalizeRangeEnd(dateStr: string | undefined): string | undefined {
  if (!dateStr) return undefined
  if (dateStr.endsWith('T00:00:00')) return toEndOfDay(dateStr)
  return dateStr
}

/** datetimerange 点选日期时的默认起止时刻：00:00:00 ~ 23:59:59 */
export const defaultDateRangeTime: [Date, Date] = [
  new Date(2000, 0, 1, 0, 0, 0),
  new Date(2000, 0, 1, 23, 59, 59),
]

function startOf(d: Date): Date {
  const r = new Date(d); r.setHours(0, 0, 0, 0); return r
}
function endOf(d: Date): Date {
  const r = new Date(d); r.setHours(23, 59, 59, 999); return r
}

/** el-date-picker / el-date-picker[type=datetimerange] 快捷选项 */
export const dateRangeShortcuts = [
  {
    text: '今天',
    value: () => { const d = new Date(); return [startOf(d), endOf(d)] },
  },
  {
    text: '昨天',
    value: () => {
      const d = new Date(); d.setDate(d.getDate() - 1)
      return [startOf(d), endOf(d)]
    },
  },
  {
    text: '近7天',
    value: () => {
      const end = new Date()
      const start = new Date(); start.setDate(start.getDate() - 6)
      return [startOf(start), endOf(end)]
    },
  },
  {
    text: '本月',
    value: () => {
      const now = new Date()
      const start = new Date(now.getFullYear(), now.getMonth(), 1)
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0)
      return [startOf(start), endOf(end)]
    },
  },
  {
    text: '上月',
    value: () => {
      const now = new Date()
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1)
      const end = new Date(now.getFullYear(), now.getMonth(), 0)
      return [startOf(start), endOf(end)]
    },
  },
]
