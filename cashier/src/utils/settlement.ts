/**
 * 当前系统的结算币种、小数位、业务时区和界面语言。
 * 时间展示仍用接口返回的北京时间，不在这里换算。
 * 日期选择器里的「某一天」在发出请求时，换成该业务日 0 点 / 日末对应的北京时间。
 */

import { shallowRef } from 'vue'

export interface SettlementProfile {
  currency: string
  digits: number
  timezone: string
  locale: string
}

const STORAGE_KEY = 'settlementProfile'
const DEFAULT_PROFILE: SettlementProfile = {
  currency: 'CNY',
  digits: 2,
  timezone: 'Asia/Shanghai',
  locale: 'zh-CN',
}

const ZERO_DECIMAL = new Set(['VND', 'IDR', 'JPY', 'KRW', 'CLP', 'PYG', 'RWF', 'UGX', 'VUV', 'XAF', 'XOF', 'XPF'])
const DAY_START = /^(\d{4})-(\d{2})-(\d{2})T00:00:00(?:\.\d{1,3})?$/
const DAY_END = /^(\d{4})-(\d{2})-(\d{2})T23:59:59(?:\.\d{1,3})?$/

const profileRef = shallowRef<SettlementProfile>(readStoredProfile())
if (typeof document !== 'undefined') document.documentElement.lang = profileRef.value.locale

function profile() {
  return profileRef.value
}

export interface CalendarDate {
  year: number
  month: number
  day: number
}

function readStoredProfile(): SettlementProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_PROFILE }
    return normalizeProfile(JSON.parse(raw) as Partial<SettlementProfile>)
  } catch {
    return { ...DEFAULT_PROFILE }
  }
}

function normalizeProfile(input: Partial<SettlementProfile> | null | undefined): SettlementProfile {
  const currency = input?.currency?.trim().toUpperCase() || DEFAULT_PROFILE.currency
  const digits = input?.digits === 0 ? 0 : 2
  const timezone = input?.timezone?.trim() || DEFAULT_PROFILE.timezone
  const locale = input?.locale?.trim() || DEFAULT_PROFILE.locale
  return { currency, digits, timezone, locale }
}

export function applySettlementProfile(input: Partial<SettlementProfile> | null | undefined) {
  profileRef.value = input ? normalizeProfile(input) : { ...DEFAULT_PROFILE }
  try {
    if (input) localStorage.setItem(STORAGE_KEY, JSON.stringify(profile()))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* 隐私模式忽略 */
  }
  if (typeof document !== 'undefined') document.documentElement.lang = profile().locale
}

export function settlementCurrency() {
  return profile().currency
}

export function settlementDigits() {
  return profile().digits
}

export function settlementTimezone() {
  return profile().timezone
}

export function settlementLocale() {
  return profile().locale
}

/** 人民币沿用「元」，其他币种用代码 */
export function moneyUnit() {
  return profile().currency === 'CNY' ? '元' : profile().currency
}

/** 输入框前缀：人民币用 ¥，其他币种用代码 */
export function moneyAdornment() {
  return profile().currency === 'CNY' ? '¥' : profile().currency
}

export function digitsForCurrency(currency?: string | null) {
  const code = currency?.trim().toUpperCase() || profile().currency
  if (code === profile().currency) return profile().digits
  return ZERO_DECIMAL.has(code) ? 0 : 2
}

/** 给已格式化的数字补上币种符号。人民币前缀 ¥，其他币种后缀代码 */
export function withMoney(amount: string, currency?: string | null) {
  if (!amount || amount === '-') return amount
  const code = currency?.trim().toUpperCase() || profile().currency
  if (code === 'CNY') return `¥${amount}`
  return `${amount} ${code}`
}

export function businessToday(): CalendarDate {
  return calendarDateInTimeZone(new Date(), profile().timezone)
}

export function addCalendarDays(date: CalendarDate, days: number): CalendarDate {
  const utc = new Date(Date.UTC(date.year, date.month - 1, date.day))
  utc.setUTCDate(utc.getUTCDate() + days)
  return { year: utc.getUTCFullYear(), month: utc.getUTCMonth() + 1, day: utc.getUTCDate() }
}

export function calendarDateInTimeZone(date: Date, timeZone: string): CalendarDate {
  const parts = timeZoneParts(timeZone, date.getTime())
  return { year: parts.year, month: parts.month, day: parts.day }
}

/**
 * 查询参数里的整天范围，按业务时区切日后再改写成北京时间。
 * 东八区系统原样返回。用户改过具体时分的范围不转换。
 */
export function shiftBusinessDayParams<T>(params: T): T {
  if (!params || typeof params !== 'object' || Array.isArray(params)) return params
  if (profile().timezone === 'Asia/Shanghai') return params
  const source = params as Record<string, unknown>
  let next: Record<string, unknown> | null = null
  for (const [key, value] of Object.entries(source)) {
    if (typeof value !== 'string') continue
    const shifted = shiftBusinessDayValue(value)
    if (shifted === value) continue
    if (!next) next = { ...source }
    next[key] = shifted
  }
  return (next ?? params) as T
}

export function shiftBusinessDayValue(value: string): string {
  if (profile().timezone === 'Asia/Shanghai') return value
  const start = value.match(DAY_START)
  if (start) {
    const utc = zonedToUtc(+start[1], +start[2], +start[3], 0, 0, 0, profile().timezone)
    return formatInTimeZone(utc, 'Asia/Shanghai', 0)
  }
  const end = value.match(DAY_END)
  if (end) {
    const utc = zonedToUtc(+end[1], +end[2], +end[3], 23, 59, 59, profile().timezone)
    return formatInTimeZone(utc, 'Asia/Shanghai', 999)
  }
  return value
}

function timeZoneParts(timeZone: string, utcMs: number) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  const map: Record<string, string> = {}
  for (const part of fmt.formatToParts(new Date(utcMs))) {
    if (part.type !== 'literal') map[part.type] = part.value
  }
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour) % 24,
    minute: Number(map.minute),
    second: Number(map.second),
  }
}

function zonedToUtc(year: number, month: number, day: number, hour: number, minute: number, second: number, timeZone: string) {
  let utc = Date.UTC(year, month - 1, day, hour, minute, second)
  for (let i = 0; i < 2; i += 1) {
    const zoned = timeZoneParts(timeZone, utc)
    const asUtc = Date.UTC(zoned.year, zoned.month - 1, zoned.day, zoned.hour, zoned.minute, zoned.second)
    utc = Date.UTC(year, month - 1, day, hour, minute, second) - (asUtc - utc)
  }
  return utc
}

function formatInTimeZone(utcMs: number, timeZone: string, ms: number) {
  const parts = timeZoneParts(timeZone, utcMs)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}.${String(ms).padStart(3, '0')}`
}
