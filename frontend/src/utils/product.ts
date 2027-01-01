import type { PaymentMethod } from '@/types'

/** 产品支付方式枚举（docs/api-supply-chain.md） */
export const PAY_MODE_OPTIONS: { value: string; label: string; hint: string }[] = [
  { value: 'direct', label: '普通代收', hint: '直接按通道下单' },
  { value: 'cashier', label: '收银台（标准）', hint: '新用户直接下单，老用户先内部撮合，未命中则等待后下单' },
  { value: 'cashier_inner', label: '收银台（内层）', hint: '所有用户都先内部撮合，等待到期后尝试码商收款号，仍没有则订单失败。支付宝产品可由商户的新会员开关、空单开关改为继续向通道下单' },
  { value: 'cashier_outer', label: '收银台（外层）', hint: '新会员和老会员分别按下方匹配顺序尝试码商单、三方单、代付单。老会员按累计成功次数判断' },
  { value: 'alipay_uid', label: '支付宝UID', hint: '付款人每次确认姓名后分配支付宝收款号，无需上传凭证。没有可用收款号时订单立即失败' },
]

export function isCashierPayMode(mode?: string | null) {
  return mode === 'cashier' || mode === 'cashier_inner' || mode === 'cashier_outer'
}

export function isAlipayUidPayMode(mode?: string | null) {
  return mode === 'alipay_uid'
}

export function payModeLabel(mode?: string | null) {
  return PAY_MODE_OPTIONS.find(item => item.value === mode)?.label ?? '普通代收'
}

export const PAYMENT_METHOD_OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: 'alipay', label: '支付宝' },
  { value: 'bank_card', label: '银行卡' },
  { value: 'reserve', label: '备付金' },
  { value: 'wechat', label: '微信' },
  { value: 'digital_rmb', label: '数字人民币' },
  { value: 'usdt', label: 'USDT' },
]

/** 代付产品另支持支付宝付款码；代收产品不要使用 */
export const WITHDRAW_PAYMENT_METHOD_OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: 'alipay', label: '支付宝' },
  { value: 'alipay_qr', label: '支付宝付款码' },
  ...PAYMENT_METHOD_OPTIONS.filter(item => item.value !== 'alipay'),
]

export function withdrawPayMethodLabel(method?: string | null) {
  if (!method) return ''
  return WITHDRAW_PAYMENT_METHOD_OPTIONS.find(item => item.value === method)?.label ?? method
}
