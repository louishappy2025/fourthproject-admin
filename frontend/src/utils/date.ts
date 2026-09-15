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
    text: '近30天',
    value: () => {
      const end = new Date()
      const start = new Date(); start.setDate(start.getDate() - 29)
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

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** 本地日期 → value-format 字符串（时分秒固定为传入值） */
function formatDateTimeLocal(d: Date, h: number, m: number, s: number, ms: number): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(h)}:${pad2(m)}:${pad2(s)}.${String(ms).padStart(3, '0')}`
}

/**
 * 今天的创建时间范围（与 dateTimeValueFormat 一致）。
 * 结束用 00:00:00.000，配合 normalizeRangeEnd 展开为当天 23:59:59.999。
 */
export function todayDateRange(): [string, string] {
  const d = new Date()
  const start = formatDateTimeLocal(d, 0, 0, 0, 0)
  return [start, start]
}

/** 近 30 天（含今天）。结束用当日 00:00:00.000，配合 normalizeRangeEnd 展开。 */
export function last30DaysDateRange(): [string, string] {
  const end = new Date()
  const start = new Date()
  start.setDate(start.getDate() - 29)
  return [formatDateTimeLocal(start, 0, 0, 0, 0), formatDateTimeLocal(end, 0, 0, 0, 0)]
}
