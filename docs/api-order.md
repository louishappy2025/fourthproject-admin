> [← 返回总览](../frontend_integration.md)

# 订单管理（代收 + 代付）

## 2. 支付 / 代付收银台

### 2.0 作用说明与需求对照（《小鸭四方系统-完整需求文档》）

**收银台在系统里的作用**

- **支付收银台**、**代付收银台**用于后台在选定**代收商户 / 代付商户**的前提下发起下单，与商户调用平台开放接口（`merchant_api.md` 中的 `/open/pay/unifiedOrder`、`/open/withdraw/createOrder`）**共用同一套下单内核**（产品 → 通道 → 供应商选路、写订单、调三方等）。
- **差异仅在于入口与鉴权**：收银台走管理端 JWT，请求体直接带 **`merchantId`（库主键）**；商户 API 走签名 + **`mchNo`**，服务端解析为对应商户后再进入同一流程。

**金额单位**

- 收银台接口 `amount` 为 **元**（`BigDecimal`，与 `CashierCreateRequest` 一致）。
- 商户开放 API 文档中为 **分**；前端两套页面勿混用单位。

**下拉数据来源（租户内）**

| 收银台场景 | 商户列表 | 产品列表 |
|------------|----------|----------|
| 支付 | `GET /api/pay/merchants` → 取 `id` 作为 `merchantId` | `GET /api/pay/products/options` → 取 `id` 作为 `productId`，`productName` 用于显示 |
| 代付 | `GET /api/withdraw/merchants` → 取 `id` 作为 `merchantId` | `GET /api/withdraw/products/options` → 取 `id` 作为 `productId`，`productName` 用于显示 |

列表仅展示本租户数据；超级管理员跨租户只读时，下单仍需落在具体租户侧业务规则内（见前文权限矩阵）。

**需求 3.2.6 支付收银台表单 ↔ 接口字段**

| 需求字段 | 接口字段 | 必填 | 说明 |
|----------|----------|------|------|
| 商户 | `merchantId` | ✅ | 代收商户主键，来自 `GET /api/pay/merchants` |
| 产品 | `productId` | ✅ | 支付产品主键（**非** `product_identifier`） |
| 金额 | `amount` | ✅ | 正数，单位 **元** |
| 商户订单号 | `merchantOrderNo` | ✅ | 建议前端生成（如前缀+时间戳）或提供输入框 |
| 测试单 | `testOrder` | | 需求：**选测试商户为测试下单 / 通过测试产品下单为测试单**，在 UI 做黄框/红字提示 |
| 客户端 IP | `clientIp` | | 用户客户端 IP，为空时三方适配器使用默认值（顶层字段） |
| 通知地址 | `notifyUrl` | ✅ | 商户接收订单状态回调地址（顶层字段，必填） |
| 额外参数 | `extraParams` | | **商户透传字段**：填写任意字符串，平台原样回传给商户，不做业务解析 |

**操作**：**提交** → 调用下文 `POST /api/pay/cashier` 或 `POST /api/withdraw/cashier`；**重置** → 仅前端清空表单。

**需求 3.3.7 名录提款 / 代付收银台表单 ↔ 接口字段**

代付管理中的「收银台」与「名录提款」在**接口层**均可视为同一类能力：走 **`POST /api/withdraw/cashier`**，仅前端菜单或表单布局可不同。

