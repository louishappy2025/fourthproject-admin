/** el-date-picker value-format，含毫秒（开始 .000 / 结束 .999） */
export const dateTimeValueFormat = 'YYYY-MM-DDTHH:mm:ss.SSS'

function stripMs(dateStr: string): string {
  return dateStr.replace(/\.\d{1,3}$/, '')
}

/** 范围开始：补齐 .000 */
export function normalizeRangeStart(dateStr: string | undefined): string | undefined {
  if (!dateStr) return undefined
  return `${stripMs(dateStr)}.000`
}

/**
 * 将 daterange / datetimerange 结束时间转为闭区间末时刻（含 .999）。
 * - 00:00:00 → 当天 23:59:59.999（仅选日期未改时间）
 * - 其他时刻 → 该秒末 .999
 */
export function normalizeRangeEnd(dateStr: string | undefined): string | undefined {
  if (!dateStr) return undefined
  const base = stripMs(dateStr)
  if (base.endsWith('T00:00:00')) {
    return `${base.substring(0, 10)}T23:59:59.999`
  }
  return `${base}.999`
}

/** @deprecated 请优先使用 normalizeRangeEnd；保留供 daterange 语义明确的场景 */
export function toEndOfDay(dateStr: string | undefined): string | undefined {
  return normalizeRangeEnd(dateStr)
}

/** datetimerange 点选日期时的默认起止时刻：00:00:00.000 ~ 23:59:59.999 */
export const defaultDateRangeTime: [Date, Date] = [
  new Date(2000, 0, 1, 0, 0, 0, 0),
  new Date(2000, 0, 1, 23, 59, 59, 999),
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
