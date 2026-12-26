/** GET /api/public/cashier/{token} */
export type CashierPhase =
  | 'input_name'
  | 'waiting_match'
  | 'matched'
  | 'iframe'
  | 'pay_link'
  | 'pending_review'
  | 'abnormal'
  | 'processing'
  | 'success'
  | 'failed'
  | 'order_expired'
  | 'expired'
  | 'cancelled'

/** 代收通道 / 收银台转支付链接时的展示方式 */
export type PayChannelType = 'third_party' | 'native'

/** 付款方成功订单统计：仅运营后台收银台订单 payerStats */
export interface CashierUserStats {
  totalBuyCount: number
  monthBuyCount: number
  todayBuyCount: number
  /** 近 30 分钟成功买币次数，不含当前这笔未成功的订单 */
  last30MinBuyCount?: number
  /** 近 60 分钟成功买币次数（含近 30 分钟） */
  last60MinBuyCount?: number
  maxBuyAmount: number | null
  avgBuyAmount: number | null
  /** 该会员在当前商户下最早一笔成功订单的创建时间；无成功记录为 null */
  firstSuccessAt?: string | null
}

/** 同一商户下、本单之前最近 3 笔已上传凭证的收银台订单 */
export interface PayerRecentOrder {
  platformOrderNo: string
  amount: number
  /** 订单当前状态 */
  status: string
  /** 下单时间 */
  createdAt?: string | null
  /** 首次上传凭证时间 */
  proofAt?: string | null
  /** 标记异常时是否要求过上传回单；之后重提或再次标记不影响 */
  receiptUploaded?: boolean | null
}

export interface PublicCashierSession {
  token: string
  mchOrderNo?: string | null
  /** 部分 start 响应用平台单号，前端作订单号兜底 */
  platformOrderNo?: string | null
  orderNo?: string | null
  amount: number
  /** 当前阶段倒计时截止（东八区）；GET 与 POST /start 均返回。input_name/waiting_match 为链接有效期，matched/iframe/pay_link 为订单过期时间 */
  expireAt?: string | null
  /** 服务端当前时间（东八区），用于倒计时校正浏览器时钟 */
  serverNow?: string | null
  /** 结算币种，如 CNY、VND */
  currency?: string | null
  /** 金额小数位，0 或 2 */
  currencyDigits?: number | null
  /** 界面语言，如 zh-CN */
  locale?: string | null
  phase: CashierPhase
  /** 仅 phase=input_name 且该用户曾输入过真实姓名时有值；H5 自动 start，不再让用户确认。支付宝UID 产品不返回 */
  knownRealName?: string | null
  /** 支付宝UID 产品且 phase=input_name 时为 true：必须展示姓名框并等待付款人确认，不得自动提交 */
  nameConfirmRequired?: boolean | null
  /** 仅 nameConfirmRequired 时，商户下单传入的姓名，作为输入框默认值，付款人可修改 */
  prefillRealName?: string | null
  /** 仅 phase=input_name：同一商户下未完成订单。待审核不可取消，只能前往查看 */
  pendingOrder?: {
    token: string
    amount: number
    isAbnormal?: boolean
    /** 相关代收单状态；撮合等待中尚未生成代收单时为 null */
    status?: string | null
    /** 付款方能否取消；待审核、异常为 false */
    canCancel?: boolean
  } | null
  /** 仅 phase=waiting_match：延迟转支付截止时间 */
  matchWaitUntil?: string | null
  bankName?: string | null
  accountName?: string | null
  accountNo?: string | null
  /** 撮合收款方式：alipay / bank_card */
  paymentMethod?: string | null
  cardType?: string | null
  /** 仅 phase=matched：与该阶段 expireAt 相同 */
  matchExpireAt?: string | null
  /** 仅 phase=matched：当前订单已成功更换收款账号次数 */
  rematchCount?: number | null
  /** 仅 phase=matched：剩余可更换次数；0 时禁用换号 */
  rematchRemaining?: number | null
  /** 仅 phase=matched：false 表示码商收款号，付款后等待确认，无需上传凭证 */
  proofRequired?: boolean | null
  /** 码商收款号类型；仅 proofRequired=false 时有值 */
  codeType?: string | null
  codeTypeName?: string | null
  /** 收款码链接；可生成二维码，也可作为打开支付宝的地址 */
  qrLink?: string | null
  /** 收款码原图，公开地址，可直接用作图片地址 */
  qrImageUrl?: string | null
  /** 仅 phase=abnormal：审核异常说明，原样展示 */
  abnormalRemark?: string | null
  /** 仅 phase=abnormal：标记异常时间 */
  abnormalAt?: string | null
  /** 仅 phase=abnormal：为 true 时展示申请电子回单说明和打开支付宝 */
  showReceiptUpload?: boolean | null
  /** 仅 phase=abnormal：false 时隐藏重新上传凭证 */
  allowResubmit?: boolean | null
  /** 仅 phase=matched 且需上传凭证：为 true 时付款页展示申请电子回单推荐区块 */
  recommendReceipt?: boolean | null
  /** matched 且 recommendReceipt=true，或 abnormal 且 showReceiptUpload=true：接收电子回单的邮箱。pending_review 目前可能不返回，前端沿用付款页拿到的值 */
  receiptEmail?: string | null
  /** 仅 phase=abnormal：重新上传截止时间；null 表示尚未申请或已超时 */
  resubmitDeadline?: string | null
  transferAmount?: number | null
  payUrl?: string | null
  /** 仅 iframe / pay_link：third_party 嵌页，native 跳转 */
  channelType?: PayChannelType | string | null
  /** 已废弃，接口不再返回；上传后统一 pending_review */
  proofUploaded?: boolean | null
  /** 仅 phase=failed：对用户展示的失败原因 */
  failReason?: string | null
  /** 仅 cashier_inner 未撮合失败：最多 5 个参考金额，不预占、不可点选 */
  suggestedAmounts?: number[] | null
  /** 仅 phase=failed：凭证上传时间 */
  proofAt?: string | null
  /** 下单/进入支付时间（过期页展示用，接口可能不下发） */
  createdAt?: string | null
}

/** POST /{token}/receipt-check */
export type CashierReceiptCheckResultCode = 'approved' | 'checking' | 'received' | 'not_found'

export interface CashierReceiptCheckResult {
  result: CashierReceiptCheckResultCode | string
  message: string
  serverNow?: string | null
}

/** POST /{token}/request-resubmit：收款信息未返回时字段不存在 */
export interface CashierResubmitResult {
  resubmitDeadline: string
  serverNow?: string | null
  bankName?: string
  accountName?: string
  accountNo?: string
  transferAmount?: number
}
