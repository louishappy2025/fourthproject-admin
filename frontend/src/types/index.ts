// ===== 通用结构 =====
export interface PageResp<T> {
  pageNumber: number
  pageSize: number
  totalRow: number
  records: T[]
}

// ===== 认证 =====
/** 门户路由唯一判据，见 docs/api-overview.md */
export type UserType = 'super_admin' | 'tenant_admin' | 'merchant_user' | 'agent_user' | 'code_merchant'

export interface LoginReq {
  username: string
  password: string
  /** 已绑定 Google Authenticator 时必填；首次未绑定可不传 */
  googleCode?: string
}

/** 登录/绑定响应状态：OK=已拿到 JWT；NEED_BIND_GOOGLE=需先扫码绑定 */
export type LoginStatus = 'OK' | 'NEED_BIND_GOOGLE'

export interface LoginResp {
  status: LoginStatus
  token?: string
  message?: string
  tenantId?: number | null
  userType?: UserType
  /** 当前租户系统名称，超管为 null；用于登录后左上角标题 */
  systemName?: string | null
  /** status=NEED_BIND_GOOGLE 时返回，5 分钟内有效 */
  bindToken?: string
  /** otpauth:// URI，前端据此生成二维码 */
  qrCodeUri?: string
}

  /** GET /api/public/tenant-info，登录前按域名识别当前系统 */
export interface PublicTenantInfo {
  id: number
  tenantCode: string
  tenantName: string
  systemName: string
  domain: string
  /** 专属接口域名；有值时后续请求改走这里 */
  apiDomain?: string | null
  status: number
  /** 结算币种，未下发时按 CNY */
  currency?: string | null
  /** 0 或 2 */
  currencyDigits?: number | null
  /** 业务日切分时区，展示时间仍是北京时间 */
  timezone?: string | null
  /** 界面语言 */
  locale?: string | null
}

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

