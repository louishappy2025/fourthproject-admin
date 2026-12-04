import { addCalendarDays, businessToday, type CalendarDate } from '@/utils/settlement'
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

function calendarDate(offsetDays = 0): CalendarDate {
  const today = businessToday()
  return offsetDays === 0 ? today : addCalendarDays(today, offsetDays)
}

function pickerDate(date: CalendarDate, end = false): Date {
  return end
    ? new Date(date.year, date.month - 1, date.day, 23, 59, 59, 999)
    : new Date(date.year, date.month - 1, date.day, 0, 0, 0, 0)
}

function monthEdges(year: number, month: number): [CalendarDate, CalendarDate] {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return [
    { year, month, day: 1 },
    { year, month, day: last },
  ]
}

/** el-date-picker / el-date-picker[type=datetimerange] 快捷选项。日期按业务时区的日历日，发出请求时再换成北京时间 */
export const dateRangeShortcuts = [
  {
    text: '今天',
    value: () => [pickerDate(calendarDate(0)), pickerDate(calendarDate(0), true)],
  },
  {
    text: '昨天',
    value: () => [pickerDate(calendarDate(-1)), pickerDate(calendarDate(-1), true)],
  },
  {
    text: '近7天',
    value: () => [pickerDate(calendarDate(-6)), pickerDate(calendarDate(0), true)],
  },
  {
    text: '近30天',
    value: () => [pickerDate(calendarDate(-29)), pickerDate(calendarDate(0), true)],
  },
  {
    text: '本月',
    value: () => {
      const today = businessToday()
      const [start, end] = monthEdges(today.year, today.month)
      return [pickerDate(start), pickerDate(end, true)]
    },
  },
  {
    text: '上月',
    value: () => {
      const today = businessToday()
      const prev = addCalendarDays({ year: today.year, month: today.month, day: 1 }, -1)
      const [start, end] = monthEdges(prev.year, prev.month)
      return [pickerDate(start), pickerDate(end, true)]
    },
  },
]

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** 本地日期 → value-format 字符串（时分秒固定为传入值） */
function formatDateTimeLocal(date: CalendarDate, h: number, m: number, s: number, ms: number): string {
  return `${date.year}-${pad2(date.month)}-${pad2(date.day)}T${pad2(h)}:${pad2(m)}:${pad2(s)}.${String(ms).padStart(3, '0')}`
}

/**
 * 今天的创建时间范围（业务时区的日历日，与 dateTimeValueFormat 一致）。
 * 结束用 00:00:00.000，配合 normalizeRangeEnd 展开为当天 23:59:59.999。
 * 非东八区系统在请求发出时换成对应的北京时间。
 */
export function todayDateRange(): [string, string] {
  const start = formatDateTimeLocal(businessToday(), 0, 0, 0, 0)
  return [start, start]
}

/** 近 30 天（含业务时区的今天）。结束用当日 00:00:00.000，配合 normalizeRangeEnd 展开。 */
export function last30DaysDateRange(): [string, string] {
  const end = businessToday()
  const start = addCalendarDays(end, -29)
  return [formatDateTimeLocal(start, 0, 0, 0, 0), formatDateTimeLocal(end, 0, 0, 0, 0)]
}