| 需求字段 | 接口字段 | 必填 | 说明 |
|----------|----------|------|------|
| 商户 | `merchantId` | ✅ | 代付商户主键，来自 `GET /api/withdraw/merchants` |
| 产品 | `productId` | ✅ | 代付产品主键，来自 `GET /api/withdraw/products` |
| 金额 | `amount` | ✅ | 正数，单位 **元** |
| 银行名称 | `bankName` | ✅ | 收款银行名称（顶层字段） |
| 户名 | `accountName` | ✅ | 收款人姓名（顶层字段） |
| 账号 | `accountNo` | ✅ | 银行卡号/账号（顶层字段） |
| 支行 | `subbranch` | | 支行名称（顶层字段，可选） |
| 卡类型 | `cardType` | | 默认 `"0"`（人民币借记卡），顶层字段；不填后端自动补 `"0"` |
| 商户订单号 | `merchantOrderNo` | ✅ | 建议前端生成（如前缀+时间戳）或提供输入框 |
| 测试单 | `testOrder` | | 与支付侧规则一致（测试产品 → 测试订单） |
| 额外参数 | `extraParams` | | **商户透传字段**：填写任意 JSON 字符串，平台原样回传给商户，不用于银行卡信息解析 |

> **重要**：银行卡信息（`bankName`/`accountName`/`accountNo`/`subbranch`/`cardType`）均为**顶层独立字段**，`extraParams` 仅作商户数据透传，两者严格分离。

---

### 2.1 创建支付订单
`POST /api/pay/cashier`

字段与需求表单的对应关系见 **2.0**。

**请求体**（字段对应 `CashierCreateRequest`）:
```json
{
  "merchantId": 1,
  "productId": 2,
  "amount": 100.00,
  "merchantOrderNo": "M20260101001",
  "clientIp": "1.2.3.4",
  "notifyUrl": "https://merchant.com/notify",
  "extraParams": "{\"bizId\":\"internal-id-001\"}",
  "testOrder": false
}
```

> **说明**：
> - `productId`：产品数据库 ID（整数），不是 `product_identifier` 字符串。
> - `clientIp`：用户客户端 IP（顶层字段），为空时三方适配器使用默认值。
> - `notifyUrl`：商户接收订单状态回调地址（顶层字段，必填）。
> - `extraParams`：**商户透传字段**，填写任意字符串，平台原样回传给商户，不做业务解析。
> - 路由策略：按「产品 -> 通道 -> 供应商」选路；若产品未配置通道或无可用通道/供应商，接口直接返回 400。
> - 商户校验：`merchantId` 对应的商户须同时满足 `status=1`（启用）且 `orderEnabled=1`（允许下单），否则返回 **400**（`pay merchant disabled`）。
> - 产品限额：若产品配置了 `minAmount` / `maxAmount`，订单金额超出范围时返回 **400**（`订单金额低于/超过产品限额`）。

**响应**（`CashierCreateResponse`）:
```json
{
  "platformOrderNo": "P2026-03-20T153000000-abcd1234",
  "status": "waiting_callback",
  "amount": 100.00,
  "payUrl": "https://third-party.com/pay?token=xxx"
}
```

> `payUrl`：三方返回的支付链接（供应商 `callbackType` 为具体三方时有值，`default` 时为 `null`）。

### 2.2 创建代付订单
`POST /api/withdraw/cashier`

字段与需求（名录提款 / 代付收银台）的对应关系见 **2.0**。

**请求体**（字段对应 `CashierCreateRequest`）:
```json
{
  "merchantId": 1,
  "productId": 3,
  "amount": 500.00,
  "merchantOrderNo": "W20260101001",
  "bankName": "中国工商银行",
  "accountName": "张三",
  "accountNo": "6222020000001",
  "subbranch": "北京朝阳支行",
  "cardType": "0",
  "extraParams": "{\"orderId\":\"merchant-internal-id-001\"}",
  "testOrder": false
}
```

> **说明**：
> - `bankName`/`accountName`/`accountNo`/`subbranch`/`cardType`：收款银行卡信息，均为**顶层字段**，由平台构建三方请求时使用，与 `extraParams` 无关。`cardType` 不填时后端默认 `"0"`（人民币借记卡）。
> - `extraParams`：**商户透传数据**，填写任意 JSON 字符串，平台原样回传给商户（用于商户自有业务关联），不做银行卡解析。
> - 路由策略：按「产品 -> 通道 -> 供应商」选路；若产品未配置通道或无可用通道/供应商，接口直接返回 400。
> - 商户校验：`merchantId` 对应的商户须同时满足 `status=1`（启用）且 `orderEnabled=1`（允许下单），否则返回 **400**（`withdraw merchant disabled`）。
> - 产品限额：若产品配置了 `minAmount` / `maxAmount`，订单金额超出范围时返回 **400**（`订单金额低于/超过产品限额`）。