/** 会员首次上传凭证前的可疑行为提示 */
export interface CashierBehaviorHint {
  code: string
  text: string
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
  /** 仅 phase=abnormal 且 showReceiptUpload=true：接收电子回单的邮箱；未开启或未配置时为 null */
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

/** POST /{token}/request-resubmit：收款信息未返回时字段不存在 */
export interface CashierResubmitResult {
  resubmitDeadline: string
  serverNow?: string | null
  bankName?: string
  accountName?: string
  accountNo?: string
  transferAmount?: number
}

export interface GoogleBindReq {
  bindToken: string
  googleCode: string
}

export interface AdminUser {
  adminUserId: number
  username: string
  roleCode: string
  /** 门户路由唯一判据；禁止用 roleCode / tenantId / permissions 推断门户类型 */
  userType: UserType
  tenantId: number | null
  /** 商户用户绑定的商户账号；非 merchant_user 为 null */
  merchantAccount?: string | null
  /** 当前用户持有的权限码平铺数组，用于按钮级权限控制 */
  permissions?: string[]
}

/** 系统权限定义（来自 GET /api/system/permissions） */
export interface Permission {
  id: number
  permissionCode: string
  permissionName: string
  module: string
  /** 资源分组，如 pay.merchant / pay.order；同 groupCode 的权限渲染在同一子节点下 */
  groupCode: string
  description?: string
  sortOrder?: number
}

/** PUT /api/system/roles/{id}/permissions 响应（super_admin 保存时 skipped=true，HTTP 仍为 200） */
export interface RolePermissionsSaveResp {
  skipped?: boolean
  reason?: string
}

/** GET /api/system/roles/{id}/permissions 响应（树结构 + 勾选状态，无需再调 /api/system/permissions） */
export interface RolePermissionsTree {
  roleId: number
  roleName: string
  /** true = 封印角色（super_admin / merchant_user），前端整个勾选区域设为只读 */
  locked: boolean
  tree: {
    module: string
    moduleName: string
    groups: {
      groupCode: string
      groupName: string
      permissions: {
        permissionCode: string
        permissionName: string
        description?: string
        sortOrder?: number
        granted: boolean
      }[]
    }[]
  }[]
}

export interface ChangePasswordReq {
  oldPassword: string
  newPassword: string
}

// ===== 平台租户（仅超级管理员可见）=====
export interface Tenant {
  id: number
  tenantCode: string
  tenantName: string
  systemName: string
  domain: string
  /** 租户专属 API 网关域名；空则使用平台全局默认 */
  apiDomain?: string | null
  /** 未绑定线路时收银台链接使用的域名；空则无法生成收银台链接 */
  cashierDomain?: string | null
  /** 告警飞机群 ID；空则不发告警 */
  alertChatId?: string | null
  /** 结算币种 */
  currency?: string | null
  /** 币种小数位 */
  currencyDigits?: number | null
  /** 业务时区 */
  timezone?: string | null
  /** 界面语言 */
  locale?: string | null
  status: number
  statusName?: string
  /** 是否校验登录 IP 白名单；false 时该系统账号不再校验，记录仍保留 */
  loginIpCheckEnabled?: boolean
  createdAt?: string
  updatedAt?: string
  /** 仅新建时返回 */
  initAdminUsername?: string | null
}

export interface TenantForm {
  id?: number | null
  tenantCode: string
  tenantName: string
  systemName: string
  domain: string
  /** 可选；商户端 API 请求优先走此域名 */
  apiDomain?: string
  /** 可选；未绑定线路时收银台链接使用。编辑传空字符串表示清除 */
  cashierDomain?: string
  /** 可选；告警飞机群 ID。编辑传空字符串表示清除 */
  alertChatId?: string
  /** 结算币种，新建默认 CNY */
  currency?: string
  /** 业务时区，新建默认 Asia/Shanghai */
  timezone?: string
  /** 界面语言，新建默认 zh-CN */
  locale?: string
  status: number
  /** 是否校验登录 IP 白名单；新建默认 true，编辑不传则保持原值 */
  loginIpCheckEnabled?: boolean
  /** 新建租户必填：首个管理员账号；编辑时不传 */
  initAdminUsername?: string
  /** 新建租户必填：首个管理员初始密码；编辑时不传 */
  initAdminPassword?: string
}

export interface TenantQuery {
  pageNumber?: number
  pageSize?: number
  tenantCode?: string
  tenantName?: string
  status?: number
}

/** GET /api/platform/cashier-crypto/stats */
export interface CashierCryptoHourStat {
  hour: string
  plain: number
  encrypted: number
  rejected: number
}

export interface CashierCryptoStats {
  encryptionRequired: boolean
  keyIds: string[]
  hours: CashierCryptoHourStat[]
}

/** GET /api/platform/tenants/region-options，国家预设不入库 */
export interface TenantCountryOption {
  code: string
  name: string
  currency: string
  timezone: string
  locale: string
}

export interface TenantCurrencyOption {
  code: string
  name: string
  fractionDigits: number
}

export interface TenantTimezoneOption {
  id: string
  name: string
  /** 请求当时的 UTC 时差，夏令时地区会变 */
  utcOffset: string
}

export interface TenantLocaleOption {
  code: string
  name: string
}

export interface TenantRegionOptions {
  countries: TenantCountryOption[]
  currencies: TenantCurrencyOption[]
  timezones: TenantTimezoneOption[]
  locales: TenantLocaleOption[]
  defaults: {
    currency: string
    timezone: string
    locale: string
  }
}

// ===== 支付订单 =====
export type OrderStatus = 'created' | 'waiting_callback' | 'forward_failed' | 'matched' | 'pending_review' | 'abnormal' | 'success' | 'failed' | 'expired' | 'cancelled' | 'reversed' | 'split'

export interface AvailableChannel {
  id: number
  channelName: string
  supplierId: number
  supplierName: string
  rate: number
  singleFee: number | null
  supplierBalance: number | null
}

/** 批量转发可用通道 POST /api/withdraw/orders/batch-available-channels */
export interface WithdrawBatchChannel extends AvailableChannel {
  availableCount: number
  unavailableOrderNos: string[]
}

export interface WithdrawBatchBlockedOrder {
  platformOrderNo: string
  status: string | null
  reason: string
}

export interface WithdrawBatchChannelResult {
  total: number
  forwardableCount: number
  channels: WithdrawBatchChannel[]
  blockedOrders: WithdrawBatchBlockedOrder[]
}

export type WithdrawBatchForwardResultCode = 'success' | 'failed' | 'unknown' | 'not_processed'

export interface WithdrawBatchForwardItem {
  platformOrderNo: string
  result: WithdrawBatchForwardResultCode | string
  status: string | null
  message: string | null
}

export interface WithdrawBatchForwardResult {
  total: number
  successCount: number
  failedCount: number
  unknownCount: number
  notProcessedCount: number
  results: WithdrawBatchForwardItem[]
}

export interface PayOrder {
  id?: number
  platformOrderNo: string
  merchantOrderNo: string
  merchantId: number
  merchantName?: string
  agentId?: number
  agentName?: string
  productId: number | null
  productName?: string
  supplierId: number
  supplierName?: string
  channelId: number
  channelName?: string
  amount: number
  merchantRate?: number
  singleFee?: number
  fee?: number
  /** 通道单笔固定成本快照（已计入 cost） */
  channelSingleFee?: number
  cost?: number
  agentRate?: number
  /** point=按点数，percent=按比例；历史订单为 point */
  agentCommissionMode?: string | null
  /** 代理单笔费快照，仅按比例时可能非 0 */
  agentSingleFee?: number | null
  agentCommission?: number
  income?: number
  status: OrderStatus
  statusName?: string
  /** 成功方式 code；未成功过的订单为 null */
  successSource?: string | null
  /** 成功方式中文名；successSource 为 null 时为 null */
  successSourceName?: string | null
  notifyStatus?: string | null
  notifyStatusName?: string | null
  isTest: number
  failReason?: string | null
  /** 收银台付款方取消时填写的原因；未填写为 null */
  cancelReason?: string | null
  remark?: string | null
  callbackAt?: string | null
  forwardedAt?: string | null
  finishedAt?: string | null
  payUrl?: string
  notifyUrl?: string
  clientIp?: string
  requestPayload?: string | null
  callbackPayload?: string | null
  /** 收银台：商户下单透传的付款方标识（会员 ID） */
  payerUserName?: string | null
  /** 本单被标为骗单的时间；点骗子只标本单和本次关闭的订单。null 表示不是骗单 */
  scamMarkedAt?: string | null
  /** 付款方是否已在收银台黑名单；无会员 ID 时为 null */
  payerBlacklisted?: boolean | null
  /** 付款人姓名与其他已拉黑 userId 同名；未填姓名时为 null */
  payerNameBlacklisted?: boolean | null
  /** 同名已拉黑的其他 userId，最多 3 个；payerNameBlacklisted 不为 true 时为 null */
  payerNameBlacklistedUserIds?: string[] | null
  /** 收银台订单列表：付款方买币统计，无会员 ID 时为 null */
  payerStats?: CashierUserStats | null
  /** 本单之前最近 3 笔已上传凭证的订单；无会员 ID 时为 null，没有符合条件的订单时为 [] */
  payerRecentOrders?: PayerRecentOrder[] | null
  /** 这 3 笔里是否有任一笔要求过上传回单；没有符合条件的订单时为 null */
  payerRecentReceiptUploaded?: boolean | null
  /** 收银台撮合：付款人真实姓名 */
  payerRealName?: string | null
  /** 下单时保存的收银台页面链接；非收银台订单为 null */
  cashierUrl?: string | null
  /** 支付宝回单自动审核通过时所依据的回单记录；其他订单为 null */
  receiptMailId?: number | null
  /** locked / proof_submitted / success / failed / released */
  matchStatus?: string | null
  matchProofPath?: string | null
  /** 仅详情接口返回。与 matchProofPath 同序；url 有值时直接展示，为 null 时走 proof-image */
  matchProofImages?: MatchProofImage[] | null
  /** 凭证提交时间，审单队列按此升序 */
  matchProofAt?: string | null
  /** 会员首次上传凭证前的可疑行为提示；没有可疑行为为空数组，不适用时为 null */
  behaviorHints?: CashierBehaviorHint[] | null
  /** 响应生成时已等待的秒数，前端按 serverNow 本地递增 */
  reviewWaitingSeconds?: number | null
  matchExpireAt?: string | null
  matchAbnormalRemark?: string | null
  matchAbnormalAt?: string | null
  /** 当前异常是否要求付款方看到申请电子回单提示 */
  matchAbnormalShowReceipt?: boolean | null
  /** 当前异常是否禁止会员重新上传凭证 */
  matchAbnormalForbidUpload?: boolean | null
  /** 最近一次异常说明；会员重新上传后仍保留 */
  matchLastAbnormalRemark?: string | null
  /** 最近一次标记异常时间；会员重新上传后仍保留 */
  matchLastAbnormalAt?: string | null
  /** 审核驳回内部备注，仅后台可见 */
  matchRejectRemark?: string | null
  /** 付款方重新提交凭证时间；有值时审核页提示已重新提交 */
  matchProofResubmittedAt?: string | null
  /** AI 凭证分析：pending / done / failed；未开启或不适用为 null */
  matchAiStatus?: string | null
  /** 综合可信度 0-100：AI 识图可信度结合与订单的核对结果；仅 done 时有值 */
  matchAiConfidence?: number | null
  /** AI 分析结论，多行文本 */
  matchAiAnalysis?: string | null
  /** AI 自动审单：approved / receipt / manual；未开启自动审单为 null */
  matchAiAction?: string | null
  /** 当前可执行的审核动作；null 表示不可审核。未下发时前端按 status 兜底 */
  matchAvailableActions?: Array<'approve' | 'reject' | 'mark-abnormal' | 'upload-proof' | 'direct-success' | 'fail' | 'supplement'> | null
  withdrawOrderNo?: string | null
  /** 撮合代付单所属系统 ID */
  withdrawTenantId?: number | null
  /** 撮合代付单所属系统名称。当前系统的代付单为「本系统」，共享代付单为来源系统名称 */
  withdrawTenantName?: string | null
  /** 本系统代付单的代付商户名称，与系统名拼成「本系统 · 商户」；共享代付单、转三方、码商收款号时为 null */
  withdrawMerchantName?: string | null
  /** 撮合代付单收款账户名 */
  withdrawAccountName?: string | null
  /** 撮合代付单收款账号 */
  withdrawAccountNo?: string | null
  /** 撮合代付单收款银行 */
  withdrawBankName?: string | null
  /** 支行名称；支付宝付款码时为链接 */
  withdrawSubbranch?: string | null
  /** bank_card / alipay / alipay_qr 等 */
  withdrawPaymentMethod?: string | null
  /** 撮合代付单累计取消撮合次数（换号或撮合后主动取消） */
  withdrawCashierCancelCount?: number | null
  /** 撮合代付单当前状态；无代付单时为 null。失败/冲正等终态时只能驳回或标记失败 */
  withdrawOrderStatus?: string | null
  /** 1~4 代付单撮合；5 码商收款号 */
  matchStep?: number | null
  codeMerchantId?: number | null
  codeMerchantAccount?: string | null
  codeMerchantRate?: number | null
  codeMerchantCommission?: number | null
  codeAccountId?: number | null
  codeAccountName?: string | null
  codeAccountNo?: string | null
  codeAccountBankName?: string | null
  codeAccountPaymentMethod?: string | null
  codeAccountType?: string | null
  codeAccountTypeName?: string | null
  createdAt: string
  updatedAt?: string
}

/** 代收整单退款记录（docs 3.9B）。列表按新的在前。 */
export interface PayOrderRefund {
  refundNo: string
  payOrderNo: string
  amount: number
  reason: string
  /** refunding / refunded / failed */
  status: string
  supplierRefundNo?: string | null
  resultMessage?: string | null
  operatorUsername?: string | null
  createdAt?: string | null
  finishedAt?: string | null
}

export interface PayOrderQuery {
  pageNumber?: number
  pageSize?: number
  platformOrderNo?: string
  merchantOrderNo?: string
  status?: string
  isTest?: number
  merchantId?: number
  productId?: number
  supplierId?: number
  channelId?: number
  amountMin?: number
  amountMax?: number
  agentId?: number
  startAt?: string
  endAt?: string
  /** 收银台订单：会员 ID 精确匹配 */
  payerUserName?: string
  /** 收银台订单：付款人姓名，模糊匹配 */
  payerRealName?: string
  /** 收银台订单：关联代付平台订单号，模糊匹配 */
  withdrawOrderNo?: string
  /** 收银台订单：收款人姓名，模糊匹配 */
  withdrawAccountName?: string
  /** 收银台订单：代付来源，精确匹配 */
  withdrawTenantId?: number
  /** 收银台订单：成功方式大类 receipt / proof，或具体方式 code */
  successSource?: string
  /** 收银台订单：true 只看骗单；与 status=success 同时传即为损失明细 */
  scam?: boolean
  /** 完成时间起，筛选 finished_at */
  finishedStartAt?: string
  /** 完成时间止，筛选 finished_at */
  finishedEndAt?: string
}

/** 代付来源 / 共享接收方下拉项 */
export interface SourceSystemOption {
  id: number
  tenantName: string
}

/** 代付订单列表查询（含代付专有筛选字段） */
export interface WithdrawOrderQuery extends PayOrderQuery {
  supplierOrderNo?: string
  notifyStatus?: string
  accountNo?: string
  accountName?: string
  bankName?: string
  parentOrderNo?: string
  isReversed?: boolean
  /** true 仅返回存在子单的父单，含处理中 split 及同步完成后的 success / failed */
  isSplitParent?: boolean
  /** 与该系统仍有效或已成功的收银台撮合（locked / proof_submitted / success），已释放或失败不计入 */
  sharedToTenantId?: number
  finishedStartAt?: string
  finishedEndAt?: string
}

/** 收银台实时审单队列 GET /api/pay/cashier-orders/review-queue */
export interface CashierReviewQueue extends PageResp<PayOrder> {
  /** 服务端基准时间，等待时长按它本地递增 */
  serverNow?: string | null
}

/** 收银台订单统计 GET /api/pay/cashier-orders/stats */
export interface CashierOrderStatsGroup {
  count: number
  totalAmount: number
  totalFee: number
}

export interface CashierOrderStats {
  matched: CashierOrderStatsGroup
  pendingReview: CashierOrderStatsGroup
  abnormal: CashierOrderStatsGroup
  success: CashierOrderStatsGroup
  failed: CashierOrderStatsGroup
  /** 收款失败中的拉空单，是 failed 的子集；只统计本功能上线后的订单 */
  failedNoMatch?: CashierOrderStatsGroup | null
  /** 收款成功订单平均处理时长（秒）；无成功订单时为 null */
  avgSuccessSeconds?: number | null
  /** 被点过「骗子」的收银台订单，含成功、已冲正、点骗子时关闭的失败单；按下单时间统计 */
  scam?: CashierOrderStatsGroup | null
  /** scam 中仍为收款成功的部分；已冲正和被关闭的失败单不算损失 */
  scamLoss?: CashierOrderStatsGroup | null
  /** 骗单率（百分比，两位小数）；分子为全部骗单，分母为当前仍成功笔数，可能超过 100%；无成功订单时为 0 */
  scamRate?: number | null
  /** 回单完成，是 success 的子集 */
  successReceipt?: CashierOrderStatsGroup | null
  /** 凭证完成，是 success 的子集 */
  successProof?: CashierOrderStatsGroup | null
  /** 回单完成占比（百分比，两位小数）；无成功订单时为 0 */
  successReceiptRate?: number | null
  /** 凭证完成占比（百分比，两位小数）；无成功订单时为 0 */
  successProofRate?: number | null
  /** 成功方式明细，固定 6 项 */
  successBySource?: CashierOrderSuccessSourceStat[] | null
}

export interface CashierOrderSuccessSourceStat {
  successSource: string
  name: string
  group: string
  count: number
  totalAmount: number
  totalFee: number
  rate: number
}

export type CashierOrderStatsQuery = Omit<PayOrderQuery, 'pageNumber' | 'pageSize'>

/** 收银台会员行为漏斗 GET /api/pay/cashier-events/funnel */
export interface CashierEventFunnelRow {
  finalStatus: string
  finalStatusLabel: string
  sessionCount: number
  openedCount: number
  events: Record<string, number>
}

export interface CashierEventFunnel {
  startAt?: string | null
  endAt?: string | null
  rows: CashierEventFunnelRow[]
  total: CashierEventFunnelRow
  eventLabels: Record<string, string>
}

export interface CashierEventFunnelQuery {
  startAt?: string
  endAt?: string
  merchantId?: number
  lineId?: number
}

/** 单个收银台订单的会员行为 GET /api/pay/cashier-events/timeline */
export interface CashierEventTimelineItem {
  type: string
  label: string
  source?: string | null
  occurredAt?: string | null
  durationMs?: number | null
  clientIp?: string | null
}

export interface CashierEventTimeline {
  platformOrderNo: string
  merchantOrderNo?: string | null
  merchantId?: number | null
  amount?: number | null
  userName?: string | null
  lineId?: number | null
  apiDomain?: string | null
  finalStatus?: string | null
  finalStatusLabel?: string | null
  finalAt?: string | null
  createdAt?: string | null
  openedAt?: string | null
  openedIp?: string | null
  openedUa?: string | null
  eventsPurged?: boolean | null
  events: CashierEventTimelineItem[]
}

/** 支付宝电子回单邮件 GET /api/cashier/receipt-mails */
export interface ReceiptMail {
  id: number
  messageId?: string | null
  attachmentNo?: number | null
  mailFrom?: string | null
  mailSubject?: string | null
  receivedAt?: string | null
  authResults?: string | null
  fileName?: string | null
  /** voucher / transfer / flow_proof */
  receiptType?: string | null
  receiptNo?: string | null
  tradeNo?: string | null
  payerName?: string | null
  payerAccount?: string | null
  payeeName?: string | null
  payeeAccount?: string | null
  /** alipay / bank_card */
  payeeAccountType?: string | null
  payeeInstitution?: string | null
  amount?: number | null
  payTime?: string | null
  result?: string | null
  resultDetail?: string | null
  payOrderNo?: string | null
  createdAt?: string | null
  updatedAt?: string | null
}

export interface ReceiptMailQuery {
  pageNumber: number
  pageSize: number
  result?: string
  payOrderNo?: string
  tradeNo?: string
  startTime?: string
  endTime?: string
}

/** 代付订单统计分组 GET /api/withdraw/orders/stats */
export interface WithdrawOrderStatsGroup {
  count: number
  totalAmount: number
  totalFee: number
}

export interface WithdrawOrderStats {
  /** 待转发：已下单但从未转发通道 */
  created: WithdrawOrderStatsGroup
  pending: WithdrawOrderStatsGroup
  waitingCallback: WithdrawOrderStatsGroup
  success: WithdrawOrderStatsGroup
  failed: WithdrawOrderStatsGroup
  /** 平均出款速度（秒）；无成功订单时为 null */
  avgSuccessSeconds?: number | null
}

/** 代付订单统计查询：与列表（3.9）筛选条件完全一致，不含分页 */
export type WithdrawOrderStatsQuery = Omit<WithdrawOrderQuery, 'pageNumber' | 'pageSize'>

/** 管理端收银台下单（POST /api/pay/cashier、/api/withdraw/cashier） */
/** 支付收银台下单请求 POST /api/pay/cashier */
export interface PayCashierCreateRequest {
  merchantId: number
  productId: number
  amount: number
  merchantOrderNo: string
  testOrder: boolean
  /** 客户端 IP（顶层字段，可选） */
  clientIp?: string
  /** 覆盖本次回调地址（顶层字段，可选） */
  notifyUrl?: string
  /** 商户透传字段，平台原样回传，不参与业务解析（可选 JSON 字符串） */
  extraParams?: string
}

/** 代付收银台 items 单条 POST /api/withdraw/cashier/batch（租户端用 paymentMethod，见 docs/api-order.md 2.2） */
export interface WithdrawCashierCreateRequest {
  merchantId: number
  paymentMethod: PaymentMethod
  amount: number
  merchantOrderNo: string
  testOrder: boolean
  /** 收款银行名称（银行卡必填；支付宝等可不传） */
  bankName?: string
  /** 收款人姓名（顶层字段，必填） */
  accountName: string
  /** 银行卡号/账号（顶层字段，必填） */
  accountNo: string
  /** 支行名称（顶层字段，可选） */
  subbranch?: string
  /** 卡类型，默认 "0"（顶层字段，可选） */
  cardType?: string
  /** 商户透传字段，平台原样回传，不参与业务解析（可选 JSON 字符串） */
  extraParams?: string
}

/** @deprecated 使用 PayCashierCreateRequest / WithdrawCashierCreateRequest */
export interface CashierCreateRequest {
  merchantId: number
  productId: number
  amount: number
  merchantOrderNo: string
  extraParams?: string
  testOrder: boolean
}

export interface CashierCreateResponse {
  platformOrderNo: string
  status: string
  amount: number
  payUrl: string | null
}

/** 收银台/门户批量下单单笔结果（docs/api-order.md 2.2.1、api-merchant-portal.md 15.12） */
export interface CashierBatchItemResult {
  index: number
  success: boolean
  platformOrderNo: string | null
  status: string | null
  amount: number
  errorMessage: string | null
}

export interface WithdrawCashierBatchRequest {
  items: WithdrawCashierCreateRequest[]
  /** 操作人自己的谷歌验证码，整批共用一次 */
  googleCode: string
}

export interface CashierBatchResponse {
  results: CashierBatchItemResult[]
}

/** @deprecated 请使用 CashierCreateRequest */
export interface CreatePayOrderReq {
  merchantId: number
  merchantOrderNo: string
  productIdentifier: string
  amount: number
  notifyUrl: string
  returnUrl?: string
  clientIp: string
  isTest: number
}

/** @deprecated 请使用 CashierCreateResponse */
export interface CreatePayOrderResp {
  platformOrderNo: string
  payUrl: string
  status: string
}

// ===== 代付订单 =====
export interface WithdrawOrder {
  id?: number
  platformOrderNo: string
  merchantOrderNo: string
  merchantId: number
  merchantName?: string
  agentId?: number
  agentName?: string
  productId?: number
  productName?: string
  supplierId?: number
  supplierName?: string
  channelId?: number
  channelName?: string
  amount: number
  merchantRate?: number
  singleFee?: number
  fee?: number
  /** 通道单笔固定成本快照（已计入 cost） */
  channelSingleFee?: number
  cost?: number
  agentRate?: number
  /** point=按点数，percent=按比例；历史订单为 point */
  agentCommissionMode?: string | null
  /** 代理单笔费快照，仅按比例时可能非 0 */
  agentSingleFee?: number | null
  agentCommission?: number
  income?: number
  bankName?: string
  accountName?: string
  accountNo?: string
  supplierOrderNo?: string | null
  parentOrderNo?: string | null
  /** 仅 status=split 的父单有值 */
  splitSummary?: WithdrawSplitSummary | null
  status: OrderStatus
  statusName?: string
  notifyStatus?: string | null
  notifyStatusName?: string | null
  isTest: number
  isReversed?: boolean
  /** 为 true 时不再参与新的收银台撮合，订单状态不变 */
  matchPaused?: boolean
  /** 收银台撮合累计取消次数（换号或撮合后主动取消） */
  cashierCancelCount?: number | null
  failReason?: string | null
  /** 付款方在收银台取消时填写的原因 */
  cancelReason?: string | null
  /** 收银台撮合关联的代收平台订单号；未撮合时为 null */
  matchPayOrderNo?: string | null
  /** 会员上传的支付凭证文件名，多张以英文逗号分隔 */
  matchProofPath?: string | null
  /** 仅详情接口返回。与 matchProofPath 同序；url 有值时直接展示，为 null 时走 proof-image */
  matchProofImages?: MatchProofImage[] | null
  /** 会员上传支付凭证的时间 */
  matchProofAt?: string | null
  remark?: string | null
  callbackAt?: string | null
  forwardedAt?: string | null
  finishedAt?: string | null
  requestPayload?: string | null
  callbackPayload?: string | null
  createdAt: string
  updatedAt?: string
}

export interface WithdrawSplitSummary {
  total: number
  success: number
  failed: number
  pending: number
  display: string
}

export interface WithdrawOrderSplitItem {
  amount: number
  channelId: number | undefined
}

export interface WithdrawOrderSplitRequest {
  splits: WithdrawOrderSplitItem[]
}

/** @deprecated 请使用 CashierCreateRequest */
export interface CreateWithdrawOrderReq {
  merchantId: number
  merchantOrderNo: string
  productIdentifier: string
  amount: number
  bankCardNo: string
  bankName: string
  accountName: string
  notifyUrl: string
  isTest: number
}

export interface RepairLog {
  id: number
  platformOrderNo: string
  merchantOrderNo?: string
  orderType: string
  status: string
  operatorName?: string
  remark?: string
  createdAt: string
}

export interface RepairLogQuery {
  platformOrderNo?: string
  merchantOrderNo?: string
  status?: string
  startAt?: string
  endAt?: string
  pageNumber?: number
  pageSize?: number
}

export interface OrderRepairReq {
  platformOrderNo: string
  orderType: 'pay' | 'withdraw'
}

/** 代付管理员（Telegram），见 /api/withdraw/df-admins */
export interface WithdrawDfAdmin {
  id: number
  tenantId: number
  merchantId: number
  telegramUsername: string
  createdAt?: string
  updatedAt?: string
}

export interface WithdrawDfAdminSaveReq {
  merchantId: number
  telegramUsername: string
}

// ===== 商户 =====
export interface Merchant {
  id: number
  account: string
  merchantName: string
  agentId?: number
  agentName?: string
  groupId?: number | null
  groupName?: string | null
  /** 收银台线路；null 表示新订单使用系统收银台域名 */
  cashierLineId?: number | null
  cashierLineName?: string | null
  orderIpWhitelist?: string
  /** 代收下单 IP 白名单校验：1=开启（默认），0=关闭 */
  ipWhitelistEnabled?: number | null
  /** 代收商户：1=支付宝产品不再兜底银行卡，0=允许（默认） */
  alipayBankFallbackDisabled?: number | null
  /** 代收商户：1=内层支付宝新会员优先码商单和通道，0=关闭（默认） */
  innerNewMemberEnabled?: number | null
  /** 代收商户：1=内层支付宝没有代付单时继续码商单和通道，0=关闭（默认） */
  innerEmptyOrderEnabled?: number | null
  /** 逗号分隔多个飞机群 ID（字符串，与供应商 airplaneGroupId 不同） */
  airplaneGroupIds?: string | null
  notifyPersons?: string | null
  remindAmount?: number
  /** 余额：当日订单累积收益（结算后清零） */
  balance?: number
  prepayUsdt?: number
  /** 预付：代收专用；bot +/- 维护；可为负表示商户欠平台 */
  prepayCny?: number
  /** 差额 = prepayCny − balance（后端已算好） */
  difference?: number
  status: number
  statusName?: string
  orderEnabled: number
  orderEnabledName?: string
  realtimeEnabled: number
  realtimeEnabledName?: string
  /** 代付商户：是否允许后台手动提交代付；代收商户无此字段 */
  manualSubmitEnabled?: number
  manualSubmitEnabledName?: string
  notifyUrl?: string
  /** 列表和详情不再返回。查看请走对接信息接口 */
  secretKey?: string
  /** 1 表示测试商户；收银台可与测试产品联动 testOrder */
  isTest?: number
  createdAt?: string
  todaySuccessCount?: number
  todaySuccessAmount?: number
  todayPlatformIncome?: number
  last1hSuccessRate?: number
  /** 今日被点「骗子」标记的收银台订单笔数，含成功、已冲正、点骗子时关闭的失败单 */
  todayScamCount?: number | null
  /** 今日骗单率（百分比，两位小数） */
  todayScamRate?: number | null
  extendMode?: string
  monitorAmount?: number
  /** 代付商户：超时撤单时间（分钟），0 表示不做超时处理 */
  cancelTimeoutMinutes?: number
  /** 代付商户：已建单未提交时的自动驳回超时（秒），null 或 0 不启用 */
  autoRejectSeconds?: number | null
  /** 代付商户：按金额单独设置的驳回秒数，按列表顺序取第一条命中 */
  autoRejectAmountRules?: AutoRejectAmountRule[] | null
  /** 代付商户：按金额单独设置的延迟转发秒数，按列表顺序取第一条命中 */
  autoForwardDelayAmountRules?: AutoForwardDelayAmountRule[] | null
  /** 延迟转发金额下限（元），JSON 数字，null 不限 */
  autoForwardAmountMin?: number | string | null
  /** 延迟转发金额上限（元），JSON 数字，null 不限 */
  autoForwardAmountMax?: number | string | null
  /** 延迟转发固定额度，JSON 数字数组字符串，null 或空表示不过滤 */
  autoForwardFixedAmounts?: string | null
  usdtMarkup?: number | string | null
  remark?: string | null
  /** 代付商户：订单反查，1=开启 0=关闭 */
  reverseQueryEnabled?: number
  reverseQueryUrl?: string | null
  reverseQueryMerchantNo?: string | null
  reverseQueryRemitId?: string | null
  /** 详情/列表为脱敏值（前4后4，中间 ****），编辑不改时原样回传 */
  reverseQueryAesKey?: string | null
  reverseQueryMd5Key?: string | null
}

// ===== 下拉 Options 精简类型 =====
/** options 接口通用查询：订单筛选传 includeDisabled=true；配置表单不传 */
export interface OptionsQuery {
  includeDisabled?: boolean
}

export interface MerchantOption {
  id: number
  account: string
  merchantName: string
  agentName?: string
  status: number
  balance?: number
  prepayUsdt?: number
  /** 代收专用：预付 */
  prepayCny?: number
  usdtMarkup?: number | string | null
}

/** 代建弹窗商户选择结果（U 充值 / 预付借款共用） */
export interface MerchantSelectInfo {
  account: string
  merchantName: string
  balance?: number
  prepayUsdt?: number
  prepayCny?: number
  usdtMarkup?: number
}

export interface SupplierOption {
  id: number
  supplierName: string
  serviceName?: string
  status: number
  callbackType?: string
}

/** GET /api/pay|withdraw/suppliers/callback-types */
export interface CallbackTypeOption {
  code: string
  label: string
}

export interface ChannelOption {
  id: number
  channelName: string
  supplierName?: string
  rate?: number
  status: number
}

export interface ProductOption {
  id: number
  productName: string
  productIdentifier: string
  status: number
  /** direct=普通代收，cashier=收银台撮合 */
  payMode?: string
}

export interface RoleOption {
  id: number
  roleName: string
  roleCode: string
  status: number
}

export interface AgentOption {
  id: number
  account: string
  balance?: number
  status: number
}

export interface MerchantBalanceAdjustReq {
  amount: number
  remark?: string
}

export interface MerchantBalanceAdjustResp {
  merchantId: number
  balanceBefore: number
  balanceAfter: number
  amount: number
}

/** 自动结算时间 PUT /settle-config；GET 可能返回字符串、null 或 { time } */
export interface SettleTimeConfig {
  /** HH:mm；空串或 null 表示取消自动结算 */
  time: string | null
}

/** 代收商户对接信息（GET /api/pay/merchants/{id}/api-info） */
export interface PayMerchantApiInfo {
  merchantId: number
  account: string
  merchantName: string
  secretKey: string
  payApiGateway: string
  orderUrl?: string | null
  queryUrl?: string | null
  serverIp: string
  callbackIp?: string | null
  channelCodes?: string[] | null
}

/** 代付商户对接信息（GET /api/withdraw/merchants/{id}/api-info） */
export interface WithdrawMerchantApiInfo {
  merchantId: number
  account: string
  merchantName: string
  secretKey: string
  withdrawApiGateway: string
  orderUrl?: string | null
  queryUrl?: string | null
  serverIp: string
  callbackIp?: string | null
  channelCodes?: string[] | null
}

/** 代付商户指定金额延迟转发时间。区间与固定金额命中任意一个即可，多条按顺序取第一条 */
export interface AutoForwardDelayAmountRule {
  /** 金额区间下限（元，含），null 不限，须 > 0 */
  minAmount?: number | null
  /** 金额区间上限（元，含），null 不限，须 > 0 且不小于下限 */
  maxAmount?: number | null
  /** 固定金额（元），与其中某一项相等即命中 */
  fixedAmounts?: number[] | null
  /** 命中后的延迟转发时间（秒），1~86400 */
  seconds: number
}

/** 代付商户指定金额驳回时间。区间与固定金额命中任意一个即可，多条按顺序取第一条 */
export interface AutoRejectAmountRule {
  /** 金额区间下限（元，含），null 不限，须 > 0 */
  minAmount?: number | null
  /** 金额区间上限（元，含），null 不限，须 > 0 且不小于下限 */
  maxAmount?: number | null
  /** 固定金额（元），与其中某一项相等即命中 */
  fixedAmounts?: number[] | null
  /** 命中后的驳回时间（秒），1~604800 */
  seconds: number
}

export interface MerchantForm {
  id?: number | null
  account: string
  merchantName: string
  agentId?: number | null
  groupId?: number | null
  orderIpWhitelist?: string
  /** 代收下单 IP 白名单校验：1=开启（默认），0=关闭 */
  ipWhitelistEnabled?: number | null
  /** 代收商户：1=支付宝产品不再兜底银行卡，0=允许（默认） */
  alipayBankFallbackDisabled?: number | null
  /** 代收商户：1=内层支付宝新会员优先码商单和通道，0=关闭（默认） */
  innerNewMemberEnabled?: number | null
  /** 代收商户：1=内层支付宝没有代付单时继续码商单和通道，0=关闭（默认） */
  innerEmptyOrderEnabled?: number | null
  /** 逗号分隔多个飞机群 ID（字符串） */
  airplaneGroupIds?: string | null
  notifyPersons?: string | null
  remindAmount?: number | null
  status: number
  orderEnabled: number
  realtimeEnabled: number
  /** 代付商户：手动提交代付开关；代收商户勿传 */
  manualSubmitEnabled?: number
  notifyUrl?: string
  extendMode?: string
  monitorAmount?: number | null
  /** 代付商户：超时撤单时间（分钟），0 表示不做超时处理 */
  cancelTimeoutMinutes?: number | null
  /** 代付商户：已建单未提交时的自动驳回超时（秒），0 不启用 */
  autoRejectSeconds?: number | null
  /** 代付商户：指定金额驳回时间；编辑时传空数组会清空 */
  autoRejectAmountRules?: AutoRejectAmountRule[] | null
  /** 代付商户：指定金额延迟转发时间；编辑时传空数组会清空 */
  autoForwardDelayAmountRules?: AutoForwardDelayAmountRule[] | null
  /** 延迟转发金额下限（元），JSON 数字，空值提交 null */
  autoForwardAmountMin?: number | string | null
  /** 延迟转发金额上限（元），JSON 数字，空值提交 null */
  autoForwardAmountMax?: number | string | null
  /** 延迟转发固定额度，JSON 数字数组字符串 */
  autoForwardFixedAmounts?: string | null
  usdtMarkup?: number | string | null
  remark?: string | null
  /** 仅新建且同时填写登录用户名时作为初始密码，保存后无法再查看 */
  loginPassword?: string | null
  /** 新增时可选：同步创建 merchant_user；填写时必须同时提供 loginPassword */
  loginUsername?: string | null
  /** 代付商户：订单反查，1=开启 0=关闭 */
  reverseQueryEnabled?: number
  reverseQueryUrl?: string | null
  reverseQueryMerchantNo?: string | null
  reverseQueryRemitId?: string | null
  reverseQueryAesKey?: string | null
  reverseQueryMd5Key?: string | null
}

/** PUT /merchants/{id}/login-account/password */
export interface MerchantLoginPasswordReq {
  newPassword: string
}

export interface MerchantQuery {
  pageNumber?: number
  pageSize?: number
  account?: string
  agentId?: number
  status?: number
  /** 代收商户列表/导出：prepayCny / balance / difference，不传按 ID 倒序 */
  sortField?: 'prepayCny' | 'balance' | 'difference'
  /** asc 正序 / desc 倒序；仅在传了 sortField 时生效 */
  sortOrder?: 'asc' | 'desc'
}

/** 代收商户/供应商列表汇总 GET /api/pay/merchants/stats、/api/pay/suppliers/stats */
export interface PayEntityStats {
  total: number
  totalPrepayCny: number
  totalBalance: number
  totalDifference: number
}

/** 代付商户列表汇总 GET /api/withdraw/merchants/stats */
export interface WithdrawMerchantStats {
  total: number
  totalBalance: number
  totalPrepayUsdt: number
}

/** 代收产品 / 商户分档金额。固定金额填 amount，范围填 minAmount 与 maxAmount，rate 不填表示用默认费率 */
export interface PayAmountTier {
  amount?: number | null
  minAmount?: number | null
  maxAmount?: number | null
  /** 小数费率，0.045 = 4.5%；不填表示用默认费率 */
  rate?: number | null
}

export interface MerchantRate {
  id: number
  payMerchantId?: number
  withdrawMerchantId?: number
  payProductId?: number
  withdrawProductId?: number
  productId?: number
  productName?: string
  merchantRate: number
  singleFee: number
  /** 产品建议默认费率，批量绑定时预填用 */
  productDefaultRate?: number | null
  productDefaultSingleFee?: number | null
  /** 所属代理代收佣金，只说明其中分给代理的部分，不加入 merchantRate */
  agentPayRate?: number | null
  /** 商户单独下单金额：range / fixed / tiered；null 表示跟随产品 */
  amountType?: string | null
  minAmount?: number | null
  maxAmount?: number | null
  /** 固定金额 JSON 数组字符串，如 "[100,200,500]" */
  fixedAmounts?: string | null
  /** amountType=tiered 时的金额档位；其他模式为空数组 */
  amountTiers?: PayAmountTier[] | null
  createdAt?: string
}

export interface MerchantRateForm {
  productId?: number
  /** 分档且每档都设了费率、编辑已有绑定时可不传，后端保留原值 */
  merchantRate?: number
  singleFee?: number
  /** 不传表示不修改；空对象表示清除，改为跟随产品 */
  amountLimit?: MerchantAmountLimit | null
}

/** 商户在产品上的单独金额限制。amountType 为空表示跟随产品 */
export interface MerchantAmountLimit {
  amountType?: string | null
  minAmount?: number | null
  maxAmount?: number | null
  fixedAmounts?: string | null
  /** amountType=tiered 时必填，1~50 档 */
  amountTiers?: PayAmountTier[] | null
}

/** 批量绑定弹窗产品行（docs/api-merchant.md 4.A.9A） */
export interface MerchantProductForBind {
  productId: number
  productName: string
  status: number
  statusName?: string
  defaultMerchantRate: number | null
  defaultSingleFee: number | null
  agentPayRate: number | null
  suggestedRate: number | null
  alreadyBound: boolean
  /** 已绑定时的绑定记录 ID，单行解绑用（docs/api-merchant.md 4.A.9A） */
  currentRateId: number | null
  currentMerchantRate: number | null
  currentSingleFee: number | null
  /** 产品自身金额限制，跟随产品时用于展示 */
  productAmountType?: string | null
  productMinAmount?: number | null
  productMaxAmount?: number | null
  productFixedAmounts?: string | null
  /** 已绑定的商户单独金额；null 表示跟随产品 */
  currentAmountType?: string | null
  currentMinAmount?: number | null
  currentMaxAmount?: number | null
  currentFixedAmounts?: string | null
  /** 产品 amountType=tiered 时的档位；其他模式为空数组 */
  productAmountTiers?: PayAmountTier[] | null
  /** 已绑定时商户自己的档位；非分档为空数组 */
  currentAmountTiers?: PayAmountTier[] | null
}

/** 商户维度批量绑定/更新产品费率（docs/api-merchant.md 4.A.9B） */
export interface MerchantRateBindItem {
  productId: number
  /** 分档且每档都设了费率、更新已有绑定时可不传，后端保留原值 */
  merchantRate?: number
  singleFee?: number
  /** 不传表示不修改；空对象表示清除，改为跟随产品 */
  amountLimit?: MerchantAmountLimit | null
}

export interface MerchantRateBindForm {
  items: MerchantRateBindItem[]
}

/** 商户维度批量解绑产品（docs/api-merchant.md 4.A.9C） */
export interface MerchantRateUnbindForm {
  productIds: number[]
}

/** 代收商户-通道绑定（docs/api-merchant.md 4.A.10） */
export interface MerchantChannel {
  id: number
  merchantId: number
  channelId: number
  channelName: string
  weight: number
  /** 通道当前费率（只读，来自 pay_channel.rate） */
  channelRate: number
  /** 通道当前单笔费（只读，来自 pay_channel.single_fee） */
  channelSingleFee: number
  /** 通道启用状态（只读，来自 pay_channel.status） */
  channelStatus: number
  /** 商户-通道绑定启用状态：1=启用，0=禁用 */
  status: number
}

/** 代收商户-通道批量绑定（docs/api-merchant.md 4.A.11） */
export interface MerchantChannelBatchItem {
  channelId: number
  weight?: number
}

export interface MerchantChannelBatchForm {
  items: MerchantChannelBatchItem[]
}

/** 代收商户-通道批量解绑（docs/api-merchant.md 4.A.11A） */
export interface MerchantChannelUnbindForm {
  channelIds: number[]
}

/** POST /api/pay/merchants/{id}/channels/import-from-group */
export interface MerchantChannelImportFromGroupReq {
  groupIds?: number[]
  groupId?: number
}

export interface MerchantChannelImportFromGroupResp {
  added: number
}

/** 代付商户产品通道优先绑定（docs/api-merchant.md 4.B.11，仍按产品维度） */
export interface MerchantProductChannel {
  id: number
  merchantId: number
  productId: number
  channelId: number
  channelName: string
  weight: number
}

export interface MerchantProductChannelForm {
  channelId?: number
  weight: number
}

/** POST .../channels/import-from-group */
export interface MerchantProductChannelImportFromGroupReq {
  groupIds?: number[]
  groupId?: number
}

export interface MerchantProductChannelImportFromGroupResp {
  added: number
}

// ===== 代收供应商（/api/pay/suppliers）=====
export interface Supplier {
  id: number
  supplierName: string
  serviceName?: string
  merchantIdentifier?: string
  /** 列表和详情一律为脱敏值，不能当真实密钥回写。更换走改密钥接口 */
  secretKey?: string
  orderSubmitUrl?: string
  queryStatusUrl?: string
  balanceQueryUrl?: string
  callbackMonitor?: string
  callbackUrl?: string
  callbackType?: string
  callbackTypeName?: string
  callbackIpWhitelist?: string
  callbackTimeoutMinutes?: number
  airplaneGroupId?: number | null
  singlePrefix?: string
  balance?: number
  /** 预付总额：平台累计下发给供应商的金额，代收订单不修改此字段 */
  prepayCny?: number | null
  /** 授信线：0=不限制，正值=纯预付，负值=担保；触发条件为差额 ≤ 授信 */
  creditLimit?: number | null
  /** 差额 = prepayCny - balance（只读，随代收成功自然缩小） */
  difference?: number | null
  status: number
  statusName?: string
  createdAt?: string
  updatedAt?: string
}

export interface SupplierForm {
  id?: number | null
  supplierName: string
  serviceName?: string
  merchantIdentifier?: string
  secretKey?: string
  orderSubmitUrl?: string
  queryStatusUrl?: string
  balanceQueryUrl?: string
  callbackMonitor?: string
  callbackUrl?: string
  callbackType?: string
  callbackIpWhitelist?: string
  callbackTimeoutMinutes?: number
  airplaneGroupId?: number | null
  singlePrefix?: string
  /** 授信线，默认 0 不限制；与差额比较 */
  creditLimit?: number | null
  status: number
}

export interface SupplierQuery {
  pageNumber?: number
  pageSize?: number
  supplierName?: string
  status?: number
  callbackType?: string
}

// ===== 代付供应商（/api/withdraw/suppliers）=====
export interface WithdrawSupplier {
  id: number
  supplierName: string
  serviceName?: string
  merchantIdentifier?: string
  /** 列表和详情一律为脱敏值，不能当真实密钥回写。更换走改密钥接口 */
  secretKey?: string
  orderSubmitUrl?: string
  queryStatusUrl?: string
  balanceQueryUrl?: string
  balance?: number | null
  callbackUrl?: string
  callbackType?: string
  callbackTypeName?: string
  callbackIpWhitelist?: string
  callbackTimeoutMinutes?: number
  airplaneGroupId?: number | null
  singlePrefix?: string
  status: number
  statusName?: string
  createdAt?: string
  updatedAt?: string
}

export interface WithdrawSupplierForm {
  id?: number | null
  supplierName: string
  serviceName?: string
  merchantIdentifier?: string
  secretKey?: string
  orderSubmitUrl?: string
  queryStatusUrl?: string
  balanceQueryUrl?: string
  callbackUrl?: string
  callbackType?: string
  callbackIpWhitelist?: string
  callbackTimeoutMinutes?: number
  airplaneGroupId?: number | null
  singlePrefix?: string
  status: number
}

export interface WithdrawSupplierQuery {
  pageNumber?: number
  pageSize?: number
  supplierName?: string
  status?: number
}

// ===== 通道（代收/代付共用结构，路径不同）=====
export interface Channel {
  id: number
  supplierId: number
  supplierName?: string
  channelName: string
  /** 三方通道产品编号，与文档 supplierProductId 一致 */
  supplierProductId?: string
  /** @deprecated 旧接口字段，若仍存在则与 supplierProductId 同义 */
  channelCode?: string
  rate: number
  weight: number
  priorityStatus: number
  priorityStatusName?: string
  singleFee: number
  /** range=区间，fixed=固定额度 */
  amountType?: string | null
  /** 单笔最低限额（元），区间模式；JSON 数字，null 不限 */
  minAmount?: number | string | null
  /** 单笔最高限额（元），区间模式；JSON 数字，null 不限 */
  maxAmount?: number | string | null
  /** 固定额度 JSON 数组字符串，如 [100,200,500] */
  fixedAmounts?: string | null
  limitRules?: unknown | null
  openTimeRules?: unknown | null
  testAmount?: number | null
  /** 收银台展示：third_party iframe / native 跳转按钮 */
  channelType?: PayChannelType | string | null
  /** 列表/详情中文：三方 / 原生 */
  channelTypeName?: string | null
  status: number
  statusName?: string
  createdAt?: string
  updatedAt?: string
}

export interface ChannelForm {
  id?: number | null
  supplierId?: number
  channelName: string
  supplierProductId: string
  rate: number
  weight: number
  priorityStatus: number
  singleFee: number
  amountType?: string | null
  minAmount?: number | string | null
  maxAmount?: number | string | null
  fixedAmounts?: string | null
  limitRules?: unknown | null
  openTimeRules?: unknown | null
  testAmount?: number | null
  channelType?: PayChannelType | string
  status: number
}

export interface ChannelQuery {
  pageNumber?: number
  pageSize?: number
  channelName?: string
  /** 模糊匹配三方产品编号 */
  supplierProductId?: string
  supplierId?: number
  status?: number
  priorityStatus?: number
}

export interface ChannelProduct {
  id: number
  channelId: number
  productId: number
  tenantId?: number
  createdAt?: string
}

/** 通道上游订单分页（docs/api-supply-chain.md 5.11A-1），records 原样透传 */
export interface UpstreamPayOrderPage {
  current?: number
  size?: number
  total?: number
  records?: Record<string, unknown>[]
}

/** 代收通道拉单测试（docs/api-supply-chain.md 5.11A） */
export interface ChannelTestOrderForm {
  amount?: number
}

export interface ChannelTestOrderResult {
  platformOrderNo: string
  channelId: number
  channelName: string
  supplierId: number
  supplierName: string
  callbackType: string
  testAmount: number
  success: boolean
  payUrl: string | null
  message: string
  rawResponse?: unknown | null
}

/** 关闭全部 / 打开最近启用 等批量操作响应 */
export interface ChannelBatchAffectResp {
  affected: number
}

/** 通道自动日切配置 GET/PUT /api/pay/channels/auto-cut-config */
export interface ChannelAutoCutConfig {
  /** HH:mm，空串表示未配置/取消日切 */
  time: string
}

// ===== 产品（代收/代付共用结构，路径不同）=====
export type PaymentMethod = 'alipay' | 'alipay_qr' | 'bank_card' | 'reserve' | 'wechat' | 'digital_rmb' | 'usdt'

export interface Product {
  id: number
  productName: string
  productIdentifier: string
  /** 支付方式分类 code，null 表示未设置 */
  paymentMethod?: PaymentMethod | null
  /** 支付方式中文名称，与 paymentMethod 对应 */
  paymentMethodName?: string | null
  /** 下单模式：direct=普通代收（默认），cashier=收银台撮合 */
  payMode?: string | null
  /** range=区间，fixed=固定额度，tiered=分档 */
  amountType?: string | null
  /** 最低限额（元），区间模式；JSON 数字，null 表示不限制 */
  minAmount?: number | string | null
  /** 最高限额（元），区间模式；JSON 数字，null 表示不限制 */
  maxAmount?: number | string | null
  /** 固定额度 JSON 数组字符串，如 [100,200,500] */
  fixedAmounts?: string | null
  /** amountType=tiered 时的金额档位；其他模式为空数组 */
  amountTiers?: PayAmountTier[] | null
  iconCodes?: string | null
  limitRules?: unknown | null
  openTimeRules?: unknown | null
  status: number
  /** 1 表示测试产品；收银台可与测试商户联动 testOrder */
  isTest?: number
  todaySuccessCount?: number
  todaySuccessAmount?: number | string
  successRate1h?: string
  /** 绑定新商户时的建议费率 */
  defaultMerchantRate?: number | null
  /** 建议单笔手续费（元） */
  defaultSingleFee?: number | null
  /** 收银台外层新会员匹配顺序，实际生效值；其他模式也会返回但不起作用 */
  outerNewMemberSteps?: string | null
  /** 收银台外层老会员匹配顺序，实际生效值 */
  outerOldMemberSteps?: string | null
  createdAt?: string
}

export interface ProductForm {
  id?: number | null
  productName: string
  productIdentifier: string
  paymentMethod?: PaymentMethod | null
  payMode?: string | null
  amountType?: string | null
  minAmount?: number | string | null
  maxAmount?: number | string | null
  fixedAmounts?: string | null
  /** amountType=tiered 时必填 */
  amountTiers?: PayAmountTier[] | null
  iconCodes?: string | null
  limitRules?: unknown | null
  openTimeRules?: unknown | null
  status: number
  defaultMerchantRate?: number | null
  defaultSingleFee?: number | null
  /** 仅 payMode=cashier_outer 时提交 */
  outerNewMemberSteps?: string | null
  /** 仅 payMode=cashier_outer 时提交 */
  outerOldMemberSteps?: string | null
}

export interface ProductQuery {
  pageNumber?: number
  pageSize?: number
  productName?: string
  productIdentifier?: string
  payMode?: string
  status?: number
}

/** GET /api/pay/products/cashier-match-step-options */
export interface CashierMatchStepOption {
  label: string
  value: string
}

export interface CashierMatchStepOptions {
  options: CashierMatchStepOption[]
  defaults: {
    outerNewMemberSteps: string
    outerOldMemberSteps: string
  }
}

/** 产品下本租户全部商户费率（docs/api-supply-chain.md 5.20A）；未绑定字段可为 null */
export interface ProductMerchantRate {
  bindingId?: number | null
  merchantId: number
  merchantAccount: string
  merchantName: string
  merchantStatus: number
  agentId?: number | null
  agentAccount?: string | null
  merchantRate?: number | null
  singleFee?: number | null
  productDefaultRate?: number | null
  productDefaultSingleFee?: number | null
  agentPayRate?: number | null
  /** 未绑定行预填：产品默认费率；按点数代理再叠加代理费率，按比例不叠加 */
  suggestedRate?: number | null
  productAmountType?: string | null
  productMinAmount?: number | null
  productMaxAmount?: number | null
  productFixedAmounts?: string | null
  productAmountTiers?: PayAmountTier[] | null
  /** 已绑定商户单独的金额模式；null 表示跟随产品 */
  currentAmountType?: string | null
  currentMinAmount?: number | null
  currentMaxAmount?: number | null
  currentFixedAmounts?: string | null
  currentAmountTiers?: PayAmountTier[] | null
  bound: boolean
  createdAt?: string | null
  updatedAt?: string | null
}

export interface ProductMerchantRateQuery {
  merchantAccount?: string
  merchantName?: string
  agentId?: number
}

/** 代付产品下本系统全部商户费率（docs/api-supply-chain.md 6.19A） */
export interface WithdrawProductMerchantRate {
  bindingId?: number | null
  merchantId: number
  merchantAccount: string
  merchantName: string
  merchantStatus: number
  agentId?: number | null
  agentAccount?: string | null
  agentWithdrawRate?: number | null
  agentWithdrawSingleFee?: number | null
  bound: boolean
  merchantRate?: number | null
  singleFee?: number | null
  updatedAt?: string | null
}

export interface WithdrawProductMerchantRateQuery {
  merchantAccount?: string
  merchantName?: string
  agentId?: number
}

export interface WithdrawProductMerchantBindItem {
  merchantId: number
  merchantRate?: number | null
  singleFee?: number | null
}

export interface WithdrawProductMerchantBindForm {
  items: WithdrawProductMerchantBindItem[]
}

export interface ProductMerchantRateUpdateForm {
  /** 分档且每档都设了费率、更新已有绑定时可不传，后端保留原值 */
  merchantRate?: number
  singleFee?: number
  /** 不传表示不修改；空对象表示清除，改为跟随产品 */
  amountLimit?: MerchantAmountLimit | null
}

/** 产品维度逐行绑定/更新商户（docs/api-supply-chain.md 5.20G） */
export interface ProductMerchantBindItem {
  merchantId: number
  merchantRate?: number
  singleFee?: number
  amountLimit?: MerchantAmountLimit | null
}

export interface ProductMerchantBindForm {
  items: ProductMerchantBindItem[]
}

/** 产品维度批量解绑商户（docs/api-supply-chain.md 5.20H） */
export interface ProductMerchantUnbindForm {
  merchantIds: number[]
}

/** 产品维度批量调整商户费率（docs/api-supply-chain.md 5.20D） */
export interface ProductMerchantRateBatchForm {
  merchantRate: number
  singleFee?: number
  merchantIds: number[]
}

// ===== 账单 =====
export interface BillGenerateSystemReq {
  billDate: string
}

export interface BillGenerateCustomerReq {
  billDate: string
  customerType?: string
}

export interface SystemBill {
  date: string
  paySuccessAmount: number
  paySuccessCount: number
  withdrawSuccessAmount: number
  withdrawSuccessCount: number
  totalFee: number
  [key: string]: unknown
}

export interface CustomerBill {
  merchantId: number
  merchantName?: string
  date: string
  payAmount: number
  payCount: number
  withdrawAmount: number
  withdrawCount: number
  fee: number
  [key: string]: unknown
}

export interface LedgerTransaction {
  id: number
  ownerType: string
  /** 后端返回的中文展示字段，优先使用 */
  ownerTypeName?: string
  ownerId: number | null
  ownerName?: string
  bizType: string
  bizTypeName?: string
  bizRef?: string
  /** 商户单号（仅订单类流水有值） */
  merchantOrderNo?: string | null
  /** 技术附加数据，不要当备注展示 */
  bizPayload?: string | null
  /** 操作备注。调额、预付、U 充值及取消等人工填写；无备注为 null */
  remark?: string | null
  flowType: string
  flowTypeName?: string
  changeScope?: string
  changeScopeName?: string
  prepayFlowType?: string
  prepayFlowTypeName?: string
  amountBefore: number
  amountChange: number
  amountAfter: number
  prepayUsdtBefore?: number
  prepayUsdtChange?: number
  prepayUsdtAfter?: number
  displayAmountBefore?: number
  displayAmountChange?: number
  displayAmountAfter?: number
  displayAmountUnit?: string
  operatorUserId?: number | null
  operatorUsername?: string
  operatorName?: string
  operatedAt: string
}

export interface LedgerQuery {
  pageNumber?: number
  pageSize?: number
  ownerType?: string
  /** 精确匹配所有者 ID；推荐通过 owner-options 搜索选择 */
  ownerId?: number
  flowType?: string
  /** 业务类型多选（IN）；前端多选为 string[]，请求可传逗号分隔字符串 */
  bizTypes?: string[] | string
  bizRef?: string
  /** 商户单号模糊搜索（仅订单类流水有值） */
  merchantOrderNo?: string
  /** 按操作人用户名模糊搜索（如 admin、system） */
  operatorUsername?: string
  startAt?: string
  endAt?: string
}

/** GET /api/ledger/owner-options */
export interface LedgerOwnerOption {
  /** platform 类型时为 null */
  id: number | null
  name: string
}

export interface LedgerAdjustment {
  id: number
  ownerType: string
  ownerTypeName?: string
  ownerId: number
  ownerName?: string
  /** 业务类型：调账通常为 manual_adjust */
  bizType?: string
  bizTypeName?: string
  bizPayload?: string
  /** 操作备注 */
  remark?: string | null
  bizRef?: string
  /** 流向：credit/debit（历史可能为 in/out） */
  flowType?: string
  flowTypeName?: string
  amountBefore?: number
  amountChange?: number
  amountAfter?: number
  displayAmountBefore?: number
  displayAmountChange?: number
  displayAmountAfter?: number
  displayAmountUnit?: string
  /** 兼容旧结构：部分环境仍返回 amount 字段 */
  amount?: number
  operatorName?: string
  operatorUsername?: string
  operatedAt?: string
  createdAt?: string
}

export interface LedgerPrepay {
  id: number
  ownerType: string
  ownerTypeName?: string
  ownerId: number | null
  ownerName?: string
  bizRef?: string
  flowType?: string
  flowTypeName?: string
  changeScope?: string
  changeScopeName?: string
  prepayFlowType?: string
  prepayFlowTypeName?: string
  amountBefore?: number
  amountChange?: number
  amountAfter?: number
  /** 兼容旧结构 */
  amount?: number
  bizType?: string
  bizTypeName?: string
  prepayUsdtBefore?: number
  prepayUsdtChange?: number
  prepayUsdtAfter?: number
  displayAmountBefore?: number
  displayAmountChange?: number
  displayAmountAfter?: number
  displayAmountUnit?: string
  /** 操作备注。预付借款/还款及冲正时写入 */
  remark?: string | null
  operatorUsername?: string
  operatedAt?: string
  createdAt?: string
}

// ===== U 充值 =====
export interface UsdtRechargeOrder {
  platformOrderNo: string
  merchantType: 'pay' | 'withdraw'
  merchantAccount: string
  usdtAmount: number | null
  usdtBaseRate?: number | null
  usdtMarkup?: number
  agentUsdtMarkup?: number
  effectiveRate?: number | null
  cnyAmount?: number | null
  agentProfit?: number
  usdtWalletAddress?: string | null
  receiptUrl?: string | null
  status: string
  /** 固定为 recharge；已完成订单仅 recharge 可取消冲回 */
  purpose?: 'recharge' | string
  createdBy: string
  note?: string | null
  confirmedAt?: string | null
  createdAt: string
  updatedAt?: string
}

/** GET /api/usdt-recharge/stats，与列表筛选联动 */
export interface UsdtRechargeStats {
  total: number
  totalUsdtAmount: number
  totalCnyAmount: number
}

export interface UsdtRechargeQuery {
  pageNumber?: number
  pageSize?: number
  platformOrderNo?: string
  merchantAccount?: string
  merchantType?: string
  status?: string
  createdBy?: string
  startAt?: string
  endAt?: string
}

export interface UsdtRechargeCreateReq {
  merchantAccount: string
  merchantType: 'pay' | 'withdraw'
  usdtAmount: string
  usdtBaseRate: string
  note?: string
}

export interface UsdtRechargeSetRateReq {
  usdtBaseRate: string
}

export interface UsdtRechargeCancelReq {
  note?: string
}

export interface UsdtRechargeSubmitTransferReq {
  receiptUrl?: string
}

export interface OkxRateItem {
  nickname: string
  price: string
  availableAmount: string
  minLimit: string
  maxLimit: string
}

// ===== 财务报表（租户 /api/finance/reports/**、商户 /api/merchant/reports）=====
export interface FinanceReportQuery {
  startAt?: string
  endAt?: string
}

export interface FinanceReportRow {
  name: string
  /** 「代收」/「代付」/「合计」 */
  orderType: string
  totalCount: number
  totalAmount: number | string
  totalFee: number | string
  avgFee: number | string
  /** 通道报表：通道单笔固定费合计；其余报表为 null */
  totalChannelSingleFee?: number | string | null
  /** 通道报表不返回；商户/代理报表为代收/代付成功金额 */
  creditAmount?: number | string | null
  /** 通道报表不返回；商户/代理报表为代付成功金额 */
  debitAmount?: number | string | null
}

/** 每日商户余额报表下载链接 GET /api/finance/balance-report/link */
export interface BalanceReportLink {
  url: string
  urlTemplate: string
  linkDate: string
  balanceDate: string
  updatedAt?: string | null
}

export interface MerchantUsdtRechargeCreateReq {
  merchantType: 'pay' | 'withdraw'
  usdtAmount?: string
  cnyAmount?: string
  note?: string
}

export interface MerchantUsdtSubmitTransferReq {
  receiptUrl?: string
}

/** 商户门户 U 充值订单（不含 usdtBaseRate / usdtMarkup / agentUsdtMarkup / agentProfit） */
export interface MerchantUsdtRechargeOrder {
  platformOrderNo: string
  merchantType: 'pay' | 'withdraw'
  merchantAccount: string
  usdtAmount: number | null
  /** 实际汇率（已含上浮），商户可见的唯一汇率字段 */
  effectiveRate?: number | null
  cnyAmount?: number | null
  usdtWalletAddress?: string | null
  receiptUrl?: string | null
  status: string
  createdBy: string
  note?: string | null
  createdAt: string
  updatedAt?: string
}

export interface MerchantUsdtRechargeQuery {
  pageNumber?: number
  pageSize?: number
  platformOrderNo?: string
  merchantType?: string
  status?: string
  startAt?: string
  endAt?: string
}

// ===== 预付借款 =====
export interface PrepayOrder {
  platformOrderNo: string
  orderType: 'borrow' | 'repay'
  repayMethod?: 'usdt' | 'cny' | null
  merchantType: 'pay' | 'withdraw'
  merchantAccount: string
  usdtAmount: number | null
  usdtBaseRate?: number | null
  usdtMarkup?: number
  effectiveRate?: number | null
  cnyAmount?: number | null
  prepayUsdtBefore?: number | null
  prepayUsdtAfter?: number | null
  status: string
  createdBy: string
  note?: string | null
  confirmedAt?: string | null
  createdAt: string
  updatedAt?: string
}

/** GET /api/prepay/orders/stats，与列表筛选联动；借款与还预付分开统计 */
export interface PrepayOrderStats {
  total: number
  borrowCount: number
  borrowUsdtAmount: number
  borrowCnyAmount: number
  repayCount: number
  repayUsdtAmount: number
  repayCnyAmount: number
}

export interface PrepayOrderQuery {
  pageNumber?: number
  pageSize?: number
  platformOrderNo?: string
  merchantAccount?: string
  merchantType?: string
  orderType?: string
  repayMethod?: string
  status?: string
  startAt?: string
  endAt?: string
}

export interface PrepaySetRateReq {
  usdtBaseRate: string
}

export interface PrepayCancelReq {
  note?: string
}

export interface PrepayOrderCreateReq {
  merchantAccount: string
  merchantType: 'pay' | 'withdraw'
  usdtBaseRate: string
  usdtAmount?: string
  cnyAmount?: string
  note?: string
}

export interface PrepayOrderRepayCreateReq {
  merchantAccount: string
  merchantType: 'pay' | 'withdraw'
  repayMethod: 'usdt' | 'cny'
  usdtAmount?: string
  cnyAmount?: string
  usdtBaseRate?: string
  note?: string
}

export interface PrepaySubmitTransferReq {
  receiptUrl?: string
}

export interface MerchantPrepayCreateReq {
  merchantType: 'pay' | 'withdraw'
  usdtAmount?: string
  cnyAmount?: string
  note?: string
}

export interface MerchantPrepayRepayCreateReq {
  merchantType: 'pay' | 'withdraw'
  repayMethod: 'usdt' | 'cny'
  usdtAmount?: string
  cnyAmount?: string
  note?: string
}

export interface MerchantPrepayQuery {
  pageNumber?: number
  pageSize?: number
  platformOrderNo?: string
  merchantType?: string
  orderType?: string
  repayMethod?: string
  status?: string
  startAt?: string
  endAt?: string
}

/** 供应商预付记录（docs/api-finance.md 10.B） */
export interface SupplierPrepayOrder {
  platformOrderNo: string
  orderType: 'borrow' | 'repay'
  supplierType: 'pay' | 'withdraw'
  supplierName: string
  usdtAmount: number | null
  effectiveRate: number | null
  cnyAmount: number
  prepayCnyBefore?: number | null
  prepayCnyAfter?: number | null
  status: 'completed' | 'cancelled' | string
  createdBy: 'bot' | 'tenant' | string
  note?: string | null
  operatorUsername?: string | null
  confirmedAt?: string | null
  createdAt: string
}

export interface SupplierPrepayQuery {
  pageNumber?: number
  pageSize?: number
  platformOrderNo?: string
  supplierName?: string
  supplierType?: string
  orderType?: string
  status?: string
  startAt?: string
  endAt?: string
}

export interface SupplierPrepayCreateReq {
  supplierType: 'pay' | 'withdraw'
  supplierName: string
  orderType: 'borrow' | 'repay'
  cnyAmount: number
  usdtAmount?: number
  effectiveRate?: number
  note?: string
}

export interface SupplierPrepayCancelReq {
  note?: string
}

/** 供应商预付列表分页（文档为 list/total，兼容 records/totalRow） */
export interface SupplierPrepayPageResp {
  pageNumber: number
  pageSize: number
  total?: number
  totalRow?: number
  list?: SupplierPrepayOrder[]
  records?: SupplierPrepayOrder[]
}

// ===== 数据分析 =====
export interface AnalyticsItem {
  /** 维度 ID；订单未关联该维度时为 null */
  id?: number | null
  name: string
  totalAmount: number
  successAmount: number
  failAmount?: number
  totalCount: number
  successCount: number
  failCount?: number
  successRate?: number
  fee?: number
  channelCost?: number
  agentIncome?: number
  platformIncome?: number
  merchantIncome?: number
  [key: string]: unknown
}

/** 代收每日统计（日报）查询 */
export interface PayDailyQuery {
  startAt?: string
  endAt?: string
  merchantId?: number
  merchantAccount?: string
  channelId?: number
  productId?: number
  supplierId?: number
  channelName?: string
  agentId?: number
  agentAccount?: string
  productName?: string
}

export interface PayDailySummary {
  totalCount?: number
  successCount?: number
  totalAmount?: number
  successAmount?: number
  fee?: number
  platformIncome?: number
  successRate?: number
  channelCost?: number
  agentCommission?: number
  merchantIncome?: number
  cashierSuccessCount?: number
  /** 被点「骗子」标记的收银台订单笔数，含成功、已冲正、点骗子时关闭的失败单 */
  scamCount?: number
  scamRate?: number
}

export interface PayDailyRow {
  date: string
  merchantId?: number
  merchantName?: string
  channelId?: number
  channelName?: string
  productId?: number
  productName?: string
  agentId?: number
  agentAccount?: string
  totalCount?: number
  successCount?: number
  totalAmount?: number
  successAmount?: number
  fee?: number
  platformIncome?: number
  successRate?: number
  channelCost?: number
  agentCommission?: number
  merchantIncome?: number
  cashierSuccessCount?: number
  /** 被点「骗子」标记的收银台订单笔数，含成功、已冲正、点骗子时关闭的失败单 */
  scamCount?: number
  scamRate?: number
}

export interface PayDailyResp {
  summary: PayDailySummary
  rows: PayDailyRow[]
}

// ===== Bot 用户命令权限 =====
export interface BotCommandDef {
  command: string
  /** 下拉展示文案，如 `/ye 查询商户余额` */
  label: string
  description: string
  category: string
  categoryDisplayName: string
}

export interface BotUserCommand {
  id: number
  tenantId?: number
  telegramUsername: string
  command: string
  merchantId: number
  /** merchantId=0 时为 null；有具体商户时为 withdraw_merchant.account */
  merchantAccount?: string | null
  remark?: string
  createdAt?: string
}

export interface BotUserCommandAccount {
  telegramUsername: string
  commandCount: number
  lastGrantedAt?: string
}

export interface BotUserCommandUserQuery {
  pageNumber?: number
  pageSize?: number
  username?: string
}

export interface BotUserCommandGrantForm {
  telegramUsername: string
  command: string
  merchantId: number
  remark?: string
}

export interface BotUserCommandBatchGrantForm {
  telegramUsernames: string[]
  commands: string[]
  merchantId?: number
  remark?: string
}

// ===== 系统管理 - 角色 =====
export interface Role {
  id: number
  roleName: string
  roleCode: string
  status: number
  /** null = 系统级角色；非 null = 租户侧角色（超管列表只读） */
  tenantId?: number | null
  createdAt?: string
}

export interface RoleForm {
  id?: number | null
  roleName: string
  roleCode: string
  status: number
}

export interface RoleQuery {
  pageNumber?: number
  pageSize?: number
  roleName?: string
  roleCode?: string
  status?: number
}

/** 商户分组 GET /api/system/merchant-groups */
export interface MerchantGroup {
  id: number
  groupName: string
  description?: string | null
  status: number
  statusName?: string
  payMerchantCount?: number
  withdrawMerchantCount?: number
  createdAt?: string
  updatedAt?: string
}

export interface MerchantGroupQuery {
  pageNumber?: number
  pageSize?: number
  groupName?: string
  status?: number
}

export interface MerchantGroupForm {
  groupName: string
  description?: string | null
  status?: number
}

/** 订单详情 matchProofImages 的一项 */
export interface MatchProofImage {
  file: string
  /** 后台管理类型图片域名上的直接地址；为 null 时仍走 proof-image 接口 */
  url?: string | null
}

/** 收银台线路链接统计时间段 */
export type CashierLineStatRange = 'today' | '1h' | '24h'

/** 收银台线路 GET /api/pay/cashier-lines */
export interface CashierLine {
  id: number
  lineName: string
  domain: string
  /** 1=启用 0=停用 */
  status: number
  /** 1=默认线路，新建代收商户自动使用 */
  isDefault?: number
  remark?: string | null
  /** 仅列表接口有值 */
  merchantCount?: number
  /** 使用该线路的码商数，仅列表接口有值 */
  codeMerchantCount?: number
  /** 统计时间段内下发的收银台链接数，仅列表接口 */
  issuedCount?: number
  /** 付款人打开过页面的链接数 */
  openedCount?: number
  /** 已过期、从未打开也没有生成订单的链接数 */
  failedCount?: number
  /** 尚未打开、没有生成订单、也未过期，不计入打开率 */
  waitingCount?: number
  /** 打开过页面并生成了代收订单的链接数 */
  orderedCount?: number
  /** 没有打开页面、直接生成了代收订单的链接数，不计入打开率和下单率 */
  directOrderCount?: number
  /** 打开率（%），分母为 0 时为 null */
  openRate?: number | null
  /** 下单率（%），打开数为 0 时为 null */
  orderRate?: number | null
  createdAt?: string
  updatedAt?: string
}

export interface CashierLineForm {
  lineName: string
  domain: string
  status?: number
  remark?: string | null
}

/** GET /api/cashier/match-priorities 共享方 */
export interface CashierMatchPrioritySharedSystem {
  systemId: number
  systemName: string
  priority: number
}

/** GET /api/cashier/match-priorities 本系统代付商户 */
export interface CashierMatchPriorityMerchant {
  merchantId: number
  account: string
  merchantName?: string | null
  status: number
  priority: number
}

export interface CashierMatchPriorityResp {
  sharedSystems: CashierMatchPrioritySharedSystem[]
  merchants: CashierMatchPriorityMerchant[]
}

export type CashierMatchPriorityTargetType = 'withdraw_merchant' | 'shared_tenant'

export interface CashierMatchPriorityItem {
  targetType: CashierMatchPriorityTargetType
  targetId: number
  priority: number
}

export interface CashierAiRuleImage {
  id: number
  kind: string
  fileSize?: number | null
  url?: string | null
  /** 后台管理类型图片域名上的直接地址；为 null 时走 url 取 blob */
  cdnUrl?: string | null
}

export interface CashierAiRule {
  id: number
  title: string
  content: string
  app: string
  enabled: boolean
  sortOrder: number
  images: CashierAiRuleImage[]
  createdAt?: string | null
  updatedAt?: string | null
}

export interface CashierAiRuleForm {
  title: string
  content: string
  app?: string
  enabled?: boolean
  sortOrder?: number
}

export interface CashierAiRulePolishForm {
  content: string
  title?: string
  app?: string
  ruleId?: number
}

export interface CashierAiRulePolishResult {
  model?: string | null
  title: string
  content: string
  app: string
  notes?: string[] | null
  similarRuleId?: number | null
  similarRuleTitle?: string | null
}

export interface CashierAiRuleImportImageRef {
  index: number
  kind?: string | null
}

export interface CashierAiRuleImportPreviewRule {
  title: string
  content: string
  app: string
  images: CashierAiRuleImportImageRef[]
}

export interface CashierAiRuleImportImage {
  index: number
  kind: string
  fileSize?: number | null
  url?: string | null
}

export interface CashierAiRuleImportPreview {
  importId: string
  rules: CashierAiRuleImportPreviewRule[]
  images: CashierAiRuleImportImage[]
  warnings: string[]
  existingRuleCount: number
  existingImageCount: number
}

export interface CashierAiRuleImportConfirmRule {
  title: string
  content: string
  app?: string
  enabled?: boolean
  images?: CashierAiRuleImportImageRef[]
}

export type CashierAiRiskParamKind = 'AMOUNT' | 'COUNT' | 'CONFIDENCE' | 'MERCHANT_IDS' | 'TIME' | 'OPTIONS'

export interface CashierAiRiskParamOption {
  value: string
  label: string
}

export interface CashierAiRiskParamDef {
  key: string
  label: string
  kind: CashierAiRiskParamKind | string
  /** 仅 OPTIONS 有值 */
  options?: CashierAiRiskParamOption[] | null
}

export interface CashierAiRiskRuleType {
  ruleType: string
  label: string
  description: string
  params: CashierAiRiskParamDef[]
}

export interface CashierAiRiskRule {
  id: number
  ruleType: string
  label: string
  description: string
  params: Record<string, unknown>
  enabled: boolean
  remark?: string | null
  createdAt?: string | null
  updatedAt?: string | null
}

export interface CashierAiRiskRuleForm {
  ruleType?: string
  params?: Record<string, unknown>
  enabled?: boolean
  remark?: string | null
}

export interface CashierAiRuleSuggestion {
  ruleId?: number | null
  ruleTitle?: string | null
  title: string
  content: string
  app?: string | null
  reason?: string | null
  orderNos?: string[] | null
}

export interface CashierAiRuleSuggestResult {
  from: string
  to: string
  model?: string | null
  rejectedCount: number
  abnormalCount: number
  disagreementCount: number
  suggestions: CashierAiRuleSuggestion[]
}

export interface CashierAiRuleSuggestQuery {
  from?: string
  to?: string
}

export type CashierScamProfileStatus = 'pending' | 'processing' | 'done' | 'failed'

export interface CashierScamProfileBehavior {
  tag: string
  description: string
  orderNos?: string[] | null
}

/** 骗子画像 scamOrders 中的一笔骗单 */
export interface CashierScamOrder {
  platformOrderNo: string
  status?: string | null
  statusName?: string | null
  amount?: number | null
  createdAt?: string | null
}

/** 骗子画像 GET /api/cashier/scam-profiles */
export interface CashierScamProfile {
  id: number
  merchantId?: number | null
  userName: string
  blacklistId?: number | null
  triggerOrderNo?: string | null
  /** 触发订单当前状态码；订单已不存在时为 null */
  triggerOrderStatus?: string | null
  /** 触发订单当前状态中文名；订单已不存在时为 null */
  triggerOrderStatusName?: string | null
  /** 该会员在该商户被标为骗单的订单数，不限时间 */
  scamOrderCount?: number | null
  /** 该会员在该商户被标为骗单的全部订单，按下单时间倒序 */
  scamOrders?: CashierScamOrder[] | null
  status: CashierScamProfileStatus | string
  model?: string | null
  summary?: string | null
  behaviors?: CashierScamProfileBehavior[] | null
  orderCount?: number | null
  error?: string | null
  /** 仅详情返回；列表为 null */
  material?: string | null
  promptTokens?: number | null
  completionTokens?: number | null
  elapsedMs?: number | null
  createdBy?: string | null
  createdAt?: string | null
  updatedAt?: string | null
}

export interface CashierScamProfileQuery {
  pageNumber?: number
  pageSize?: number
  userName?: string
  merchantId?: number
  status?: string
  /** 任一骗单的当前状态，如 success / reversed / failed / pending_review */
  orderStatus?: string
  from?: string
  to?: string
}

export interface CashierScamRiskParamSuggestion {
  ruleType: string
  label: string
  params: Record<string, unknown>
  current?: Record<string, unknown> | null
  currentEnabled?: boolean | null
  reason?: string | null
  profileIds?: number[] | null
}

export interface CashierScamReviewRuleSuggestion {
  title: string
  content: string
  app?: string | null
  reason?: string | null
  profileIds?: number[] | null
}

export interface CashierScamNewConditionSuggestion {
  title: string
  description: string
  reason?: string | null
  profileIds?: number[] | null
}

export interface CashierScamRuleSuggestResult {
  from: string
  to: string
  model?: string | null
  profileCount: number
  tagCounts?: Record<string, number> | null
  riskParams?: CashierScamRiskParamSuggestion[] | null
  reviewRules?: CashierScamReviewRuleSuggestion[] | null
  newConditions?: CashierScamNewConditionSuggestion[] | null
}

export interface CashierAiReviewTestResult {
  ok: boolean
  model?: string | null
  elapsedMs?: number | null
  message?: string | null
}

export interface CashierAiReviewCounts {
  key?: string | null
  analyzed: number
  autoApproved: number
  reviewed: number
  agree: number
  missed: number
  falseAlarm: number
  neutral: number
  agreeRate?: number | null
  missedRate?: number | null
  falseAlarmRate?: number | null
  neutralRate?: number | null
}

export interface CashierAiReviewCheckCount {
  code: string
  label: string
  count: number
}

export interface CashierAiReviewStats {
  from: string
  to: string
  /** 统计口径：不传时为 null，表示最终结论 */
  stage?: string | null
  total: CashierAiReviewCounts
  daily: CashierAiReviewCounts[]
  byModel: CashierAiReviewCounts[]
  falseAlarmChecks: CashierAiReviewCheckCount[]
}

export interface CashierAiReviewDisagreement {
  id: number
  payOrderNo: string
  amount: number
  createdAt: string
  /** primary 初审 / review 复审 */
  stage?: string | null
  model?: string | null
  suggestion?: string | null
  confidence?: number | null
  analysis?: string | null
  humanResult?: string | null
  humanByName?: string | null
  humanAt?: string | null
  verdict?: string | null
  proofFiles?: string[] | null
}

export interface CashierAiReviewStatsQuery {
  from?: string
  to?: string
  /** 不传=最终结论；primary=初审；review=复审 */
  stage?: string
}

export interface CashierAiReviewDisagreementQuery {
  verdict?: string
  from?: string
  to?: string
  model?: string
  stage?: string
  pageNumber?: number
  pageSize?: number
}

export interface PayOrderAiReviewCheck {
  code?: string | null
  label?: string | null
  result?: string | null
  detail?: string | null
}

/** 订单 AI 分析记录 GET /api/pay/orders/{platformOrderNo}/ai-reviews */
export interface PayOrderAiReview {
  id: number
  stage?: string | null
  isFinal?: boolean
  attempt?: number
  status?: string | null
  model?: string | null
  confidence?: number | null
  suggestion?: string | null
  analysis?: string | null
  checks?: PayOrderAiReviewCheck[] | null
  error?: string | null
  action?: string | null
  actionDetail?: string | null
  promptTokens?: number | null
  completionTokens?: number | null
  elapsedMs?: number | null
  humanResult?: string | null
  verdict?: string | null
  proofFiles?: string[] | null
  createdAt?: string | null
}

/** 收银台 API 线路 GET /api/pay/cashier-api-lines */
export interface CashierApiLine {
  id: number
  lineName: string
  domain: string
  status: number
  remark?: string | null
  probeCount?: number
  failedCount?: number
  selectedCount?: number
  /** 不通率（%）；测速次数为 0 时为 null */
  failRate?: number | null
  /** 测速成功的平均耗时（毫秒） */
  avgLatencyMs?: number | null
  createdAt?: string
  updatedAt?: string
}

/** 图片域名类型：1=收银台 2=后台管理 */
export type CashierImageLineType = 1 | 2

/** 收银台图片域名 GET /api/pay/cashier-image-lines */
export interface CashierImageLine {
  id: number
  lineName: string
  domain: string
  /** 1=收银台 2=后台管理 */
  lineType?: CashierImageLineType | number | null
  lineTypeName?: string | null
  /** 1=启用 0=停用 */
  status: number
  remark?: string | null
  createdAt?: string
  updatedAt?: string
}

export interface CashierImageLineForm {
  lineName: string
  domain: string
  /** 1=收银台 2=后台管理；编辑和启停必须带上原值 */
  lineType: CashierImageLineType
  status?: number
  remark?: string | null
}

/** 收银台加急客服 GET /api/system/cashier-support-staff */
export interface CashierSupportStaff {
  id: number
  staffName: string
  telegramUsername: string
  /** 逗号分隔，1=周一 … 7=周日 */
  weekdays: string
  /** HH:mm 或 HH:mm:ss */
  startTime: string
  endTime: string
  /** 1=启用 0=停用 */
  status: number
  createdAt?: string
  updatedAt?: string
}

export interface CashierSupportStaffForm {
  staffName: string
  telegramUsername: string
  weekdays: string
  startTime: string
  endTime: string
  status?: number
}

export interface MerchantGroupChannel {
  id: number
  groupId: number
  channelId: number
  channelName?: string
  productId?: number | null
  productName?: string | null
  weight: number
  createdAt?: string
}

export interface MerchantGroupPayChannelBindReq {
  channelIds: number[]
  weight?: number
}

export interface MerchantGroupWithdrawChannelBindReq {
  productId: number
  channelIds: number[]
  weight?: number
}

export interface MerchantGroupWithdrawChannelUnbindReq {
  productId: number
  channelIds: number[]
}

// ===== 系统管理 - 用户 =====
export interface SystemUser {
  id: number
  tenantId?: number | null
  username: string
  roleId: number
  roleName?: string
  roleCode?: string
  merchantAccount?: string | null
  status: number
  lastLoginAt?: string
  createdAt?: string
  /** 是否已绑定谷歌验证器 */
  googleBound?: boolean
}

export interface SystemUserForm {
  username: string
  password: string
  /** 打开弹窗时取角色下拉第一项；无选项则为空 */
  roleId?: number
  /** 超级管理员为指定租户创建用户时传入；留空表示平台账号 */
  tenantId?: number | null
}

export interface MerchantUserForm {
  username: string
  password: string
  merchantAccount: string
  tenantId?: number | null
}

/** DELETE /api/system/users/{id} — 操作人自己的谷歌验证码 */
export interface DeleteSystemUserReq {
  googleCode: string
}

// ===== 商户端（Merchant Portal）=====
export interface MerchantSelf {
  username: string
  merchantAccount: string
  tenantId: number
  payMerchantId?: number | null
  payMerchantName?: string | null
  payBalance?: number | null
  payPrepayUsdt?: number | null
  /** 人民币预付，机器人 +/-金额 维护，结算时清零；未设置时为 0 */
  payPrepayCny?: number | null
  /** 剩余预付 = payPrepayCny - payBalance，可为负数；未绑定代收时为 null */
  payPrepayRemaining?: number | null
  payRemindAmount?: number | null
  payOrderEnabled?: number | null
  payOrderIpWhitelist?: string | null
  withdrawMerchantId?: number | null
  withdrawMerchantName?: string | null
  withdrawBalance?: number | null
  withdrawPrepayUsdt?: number | null
  withdrawRemindAmount?: number | null
  withdrawOrderEnabled?: number | null
  withdrawOrderIpWhitelist?: string | null
}

export interface MerchantPayOrder {
  id: number
  platformOrderNo: string
  merchantOrderNo: string
  productId: number
  amount: number
  merchantRate?: number
  fee?: number
  status: OrderStatus
  statusName?: string
  notifyStatus?: string | null
  notifyStatusName?: string | null
  isTest: number
  failReason?: string | null
  callbackAt?: string | null
  /** 进入终态的时间；未完成为 null */
  finishedAt?: string | null
  createdAt: string
  updatedAt?: string
}

export interface MerchantWithdrawOrder {
  id: number
  platformOrderNo: string
  merchantOrderNo: string
  productId: number
  amount: number
  merchantRate?: number
  fee?: number
  bankName?: string
  accountName?: string
  accountNo?: string
  status: OrderStatus
  statusName?: string
  notifyStatus?: string | null
  notifyStatusName?: string | null
  isTest: number
  isReversed?: boolean
  failReason?: string | null
  callbackAt?: string | null
  finishedAt?: string | null
  createdAt: string
  updatedAt?: string
}

/** 商户门户 — 批量手动提交代付（docs/api-merchant-portal.md 15.12） */
export type MerchantWithdrawPaymentType = 'bank_card' | 'alipay'

export interface MerchantWithdrawSubmitItem {
  paymentType: MerchantWithdrawPaymentType
  bankName?: string
  subbranch?: string
  accountNo: string
  accountName: string
  amount: number
  merchantOrderNo?: string
}

export interface MerchantWithdrawSubmitReq {
  items: MerchantWithdrawSubmitItem[]
  /** 当前登录账号自己的谷歌验证码，整批共用一次 */
  googleCode: string
}

export interface MerchantWithdrawSubmitResp {
  results: CashierBatchItemResult[]
}

export interface MerchantLedgerEntry {
  id: number
  ownerType: string
  ownerTypeName?: string
  flowType: string
  flowTypeName?: string
  changeScope?: string
  changeScopeName?: string
  amountBefore: number
  amountChange: number
  amountAfter: number
  displayAmountBefore?: number
  displayAmountChange?: number
  displayAmountAfter?: number
  displayAmountUnit?: string
  prepayUsdtBefore?: number
  prepayUsdtChange?: number
  prepayUsdtAfter?: number
  prepayFlowType?: string
  bizType: string
  bizTypeName?: string
  bizRef?: string
  /** 商户单号（仅订单类流水有值） */
  merchantOrderNo?: string | null
  /** 调额、预付、U 充值等操作填写的备注；未填写为 null */
  remark?: string | null
  operatedAt: string
}

export interface MerchantLedgerQuery {
  pageNumber?: number
  pageSize?: number
  side?: string
  bizType?: string
  bizRef?: string
  merchantOrderNo?: string
  startAt?: string
  endAt?: string
}

export interface MerchantOrderQuery {
  pageNumber?: number
  pageSize?: number
  platformOrderNo?: string
  merchantOrderNo?: string
  status?: string
  notifyStatus?: string
  amountMin?: number
  amountMax?: number
  isReversed?: boolean
  startAt?: string
  endAt?: string
  finishedStartAt?: string
  finishedEndAt?: string
}

/** 商户门户订单统计分组 */
export interface MerchantOrderStatsGroup {
  count: number
  totalAmount: number | string
  totalFee: number | string
}

export interface MerchantPayOrderStats {
  processing: MerchantOrderStatsGroup
  success: MerchantOrderStatsGroup
  failed: MerchantOrderStatsGroup
}

export interface MerchantWithdrawOrderStats {
  pending: MerchantOrderStatsGroup
  waitingCallback: MerchantOrderStatsGroup
  success: MerchantOrderStatsGroup
  failed: MerchantOrderStatsGroup
}

export interface MerchantOrderStatsQuery {
  startAt?: string
  endAt?: string
  /** 完成时间起，与列表筛选同口径 */
  finishedStartAt?: string
  /** 完成时间止，与列表筛选同口径 */
  finishedEndAt?: string
}

/** 商户门户 — 自定义角色 */
export interface MerchantRoleCreateForm {
  roleName: string
  roleCode: string
}

export interface MerchantRoleUpdateForm {
  roleName: string
}

/** 商户门户 — 子账号 */
export interface MerchantSubUserCreateForm {
  username: string
  password: string
  roleId?: number
}

export interface SystemUserQuery {
  pageNumber?: number
  pageSize?: number
  username?: string
  roleId?: number
  status?: number
}

// ===== 系统管理 - 码商 =====
export interface CodeMerchant {
  id: number
  account: string
  balance: number
  frozenAmount: number
  availableBalance: number
  /** 佣金费率小数，0.015 = 1.5% */
  rate: number
  status: number
  statusName?: string
  remark?: string | null
  /** 收银台线路；null 表示拉单测试使用系统收银台域名 */
  cashierLineId?: number | null
  createdAt?: string
  updatedAt?: string
}

export interface CodeMerchantQuery {
  pageNumber?: number
  pageSize?: number
  account?: string
  status?: number
}

export interface CodeMerchantForm {
  account: string
  password?: string
  rate?: number | null
  remark?: string | null
}

export type CodeAccountTypeCode =
  | 'alipay_transfer'
  | 'alipay_scan'
  | 'alipay_auto_copy'
  | 'alipay_scan2'
  | 'alipay_aa'
  | 'bank_card'

export interface CodeMerchantAccount {
  id: number
  codeMerchantId: number
  codeType?: CodeAccountTypeCode | string | null
  codeTypeName?: string | null
  paymentMethod: string
  paymentMethodName?: string
  accountName: string
  accountNo?: string | null
  bankName?: string | null
  qrSource?: string | null
  qrLink?: string | null
  qrImageId?: number | null
  authMode?: string | null
  authModeName?: string | null
  alipayUid?: string | null
  alipayAppId?: string | null
  alipayPublicKey?: string | null
  aaActualAmount?: number | null
  aaMatchAmount?: number | null
  totalCountLimit?: number | null
  minAmount?: number | null
  maxAmount?: number | null
  dailyAmountLimit?: number | null
  dailyCountLimit?: number | null
  maxFailStreak?: number | null
  failStreak?: number | null
  acceptStatus: number
  acceptStatusName?: string
  lastMatchedAt?: string | null
  remark?: string | null
  todaySuccessCount?: number | null
  todaySuccessAmount?: number | null
  yesterdaySuccessCount?: number | null
  yesterdaySuccessAmount?: number | null
  totalSuccessCount?: number | null
  totalSuccessAmount?: number | null
  createdAt?: string
  updatedAt?: string
}

export interface CodeMerchantAccountForm {
  codeType?: string
  paymentMethod?: string
  accountName: string
  accountNo?: string | null
  bankName?: string | null
  qrSource?: string | null
  qrLink?: string | null
  qrImageId?: number | null
  authMode?: string | null
  alipayUid?: string | null
  alipayAppId?: string | null
  alipayPublicKey?: string | null
  aaActualAmount?: number | null
  aaMatchAmount?: number | null
  totalCountLimit?: number | null
  minAmount?: number | null
  maxAmount?: number | null
  dailyAmountLimit?: number | null
  dailyCountLimit?: number | null
  maxFailStreak?: number | null
  acceptStatus?: number | null
  remark?: string | null
}

/** POST /api/code-merchants/{id}/accounts/{accountId}/test-order */
export interface CodeAccountTestOrderResult {
  platformOrderNo: string
  merchantOrderNo: string
  amount: number
  transferAmount: number
  cashierUrl: string
  expireAt: string
  accountName?: string | null
  accountNo?: string | null
}

export interface CodeQrUploadResult {
  qrImageId: number
  qrLink?: string | null
}

export interface CodeMerchantPortalMe {
  codeMerchantId: number
  account: string
  userType: 'code_merchant'
  status: number
  statusName?: string
  balance: number
  frozenAmount: number
  availableBalance: number
  rate: number
  todayTotalCount: number
  todaySuccessCount: number
  todaySuccessAmount: number
  todaySuccessRate: number
  todayCommission: number
}

export interface CodeMerchantOrder {
  payOrderNo: string
  amount: number
  payerRealName?: string | null
  codeAccountId?: number | null
  accountName?: string | null
  accountNo?: string | null
  paymentMethod?: string | null
  paymentMethodName?: string | null
  codeType?: string | null
  codeTypeName?: string | null
  status: string
  statusName?: string
  commission?: number | null
  createdAt?: string | null
  expireAt?: string | null
  finishedAt?: string | null
  actions?: string[] | null
}

export interface CodeMerchantOrderQuery {
  pageNumber?: number
  pageSize?: number
  payOrderNo?: string
  amount?: number
  status?: string
  codeAccountId?: number
  startAt?: string
  endAt?: string
}

export interface CodeMerchantLedgerEntry {
  id: number
  flowType: string
  flowTypeName?: string
  amountBefore: number
  amountChange: number
  amountAfter: number
  bizType: string
  bizTypeName?: string
  bizRef?: string | null
  remark?: string | null
  operatedAt?: string
}

export interface CodeMerchantLedgerQuery {
  pageNumber?: number
  pageSize?: number
  flowType?: string
  bizType?: string
  bizRef?: string
  startAt?: string
  endAt?: string
}

// ===== 系统管理 - 代理 =====
export interface Agent {
  id: number
  account: string
  balance: number
  /** point=按点数，percent=按比例 */
  commissionMode?: string | null
  commissionModeName?: string | null
  /** 代收佣金。按点数是订单金额的费率（0.003 = 0.3%）；按比例是商户手续费的比例（0.2 = 20%） */
  payRate?: number | null
  /** 代付佣金，含义同 payRate */
  withdrawRate?: number | null
  /** 代收代理单笔费，仅按比例参与计算 */
  paySingleFee?: number | null
  /** 代付代理单笔费，仅按比例参与计算 */
  withdrawSingleFee?: number | null
  /** U 充值汇率上浮（元/USDT，在商户上浮之上的代理加价） */
  usdtMarkup?: number | null
  status: number
  statusName?: string
  remark?: string | null
  createdAt?: string
}

export interface AgentForm {
  id?: number | null
  account: string
  /** 新建必填；编辑时传则改密，不传保留原密码 */
  password?: string
  balance: number
  commissionMode?: string | null
  payRate?: number | string | null
  withdrawRate?: number | string | null
  paySingleFee?: number | null
  withdrawSingleFee?: number | null
  usdtMarkup?: number | string | null
  status: number
  remark?: string | null
}

// ===== 代理控制台 =====
export interface AgentProfile {
  agentId: number
  account: string
  userType: 'agent_user'
  tenantId: number
  balance: number
  status: number
  /** point=按点数，percent=按比例；代理账号不存在时为 null */
  commissionMode?: string | null
  commissionModeName?: string | null
  payRate?: number | null
  withdrawRate?: number | null
  paySingleFee?: number | null
  withdrawSingleFee?: number | null
  usdtMarkup?: number | null
}

export interface AgentPortalMerchant {
  id: number
  account: string
  merchantName?: string | null
  balance: number
  status: number
  createdAt?: string | null
}

export interface AgentPortalMerchantRate {
  productId: number
  productName?: string | null
  merchantRate?: number | null
  singleFee?: number | null
}

export interface AgentPortalMerchantQuery {
  pageNumber?: number
  pageSize?: number
  account?: string
  status?: number
}

export interface AgentPortalLedgerEntry {
  id: number
  flowType: string
  flowTypeName?: string
  amountBefore: number | string
  amountChange: number | string
  amountAfter: number | string
  displayAmountBefore?: number
  displayAmountChange?: number
  displayAmountAfter?: number
  displayAmountUnit?: string
  bizType: string
  bizTypeName?: string | null
  bizRef?: string
  operatedAt: string
}

export interface AgentPortalOrder {
  id: number
  platformOrderNo: string
  merchantOrderNo?: string | null
  parentOrderNo?: string | null
  merchantId: number
  merchantAccount?: string | null
  merchantName?: string | null
  productId?: number | null
  productName?: string | null
  amount: number
  merchantRate?: number | null
  singleFee?: number | null
  fee?: number | null
  agentCommissionMode?: string | null
  agentRate?: number | null
  agentSingleFee?: number | null
  agentCommission?: number | null
  status: string
  statusName?: string | null
  isTest?: number | null
  finishedAt?: string | null
  createdAt?: string | null
}

export interface AgentPortalOrderQuery {
  pageNumber?: number
  pageSize?: number
  merchantId?: number
  productId?: number
  platformOrderNo?: string
  merchantOrderNo?: string
  status?: string
  startAt?: string
  endAt?: string
}

export interface AgentPortalOrderStats {
  startAt?: string | null
  endAt?: string | null
  totalCount: number
  totalAmount: number
  successCount: number
  successAmount: number
  agentCommission: number
}

export interface AgentPortalLedgerQuery {
  pageNumber?: number
  pageSize?: number
  flowType?: string
  bizType?: string
  bizRef?: string
  startAt?: string
  endAt?: string
}

export interface AgentPortalStats {
  balance: number
  payMerchantCount: number
  withdrawMerchantCount: number
  /** 累计入账，含人工加款等非佣金入账，未扣冲回 */
  totalCreditAmount: number
  /** 累计净佣金 = 代理佣金入账 − 代理佣金冲回 */
  totalCommission?: number | null
  /** 今日净佣金 */
  todayCommission?: number | null
}

export interface AgentQuery {
  pageNumber?: number
  pageSize?: number
  account?: string
  status?: number
}

// ===== 系统配置 =====
export interface SysConfig {
  id?: number
  scope?: 'platform' | 'tenant'
  tenantId?: number | null
  configKey: string
  configValue: string
  configGroup?: string
  configName?: string
  valueType?: 'string' | 'int' | 'decimal' | 'boolean' | 'json'
  defaultValue?: string | null
  description?: string | null
  /** 前端控件类型：text/textarea/number/password/radio/select/switch/time/json */
  uiWidget?: string | null
  /** radio/select 候选项 JSON 字符串：[{label,value}] */
  uiOptions?: string | null
  /** 控件属性 JSON 字符串：placeholder/min/max/step/unit */
  uiProps?: string | null
  /** 1=敏感配置（如 token/secret）；建议前端列表中默认脱敏展示 */
  sensitive?: number
  sortOrder?: number
  remark?: string
  updatedByUsername?: string
  updatedAt?: string
  createdAt?: string
}

export interface SysConfigForm {
  configKey: string
  configValue: string
  configGroup?: string
  configName?: string
  valueType?: 'string' | 'int' | 'decimal' | 'boolean' | 'json'
  defaultValue?: string | null
  description?: string | null
  uiWidget?: string | null
  uiOptions?: string | null
  uiProps?: string | null
  sensitive?: number
  sortOrder?: number
}

// ===== 机器人配置 =====
export interface RobotConfig {
  id: number
  robotName: string
  token: string
  internalGroupId?: number
  status: string
  dailyCutTime?: string
  reminderIntervalHours?: number
  sendFeeRateChange: number
  enableAdSending: number
  enableRepair: number
  forwardSupplierReplyToMerchant: number
  otherRules?: unknown | null
  createdAt?: string
  updatedAt?: string
}

export interface RobotConfigForm {
  id?: number | null
  robotName: string
  token: string
  internalGroupId?: number | null
  status: string
  dailyCutTime?: string
  reminderIntervalHours?: number | null
  sendFeeRateChange: number
  enableAdSending: number
  enableRepair: number
  forwardSupplierReplyToMerchant: number
  otherRules?: unknown | null
}

// ===== 系统安全 =====
export interface IpLockReq {
  ip: string
  permanent?: boolean
  lockedMinutes?: number
  lockedUntil?: string
}

export type IpLockSource = 'auto' | 'manual'

export interface IpLockStatus {
  ip: string
  source?: IpLockSource | string
  permanent?: boolean
  lockedUntil?: string | null
  remainingSeconds: number
  operatorUserId?: number | null
  createdAt?: string
}

export interface IpLockRecord {
  id: number
  ip: string
  source?: IpLockSource | string
  permanent?: boolean
  lockedUntil?: string | null
  remainingSeconds?: number
  operatorUserId?: number | null
  tenantId?: number | null
  tenantName?: string | null
  createdAt?: string
}

export type LoginWhitelistScope = 'platform' | 'tenant' | 'merchant' | 'agent' | 'code_merchant'

export interface LoginWhitelist {
  id: number
  scopeType: LoginWhitelistScope | string
  tenantId: number | null
  scopeKey: string
  ipList: string
  remark: string | null
  createdAt?: string
  updatedAt?: string
}

export interface LoginWhitelistQuery {
  pageNumber: number
  pageSize: number
  scopeType?: string
  tenantId?: number
  scopeKey?: string
}

export interface LoginWhitelistCreateReq {
  scopeType: string
  tenantId?: number
  scopeKey?: string
  ipList: string
  remark?: string | null
}

export interface LoginWhitelistUpdateReq {
  ipList: string
  remark?: string | null
}

export interface IpLockListQuery {
  pageNumber?: number
  pageSize?: number
  ip?: string
}

/** 代付收款账号黑名单 GET /api/blacklist/accounts */
export type BlacklistAccountType = 'alipay' | 'bank_card' | 'other'

export interface BlacklistAccount {
  id: number
  accountNo: string
  accountType: BlacklistAccountType
  remark?: string | null
  createdBy?: string
  createdAt?: string
}

export interface BlacklistAccountQuery {
  pageNumber?: number
  pageSize?: number
  keyword?: string
}

export interface BlacklistAccountForm {
  accountNo: string
  accountType?: BlacklistAccountType
  remark?: string
}

export interface BlacklistAccountPageResp {
  pageNumber: number
  pageSize: number
  total?: number
  totalRow?: number
  records: BlacklistAccount[]
}

/** 收银台付款方黑名单 GET /api/cashier/user-blacklist */
export interface CashierUserBlacklist {
  id: number
  merchantId?: number | null
  userName: string
  /** 拉黑时该 userId 的付款人真实姓名；从没填过姓名时为 null */
  realName?: string | null
  reason?: string | null
  /** 拉黑来源；上线前旧记录为 null */
  source?: string | null
  createdBy?: string | null
  createdAt?: string
  /** 拉黑付款方时一并关闭的未完成订单号 */
  cancelledOrderNos?: string[] | null
  /** 拉黑后未能自动关闭、需人工处理的订单号 */
  cancelFailedOrderNos?: string[] | null
  /** 拉黑后自动创建的骗子画像 ID；未配置 AI 或创建失败时为 null */
  scamProfileId?: number | null
  /** 点击前付款方是否已在黑名单 */
  alreadyBlacklisted?: boolean | null
  /** 本次新标为骗单的笔数：被点的这一单加上本次关闭的订单；已标记过的不计 */
  scamMarkedCount?: number | null
}

export interface CashierUserBlacklistQuery {
  pageNumber?: number
  pageSize?: number
  merchantId?: number
  userName?: string
  /** 按付款人姓名关键词模糊搜索；空格和间隔点由后端忽略 */
  realName?: string
  reason?: string
  source?: string
}

export interface CashierUserBlacklistForm {
  merchantId?: number
  userName: string
  reason?: string
}

export interface CashierUserBlacklistPageResp {
  pageNumber: number
  pageSize: number
  total?: number
  totalRow?: number
  records: CashierUserBlacklist[]
}

/** 收银台会员 GET /api/cashier/member */
export interface CashierMember {
  id: number
  merchantId?: number | null
  userName: string
  lastRealName?: string | null
  orderCount?: number | null
  successCount?: number | null
  lastOrderAt?: string | null
  lastSuccessAt?: string | null
}

export interface CashierMemberQuery {
  pageNumber?: number
  pageSize?: number
  merchantId?: number
  userName?: string
}

export interface CashierMemberPageResp {
  pageNumber: number
  pageSize: number
  total?: number
  totalRow?: number
  records: CashierMember[]
}

// ===== 系统监控 =====
export interface LoginLog {
  id: number
  tenantId?: number | null
  systemName?: string | null
  username: string
  ip: string
  location?: string | null
  /** 操作系统 · 浏览器，或脚本客户端原文 */
  osName?: string | null
  userAgent?: string | null
  /** success / fail / pending */
  loginType: string
  loginCode?: string | null
  loginTypeName?: string | null
  /** 细分原因；成功时为 null */
  remark?: string | null
  userType?: string | null
  userTypeName?: string | null
  loginAt: string
  createdAt?: string
}

export interface LoginLogQuery {
  pageNumber?: number
  pageSize?: number
  username?: string
  ip?: string
  loginType?: string
  userType?: string
  startAt?: string
  endAt?: string
}

export interface OpLog {
  id: number
  username: string
  ip: string
  /** 用户类型 code，勿直接展示，使用 userTypeName */
  userType?: string
  /** 用户类型中文名，用于「用户类型」列 */
  userTypeName?: string
  /** 业务类型 code，勿直接展示，使用 bizTypeName */
  bizType: string
  /** 业务类型中文名，用于「业务操作」列 */
  bizTypeName?: string
  /** 操作描述（含通道名/失败原因），备注列直接展示 */
  bizDescription?: string
  opStatus: string
  businessId?: string | null
  /** 转发目标通道名称（手动转发，直接展示） */
  channelName?: string | null
  /** 转发目标供应商名称（手动转发，直接展示） */
  supplierName?: string | null
  /** 失败原因（标记失败或转发失败） */
  failReason?: string | null
  requestParams?: string | null
  responseResult?: string | null
  operatedAt: string
  createdAt?: string
}

export interface OpLogQuery {
  pageNumber?: number
  pageSize?: number
  username?: string
  ip?: string
  bizType?: string
  opStatus?: string
  startAt?: string
  endAt?: string
}

// ===== 实时监控 =====
export interface RealtimeMerchant {
  merchantId: number
  merchantName: string
  account: string
  balance: number
  status: number
  orderEnabled: number
  todayTotalCount: number
  todaySuccessCount: number
  todaySuccessAmount: number
  todayPlatformIncome: number
  last1hSuccessCount: number
  last1hTotalCount: number
  last1hSuccessRate: number
}

export interface RealtimeSupplier {
  supplierId: number
  supplierName: string
  balance: number
  status: number
  todayTotalCount: number
  todaySuccessCount: number
  todaySuccessAmount: number
  todayPlatformIncome: number
  last1hSuccessCount: number
  last1hTotalCount: number
  last1hSuccessRate: number
}

/** 数据概览区间汇总。金额类指标只含成功订单，笔数与总金额含全部状态。 */
export interface OverviewPeriod {
  totalCount: number
  totalAmount: number
  successCount: number
  successAmount: number
  successRate: number
  fee: number
  channelCost: number
  agentIncome: number
  platformIncome: number
  merchantIncome: number
}

export interface OverviewBacklog {
  key: string
  label: string
  statuses: string[]
  count: number
  amount: number
}

export interface OverviewHourly {
  hour: number
  totalCount: number
  successCount: number
  successAmount: number
}

export interface BizOverview {
  today: OverviewPeriod
  yesterdaySamePeriod: OverviewPeriod
  yesterday: OverviewPeriod
  last1h: OverviewPeriod
  backlog: OverviewBacklog[]
  todayHourly: OverviewHourly[]
}

export interface DashboardOverview {
  serverNow: string
  pay: BizOverview
  /** 收银台订单，是代收中的一部分，不要与 pay 相加 */
  cashier: BizOverview
  withdraw: BizOverview
  balances: {
    payMerchant: number
    withdrawMerchant: number
    paySupplier: number
    withdrawSupplier: number
    agent: number
  }
}
