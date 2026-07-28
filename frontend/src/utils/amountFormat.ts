/**
 * 金额展示规范（CNY / USDT 均适用）：
 * - 后端返回值：截断至 2 位小数（不四舍五入）
 * - 前端计算值：四舍五入至 2 位小数
 * - 展示时整数部分加千分位逗号
 * - 表单 v-model / 提交值：禁止加千分位或货币符号
 */

export const AMOUNT_DECIMALS = 2

/** @deprecated 使用 AMOUNT_DECIMALS */
export const CNY_DECIMALS = AMOUNT_DECIMALS

/** @deprecated 使用 AMOUNT_DECIMALS */
export const USDT_DECIMALS = AMOUNT_DECIMALS

/** 为数字字符串整数部分添加千分位 */
export function addThousandsSeparator(numStr: string): string {
  const negative = numStr.startsWith('-')
  const body = negative ? numStr.slice(1) : numStr
  const [intPart, fracPart] = body.split('.')
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  const out = fracPart !== undefined ? `${grouped}.${fracPart}` : grouped
  return negative ? `-${out}` : out
}

/**
 * 截断小数位（字符串方式，避免 33.91 * 100 → 3390.999… 的浮点误差）
 */
function truncateToDecimals(n: number, digits: number): string {
  const negative = n < 0
  const abs = Math.abs(n)
  const [, frac = ''] = abs.toFixed(Math.max(digits + 6, 10)).split('.')
  const intPart = Math.trunc(abs).toString()
  const truncatedFrac = frac.slice(0, digits).padEnd(digits, '0')
  const s = `${intPart}.${truncatedFrac}`
  return negative ? `-${s}` : s
}

/** 四舍五入小数位（纯数字字符串，无千分位） */
function roundToDecimals(n: number, digits: number): string {
  const factor = 10 ** digits
  const sign = n < 0 ? -1 : 1
  const abs = Math.abs(n)
  const rounded = Math.round(abs * factor + Number.EPSILON * 10) / factor
  return (sign * rounded).toFixed(digits)
}

/**
 * 前端计算结果 → 可写入输入框 / 提交 API 的纯数字字符串（四舍五入，无千分位）。
 * 切勿用于列表展示；展示请用 formatCalcCny / formatCalcUsdt。
 */
export function toCalcAmountString(n: number, digits = AMOUNT_DECIMALS): string {
  if (!Number.isFinite(n)) return ''
  return roundToDecimals(n, digits)
}

function formatDecimalString(raw: string): string {
  return addThousandsSeparator(raw)
}

/** 展示后端返回的 CNY 金额（截断 2 位 + 千分位） */
export function formatBackendCny(n: number | null | undefined, digits = AMOUNT_DECIMALS): string {
  if (n == null || Number.isNaN(n)) return ''
  return formatDecimalString(truncateToDecimals(n, digits))
}

/** 展示前端计算得到的 CNY 金额（四舍五入 2 位 + 千分位） */
export function formatCalcCny(n: number | null | undefined, digits = AMOUNT_DECIMALS): string {
  if (n == null || Number.isNaN(n)) return ''
  return formatDecimalString(roundToDecimals(n, digits))
}

/** 展示后端返回的 USDT 金额（截断 2 位 + 千分位） */
export function formatBackendUsdt(n: number | null | undefined, digits = AMOUNT_DECIMALS): string {
  if (n == null || Number.isNaN(n)) return ''
  return formatDecimalString(truncateToDecimals(n, digits))
}

/** 展示前端计算得到的 USDT 金额（四舍五入 2 位 + 千分位） */
export function formatCalcUsdt(n: number | null | undefined, digits = AMOUNT_DECIMALS): string {
  if (n == null || Number.isNaN(n)) return ''
  return formatDecimalString(roundToDecimals(n, digits))
}

/** 带 ¥ 前缀的后端 CNY 展示 */
export function formatBackendCnyYuan(n: number | null | undefined, digits = AMOUNT_DECIMALS): string {
  const s = formatBackendCny(n, digits)
  return s ? `¥${s}` : ''
}

/** 带 ¥ 前缀的计算 CNY 展示 */
export function formatCalcCnyYuan(n: number | null | undefined, digits = AMOUNT_DECIMALS): string {
  const s = formatCalcCny(n, digits)
  return s ? `¥${s}` : ''
}

/** 带 ¥ 前缀的后端 CNY 展示，空值显示 '-'（模板常用） */
export function formatCnyYuan(n: number | null | undefined, digits = AMOUNT_DECIMALS): string {
  if (n == null || Number.isNaN(n)) return '-'
  return formatBackendCnyYuan(n, digits)
}

/** 带 ¥ 前缀的计算 CNY 展示，空值显示 '-' */
export function formatCalcCnyYuanOrDash(n: number | null | undefined, digits = AMOUNT_DECIMALS): string {
  if (n == null || Number.isNaN(n)) return '-'
  return formatCalcCnyYuan(n, digits)
}