**响应**（同 2.1 格式，`payUrl` 代付场景为 `null`）:
```json
{
  "platformOrderNo": "W2026-03-20T153000000-efgh5678",
  "status": "waiting_callback",
  "amount": 500.00,
  "payUrl": null
}
```

### 2.3 第三方支付回调（JSON）
`POST /api/thirdparty/pay/callback`

通用 JSON 格式回调端点（`callbackType=default`），第三方直接调用，平台内部处理。

### 2.4 第三方代付回调（JSON）
`POST /api/thirdparty/withdraw/callback`

通用 JSON 格式回调端点（`callbackType=default`），第三方直接调用，平台内部处理。

### 2.5 三方代收回调（form-urlencoded，通用参数化路径）
`POST /api/thirdparty/pay/{callbackType}/callback`  
**Content-Type**: `application/x-www-form-urlencoded`

参数化代收回调端点，`callbackType` 由 URL 路径传入（如 `abpay`），平台根据此值选择对应验签与解析逻辑，处理完成返回字符串 `success`。

**示例**：`POST /api/thirdparty/pay/abpay/callback`（AB 支付代收）

### 2.6 三方代付回调（form-urlencoded，通用参数化路径）
`POST /api/thirdparty/withdraw/{callbackType}/callback`  
**Content-Type**: `application/x-www-form-urlencoded`

参数化代付回调端点，同上，`callbackType` 示例值：`huiying_df`（汇盈代付）。

**示例**：`POST /api/thirdparty/withdraw/huiying_df/callback`（汇盈代付）

### 2.6A 三方代付回调（GET query string，通用参数化路径）
`GET /api/thirdparty/withdraw/{callbackType}/callback`

**适用三方**：部分三方以 GET + query string 方式推送回调（如信合汇通），使用此端点接收。

**示例**：`GET /api/thirdparty/withdraw/xinhe_df/callback?apikey=xxx&orderid=yyy&status=3&sign=ZZZ`

> **扩展说明**：新增三方供应商只需实现 `ThirdPartyCallbackMapper` 接口并注册对应 `callbackType`，无需新增 Controller 接口，供应商 `callbackUrl` 配置中填写对应路径即可。框架同时支持 POST（form-urlencoded）和 GET（query string）两种回调方式，由各三方文档决定使用哪种。

---

## 3. 订单管理（支付订单 / 代付订单）

### 3.1 支付订单列表
`GET /api/pay/orders`

