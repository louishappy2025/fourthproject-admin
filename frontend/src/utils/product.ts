import type { PaymentMethod } from '@/types'

/** 产品支付方式枚举（docs/api-supply-chain.md） */
export const PAYMENT_METHOD_OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: 'alipay', label: '支付宝' },
  { value: 'bank_card', label: '银行卡' },
  { value: 'reserve', label: '备付金' },
  { value: 'wechat', label: '微信' },
  { value: 'digital_rmb', label: '数字人民币' },
  { value: 'usdt', label: 'USDT' },
]