**查询参数**:
| 参数 | 类型 | 说明 |
|------|------|------|
| pageNumber | int | 页码，默认 1 |
| pageSize | int | 每页条数，默认 20 |
| platformOrderNo | string | 平台订单号（模糊） |
| merchantOrderNo | string | 商户订单号（模糊） |
| status | string | 状态：`created` / `waiting_callback` / `success` / `failed` |
| isTest | int | 是否测试单 |
| merchantId | long | 商户 ID |
| productId | long | 产品 ID |
| supplierId | long | 供应商 ID |
| channelId | long | 通道 ID |
| amountMin | decimal | 最小金额 |
| amountMax | decimal | 最大金额 |
| agentId | long | 代理 ID |
| startAt | datetime | 创建时间起（ISO 8601） |
| endAt | datetime | 创建时间止（ISO 8601） |

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "platformOrderNo": "PAY20260101000001",
  "merchantOrderNo": "M20260101001",
  "merchantId": 1,
  "merchantName": "测试商户",
  "agentId": 10,
  "productId": 2,
  "productName": "快捷支付",
  "supplierId": 3,
  "supplierName": "三方A",
  "channelId": 4,
  "channelName": "快捷通道A",
  "amount": 100.00,
  "merchantRate": 0.006,
  "fee": 0.60,
  "cost": 0.40,
  "agentRate": 0.002,
  "agentCommission": 0.20,
  "income": 0.00,
  "status": "success",
  "isTest": 0,
  "failReason": null,
  "callbackAt": "2026-03-20T15:31:00",
  "createdAt": "2026-03-20T15:30:00",
  "updatedAt": "2026-03-20T15:31:00"
}
```

**费用字段说明**：

| 字段 | 含义 |
|------|------|
| `merchantRate` | 商户费率快照（下单时锁定） |
| `fee` | 商户被收取的手续费 = `amount × merchantRate` |
| `cost` | 平台付给供应商的成本 = `amount × channelRate + singleFee` |
| `agentRate` | 代理费率快照 |
| `agentCommission` | 代理佣金 = `amount × agentRate`，成功时打入代理余额 |
| `income` | 平台净收益 = `fee − cost − agentCommission` |

> **status 枚举值**：`created`（已创建）/ `waiting_callback`（等待三方回调）/ `success`（支付成功）/ `failed`（支付失败）

### 3.2 支付订单详情
`GET /api/pay/orders/{platformOrderNo}`

响应结构同列表单条记录，另含完整 `requestPayload` / `callbackPayload` 原始报文。

### 3.3 手动重推代收回调

`POST /api/pay/orders/{platformOrderNo}/notify-retry`  
**权限**：`pay.order.notify_retry`

触发异步重新向商户 `notifyUrl` 发送回调通知。响应 `200` 无响应体。  
建议在 `notifyStatus == 'failed'` 或 `notifyStatus == 'pending'` 时展示此按钮。

> 重推本身是异步的（`@Async`），接口返回 200 代表已成功触发，并不代表通知已送达。最终结果可通过查询 `GET /api/log/merchant-api-logs?apiType=pay_notify` 确认。

### 3.4 代付订单列表
`GET /api/withdraw/orders`

查询参数同支付订单列表（`status` 枚举值相同）。

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "platformOrderNo": "WIT20260101000001",
  "merchantOrderNo": "W20260101001",
  "merchantId": 1,
  "merchantName": "测试商户",
  "agentId": 10,
  "productId": 2,
  "productName": "银行转账",
  "supplierId": 3,
  "supplierName": "三方A",
  "channelId": 4,
  "channelName": "代付通道A",
  "amount": 500.00,
  "merchantRate": 0.005,
  "fee": 2.50,
  "cost": 1.50,
  "agentRate": 0.002,
  "agentCommission": 1.00,
  "income": 0.00,
  "bankName": "工商银行",
  "accountName": "张三",
  "accountNo": "6222****1234",
  "supplierOrderNo": "SUP20260101000001",
  "status": "success",
  "isTest": 0,
  "failReason": null,
  "callbackAt": "2026-03-20T15:31:00",
  "createdAt": "2026-03-20T15:30:00",
  "updatedAt": "2026-03-20T15:31:00"
}
```

费用字段含义同代收订单，参见上方说明。

> **status 枚举值**：`created` / `waiting_callback` / `success` / `failed` / `cancelled`

### 3.5 代付订单详情
`GET /api/withdraw/orders/{platformOrderNo}`

响应结构同列表单条记录，另含完整 `requestPayload` / `callbackPayload` 原始报文。

### 3.6 手动重推代付回调

`POST /api/withdraw/orders/{platformOrderNo}/notify-retry`  
**权限**：`withdraw.order.notify_retry`

与 3.3 语义相同，适用于代付订单。响应 `200` 无响应体。  
最终结果可通过 `GET /api/log/merchant-api-logs?apiType=withdraw_notify` 确认。
