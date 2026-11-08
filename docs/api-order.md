> [← 返回总览](../frontend_integration.md)

# 订单管理（代收 + 代付）

## 2. 支付 / 代付收银台

### 2.0 作用说明与需求对照（《小鸭四方系统-完整需求文档》）

**收银台在系统里的作用**

- **支付收银台**、**代付收银台**用于后台在选定**代收商户 / 代付商户**的前提下发起下单，与商户调用平台开放接口（`merchant_api.md` 中的 `/open/pay/createOrder`、`/open/withdraw/createOrder`）**共用同一套下单内核**（产品 → 通道 → 供应商选路、写订单、调三方等）。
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

**操作**：**提交** → 代收调 `POST /api/pay/cashier`，代付调 `POST /api/withdraw/cashier/batch`（单笔时 items 只含一个元素）；**重置** → 仅前端清空表单。

**需求 3.3.7 名录提款 / 代付收银台表单 ↔ 接口字段**

代付管理中的「收银台」与「名录提款」在**接口层**均可视为同一类能力：走 **`POST /api/withdraw/cashier`**，仅前端菜单或表单布局可不同。

> **产品字段说明（租户端 vs 商户 API 端）**
>
> | 入口 | 选择方式 | 请求字段 |
> |------|----------|----------|
> | **租户后台**（收银台/名录提款/批量代付） | 选择**收款方式**（alipay / bank_card 等） | `paymentMethod` |
> | **商户开放 API** | 选择**产品**（product_identifier 字符串） | `productId`（API 层专用，不变） |
>
> 租户后台传 `paymentMethod` 时，服务层自动从该商户已绑定的产品中匹配 `payment_method` 字段相同且唯一的产品，进入标准选路流程；  
> 若无匹配或匹配多个，降级为**无产品路径**（`waiting_callback`），由运营手动选路。

| 需求字段 | 接口字段 | 必填 | 说明 |
|----------|----------|------|------|
| 商户 | `merchantId` | ✅ | 代付商户主键，来自 `GET /api/withdraw/merchants` |
| 收款方式 | `paymentMethod` | ✅（租户端） | 如 `alipay`、`bank_card`；服务端自动解析对应产品 |
| 金额 | `amount` | ✅ | 正数，单位 **元** |
| 银行名称 | `bankName` | 银行卡必填 | 收款银行名称（顶层字段）；支付宝可不填 |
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
> - 路由策略：按「产品 -> 通道 -> 供应商」选路。产品完全未关联通道时返回 **400**（`该支付产品暂未开通，请联系客服`）。
> - 商户校验：`merchantId` 对应的商户须同时满足 `status=1`（启用）且 `orderEnabled=1`（允许下单），否则返回 **400**。
> - 产品限额：若产品配置了 `minAmount` / `maxAmount`（闭区间，单位元），订单金额超出范围时返回 **400**（`订单金额低于产品最低限额` / `订单金额超过产品最高限额`），**不创建订单**。
> - 通道限额：选路跳过金额不在通道限额内的通道。若没有任何通道的限额能覆盖该金额，返回 **400**（`订单金额超出受理范围，请联系客服`），**不创建订单**。
> - 金额落在限额内，但通道被禁用、供应商停用或授信不足时，仍创建 `created` 订单，由运营手动选路。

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

### 2.2 创建代付订单（批量，支持单笔）

`POST /api/withdraw/cashier/batch`  
**权限**：`withdraw.order.manage`

租户后台通过此接口提交代付，支持单笔或批量（items 列表）。每笔独立处理，某笔失败不中断其余笔。

字段与需求（名录提款 / 代付收银台）的对应关系见 **2.0**。

**请求体**：

```json
{
  "items": [
    {
      "merchantId": 1,
      "paymentMethod": "bank_card",
      "amount": 500.00,
      "merchantOrderNo": "W20260101001",
      "bankName": "中国工商银行",
      "accountName": "张三",
      "accountNo": "6222020000001",
      "subbranch": "北京朝阳支行",
      "cardType": "0",
      "extraParams": "{\"orderId\":\"merchant-internal-id-001\"}"
    },
    {
      "merchantId": 1,
      "paymentMethod": "alipay",
      "amount": 300.00,
      "merchantOrderNo": "W20260101002",
      "accountName": "李四",
      "accountNo": "lisi@example.com",
      "cardType": "alipay"
    }
  ],
  "googleCode": "123456"
}
```

> **说明**：
> - `paymentMethod`：收款方式（租户端专用），取值如 `bank_card`、`alipay`；服务层自动匹配该商户绑定的对应产品。
> - `bankName`/`accountName`/`accountNo`/`subbranch`/`cardType`：收款银行卡信息，均为顶层字段，`cardType` 不填时默认 `"0"`（人民币借记卡）。
> - `extraParams`：**商户透传数据**，平台原样回传，不做银行卡解析。
> - 路由策略：`paymentMethod` → 自动解析产品 → 「产品 -> 通道 -> 供应商」选路；若无匹配产品则降级为无产品路径（`waiting_callback`），由运营手动选路。
> - 商户校验：`merchantId` 对应的商户须同时满足 `status=1`（启用）且 `orderEnabled=1`（允许下单），否则返回 **400**。
> - 产品限额：若解析到的产品配置了 `minAmount` / `maxAmount`，订单金额超出范围时返回 **400**。
> - 通道限额：与代收相同。选路跳过金额不在通道限额内的通道；若商户专属通道 / 分组通道 / 产品通道都无法覆盖该金额，该项返回失败（`出款金额超出受理范围，请联系客服`），**不创建订单**。仅在产品完全未配置任何通道时返回 `该出款产品暂未开通，请联系客服`。

| 字段 | 说明 |
|---|---|
| `items` | 代付明细列表，至少 1 条；单笔提交时 items 只含一个元素即可 |
| `googleCode` | Google 验证码（预留，当前不校验） |

**响应**：

```json
{
  "results": [
    {
      "index": 0,
      "success": true,
      "platformOrderNo": "DF2026070600000001",
      "status": "waiting_callback",
      "amount": 500.00,
      "errorMessage": null
    },
    {
      "index": 1,
      "success": false,
      "platformOrderNo": null,
      "status": null,
      "amount": 300.00,
      "errorMessage": "代付商户余额不足"
    }
  ]
}
```

| 字段 | 说明 |
|---|---|
| `index` | 对应 items 中的位置（0-based），前端据此高亮失败行 |
| `success` | 是否成功 |
| `platformOrderNo` | 平台订单号（成功时有值） |
| `status` | 初始状态（成功时有值） |
| `amount` | 该笔请求金额（元）|
| `errorMessage` | 失败原因（失败时有值） |

**整体失败（HTTP 非 200）**：`items` 为空时返回 400（`代付明细不能为空`）。

---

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

### 3.0 订单写操作并发保护（所有订单操作按钮通用）

**背景**：多人同时打开同一订单页面时，A 点「转发其他通道」、B 隔 2 秒点「标记失败」，B 看到的仍是旧状态。
后端对订单写操作做了两层保护，**状态已变化时一律拒绝，前端须提示用户刷新**。

**① 单订单操作锁（后端自动生效，前端无需改动）**：同一订单同一时刻只允许一个人工操作执行
（包括转发时调用三方接口的那几秒）。另一人此时点击会立刻收到 409。

**② 期望状态校验 `expectedStatus`（前端须传）**：调用下列接口时在 **URL 查询参数** 带上
**当前页面上显示的订单 `status`**，后端加锁后比对数据库最新状态，不一致直接 409 拒绝，不执行任何操作。

| 查询参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `expectedStatus` | string | 否（**强烈建议前端始终传**） | 页面上该订单当前展示的 `status` 原值，如 `forward_failed`。不传则只做 ① 加锁，不校验页面是否过期 |

示例：`POST /api/pay/orders/P2026100400001/mark-failed?expectedStatus=forward_failed`

**支持 `expectedStatus` 的接口**：

| 模块 | 接口 |
|---|---|
| 代收 | `forward`、`mark-success`、`mark-failed`、`adjust-amount`、`reverse` |
| 代付 | `forward`、`mark-success`、`mark-failed`、`reject`、`compensate-refund`、`reverse`、`split` |
| 代付拆单父单 | `split-mark-success`、`split-mark-failed`（只加锁，不校验 `expectedStatus`） |

**常见错误**（以上所有接口通用）：

| HTTP | message | 前端处理 |
|---|---|---|
| 409 | `该订单正在被其他人操作，请稍后刷新页面查看最新状态` | 提示后刷新订单详情 / 列表行 |
| 409 | `订单状态已变更为「等待回调」，请刷新页面查看最新状态后再操作` | 「」内为最新状态中文名；提示后刷新，按新状态重新渲染按钮 |
| 409 | `并发冲突：订单状态已被其他操作修改，请刷新页面查看最新状态后重试` | 同上（数据库 CAS 兜底触发） |
| 503 | `订单锁定服务暂不可用，请稍后重试` | Redis 不可用，提示稍后重试 |

> Telegram 机器人的「驳回 / 撤单」指令同样走 ① + ②（以机器人读取到的订单状态为期望状态）。

### 3.1 支付订单列表
`GET /api/pay/orders`

> ⚠️ **此列表仅返回非收银台撮合订单**（即正常走支付通道的代收单）。  
> 通过收银台撮合成功的代收单会在 **[3.1-B 收银台订单列表](#31-b-收银台订单列表)** 中单独呈现，两个列表互不重叠。

**查询参数**:
| 参数 | 类型 | 说明 |
|------|------|------|
| pageNumber | int | 页码，默认 1 |
| pageSize | int | 每页条数，默认 20 |
| platformOrderNo | string | 平台订单号（模糊） |
| merchantOrderNo | string | 商户订单号（模糊） |
| status | string | 状态过滤：`created` / `waiting_callback` / `forward_failed` / `matched` / `pending_review` / `success` / `failed` / `expired` |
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
  "singleFee": 0.00,
  "channelSingleFee": 0.50,
  "cost": 0.40,
  "agentRate": 0.002,
  "agentCommission": 0.20,
  "income": 0.00,
  "status": "success",
  "statusName": "支付成功",
  "notifyStatus": "success",
  "notifyStatusName": "已通知",
  "isTest": 0,
  "failReason": null,
  "callbackAt": "2026-03-20T15:31:00",
  "forwardedAt": "2026-03-20T15:30:05",
  "finishedAt": "2026-03-20T15:31:00",
  "createdAt": "2026-03-20T15:30:00",
  "updatedAt": "2026-03-20T15:31:00"
}
```

> **列表不返回** `requestPayload` / `callbackPayload` 原始报文字段，请调用详情接口（3.2）获取。

**费用字段说明**：

| 字段 | 含义 |
|------|------|
| `merchantRate` | 商户费率快照（下单时锁定） |
| `singleFee` | 商户单笔固定费用快照（下单时从产品绑定复制，历史订单为 0） |
| `fee` | 商户被收取的总手续费 = `amount × merchantRate + singleFee` |
| `channelSingleFee` | 通道单笔固定成本快照（下单/转发时从通道配置复制，历史订单为 0）；已计入 `cost`，单独存储便于拆解 |
| `cost` | 平台付给供应商的成本 = `amount × channelRate + channelSingleFee` |
| `agentRate` | 代理费率快照（来源：下单时从 `agent.payRate` / `agent.withdrawRate` 读取并锁定） |
| `agentCommission` | 代理佣金 = `amount × agentRate`，成功时打入代理余额 |
| `income` | 平台净收益 = `fee − cost − agentCommission` |

> **status 枚举值**（`statusName` 为后端返回的中文标签，前端应优先使用，无需本地维护映射表）
>
> | 值 | `statusName` | 含义 | 是否终态 | 推荐标签颜色 |
> |----|------|------|----------| ---- |
> | `created` | 已创建 | 待运营手动选路（尚未提交三方） | 否 | 灰 |
> | `waiting_callback` | 等待回调 | 已提交三方，等待三方回调 | 否 | 蓝 |
> | `forward_failed` | 转发失败-待处置 | 三方回调失败，待运营处置 | 否 | 橙 |
> | `matched` | 已撮合-待付款 | **收银台撮合单**：用户已被分配收款卡，等待转账 | 否 | 紫 |
> | `pending_review` | 待审核 | **收银台撮合单**：用户已上传转账凭证，等待运营审核 | 否 | 橙 |
> | `success` | 支付成功 | 支付成功 | ✅ | 绿 |
> | `failed` | 支付失败 | 支付失败 | ✅ | 红 |
> | `expired` | 已过期 | 等待超时，系统自动过期 | ✅ | 灰 |
>
> ⚠️ `matched` 和 `pending_review` 是收银台撮合流程专属状态，普通三方订单不会进入这两个状态。  
> 前端标签组件需确保已包含这两个状态的文字与颜色定义，否则会显示原始英文 code。
>
> **非终态处置入口**：
> - `created`（已创建，未提交三方）：运营可**手动转发**（见 3.4）或**标记失败**（见 3.6）。
> - `waiting_callback`（已转发三方，等待回调）：若三方已处理但回调未到导致卡单，运营可**强制标记成功**或**强制标记失败**（见 3.5～3.6）。
> - `forward_failed`：三方明确通知失败，运营可**再次转发**（见 3.4）、**强制标记成功**或**强制标记失败**（见 3.5～3.6）。
> - `expired`：系统超时过期，运营确认实际已付款时可**强制标记成功**（见 3.5）；确认未付款时可**强制标记失败**（见 3.6）以补发商户失败通知并留存失败原因。
> - `matched` / `pending_review`：通过收银台审核接口处理（见 §7.5 审核通过 / §7.6 审核驳回），不走普通转发/标记流程。

### 3.1-B 收银台订单列表
`GET /api/pay/cashier-orders`  
**权限**：`pay.order.view`

专门展示通过收银台撮合成功的代收单（`is_cashier_matched=1`）。每条记录在普通代收列表（3.1）中不再出现。

**查询参数**:

| 参数 | 类型 | 说明 |
|------|------|------|
| pageNumber | int | 页码，默认 1 |
| pageSize | int | 每页条数，默认 20 |
| platformOrderNo | string | 平台订单号（模糊） |
| merchantOrderNo | string | 商户订单号（模糊） |
| status | string | 代收单状态（`matched` / `pending_review` / `success` / `failed` 等） |
| isTest | int | 是否测试单 |
| merchantId | long | 商户 ID |
| amountMin | decimal | 最小金额 |
| amountMax | decimal | 最大金额 |
| agentId | long | 代理 ID |
| startAt | datetime | 创建时间起（ISO 8601） |
| endAt | datetime | 创建时间止（ISO 8601） |
| payerUserName | string | 会员 ID（商户下单时透传的 `userId`，精确匹配） |

**响应示例**（`records` 内每条记录，在 3.1 的基础上额外携带撮合字段及会员统计）：

```json
{
  "platformOrderNo": "PAY20260101000001",
  "merchantOrderNo": "CASH123",
  "merchantId": 1,
  "merchantName": "测试商户",
  "amount": 100.00,
  "status": "pending_review",
  "statusName": "待审核",
  "payerUserName": "user_abc123",
  "payerRealName": "张三",
  "matchStatus": "proof_submitted",
  "matchProofPath": "DS2026..._uuid.jpg",
  "matchExpireAt": "2026-01-01T00:15:00",
  "withdrawOrderNo": "WD20260101000001",
  "createdAt": "2026-01-01T00:00:00",
  "payerStats": {
    "totalBuyCount": 12,
    "monthBuyCount": 3,
    "todayBuyCount": 1,
    "maxBuyAmount": 500.00,
    "avgBuyAmount": 210.50
  }
}
```

| 字段 | 说明 |
|---|---|
| `payerUserName` | 商户透传的付款方唯一标识（会员 ID），即下单时传入的 `userId` |
| `payerRealName` | 付款方自填真实姓名 |
| `matchStatus` | 撮合记录状态：`locked`（已锁定，等待付款方上传凭证）/ `proof_submitted`（已上传凭证，待审核）/ `success`（审核通过）/ `failed`（审核驳回）/ `released`（超时或异常释放） |
| `matchProofPath` | 凭证图片文件名；通过 `GET /api/pay/orders/{platformOrderNo}/proof-image` 获取图片内容 |
| `matchExpireAt` | 撮合超时时间（`locked` 状态下，超时后自动释放并重新开放给其他付款方） |
| `withdrawOrderNo` | 关联的代付平台单号（可在代付订单列表中搜索对应出款单） |
| `payerStats` | 付款方历史买币统计，`payerUserName` 为空时为 `null`（详见下表） |

**`payerStats` 子字段**（仅统计 `status=success` 的历史成功订单）：

| 字段 | 类型 | 含义 |
|------|------|------|
| `totalBuyCount` | number | 充值（买币）总次数 |
| `monthBuyCount` | number | 近一个月买币次数 |
| `todayBuyCount` | number | 今日买币次数 |
| `maxBuyAmount` | number \| null | 历史最高单笔金额（元），无记录时为 `null` |
| `avgBuyAmount` | number \| null | 历史平均金额（元），无记录时为 `null` |

审核操作（通过 / 驳回）见 §7.5 / §7.6。

**收银台订单可用操作（按钮显示条件）**：

| 操作 | 显示条件 | 接口 | 说明 |
|---|---|---|---|
| 审核通过 | `status == "pending_review"` | `POST /api/pay/orders/{no}/match-approve` | 见 §7.5 |
| 审核驳回 | `status == "pending_review"` | `POST /api/pay/orders/{no}/match-reject` | 见 §7.6 |
| 异常 | `status == "pending_review"` | `POST /api/pay/orders/{no}/match-abnormal` | 填写异常说明，展示给付款方；订单状态不变，之后仍可通过/驳回，见 §7.5 |
| **冲正** | `status == "success"` 且有 `pay.order.reverse` 权限 | `POST /api/pay/orders/{no}/reverse` | 见 §3.9A；点击后弹窗「是否扣除商户余额」，选择是/否 |

> 收银台订单与普通代收订单使用同一套冲正接口（§3.9A），行为完全一致。

### 3.2 支付订单详情
`GET /api/pay/orders/{platformOrderNo}`  
**权限**：`pay.order.view`

返回单笔代收订单的完整信息，在列表字段基础上**额外包含** `requestPayload`（下单时发往三方的原始报文）和 `callbackPayload`（三方回调的原始报文）。

**响应示例**：
```json
{
  "id": 1,
  "platformOrderNo": "PAY20260101000001",
  "merchantOrderNo": "M20260101001",
  "merchantId": 1,
  "merchantName": "测试商户",
  "agentId": 10,
  "productId": 2,
  "productName": "支付产品A",
  "supplierId": 3,
  "supplierName": "三方A",
  "channelId": 4,
  "channelName": "代收通道A",
  "amount": 100.00,
  "merchantRate": 0.02,
  "fee": 2.00,
  "singleFee": 0.00,
  "cost": 1.00,
  "agentRate": 0.005,
  "agentCommission": 0.50,
  "income": 0.50,
  "status": "forward_failed",
  "statusName": "转发失败-待处置",
  "notifyStatus": "pending",
  "notifyStatusName": "待通知",
  "isTest": 0,
  "requestPayload": "{\"amount\":10000,...}",
  "callbackPayload": "{\"status\":\"FAILED\",...}",
  "failReason": "银行卡不存在",
  "callbackAt": "2026-03-20T15:31:00",
  "forwardedAt": "2026-03-20T15:30:05",
  "finishedAt": "2026-03-20T15:31:00",
  "createdAt": "2026-03-20T15:30:00",
  "updatedAt": "2026-03-20T15:31:00"
}
```

> `requestPayload` / `callbackPayload` 为三方原始 JSON 字符串，列表接口**不返回**这两个字段，仅详情接口返回。  
> 若订单尚未提交三方（`created` 状态，如 `auto_forward_enabled=false` 或无匹配通道时），`requestPayload` 和 `callbackPayload` 均为 `null`。

### 3.3 查询可用转发通道（代收）

`GET /api/pay/orders/{platformOrderNo}/available-channels`  
**权限**：`pay.order.view`

返回该订单可用的所有**已启用**代收通道列表，供运营在转发前选择目标通道。

- 若订单已指定产品（），仅返回绑定了该产品的通道。
- 若订单未指定产品（，商户下单时未填），返回租户下**全部启用**的代收通道，由运营自由选路。

**响应字段**：

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | number | 通道 ID，传给 `/forward`、`/split` 接口的 `channelId` 参数 |
| `channelName` | string | 通道名称 |
| `supplierId` | number | 供应商 ID |
| `supplierName` | string | 供应商名称 |
| `rate` | number | 通道费率（小数，如 0.005 = 0.5%） |
| `singleFee` | number \| null | 单笔固定费用（元），代收通道通常为 null |
| `supplierBalance` | number \| null | 供应商账户余额（元），供运营判断供应商是否有足够余额处理本次订单 |

**响应示例**：
```json
[
  { "id": 3, "channelName": "支付通道A", "supplierId": 1, "supplierName": "三方A", "rate": 0.005, "singleFee": null, "supplierBalance": 50000.00 },
  { "id": 5, "channelName": "支付通道B", "supplierId": 2, "supplierName": "三方B", "rate": 0.006, "singleFee": null, "supplierBalance": 12000.00 }
]
```

> 仅返回当前**已启用（`status=1`）**的通道；列表为空时前端应提示"暂无可用通道"并禁用转发按钮。

### 3.4 手动转发代收订单

`POST /api/pay/orders/{platformOrderNo}/forward`  
**权限**：`pay.order.forward`  
**适用状态**：
- `created`：订单已建单但尚未提交三方（无产品路径 / 无匹配通道），运营手动选路首次提交。
- `forward_failed`：三方明确通知该订单失败后，运营重新选通道重试。

> ⚠️ **转发按钮显示条件（二选一满足即显示）**：
> 1. `status == "created"`：订单待运营手动选路，首次提交给三方。
> 2. `status == "forward_failed"`：三方明确通知该订单失败，运营重新选通道重试。
>
> 历史兼容：`status == "waiting_callback"` 且 `channelId == null` 的旧数据同样可转发。

**查询参数**：`expectedStatus`（可选，强烈建议传当前页面显示的 `status`，见 3.0）

**请求体**：
```json
{ "channelId": 3 }
```

将订单提交至指定通道对应的三方供应商。

- 提交成功 → 订单回到 `waiting_callback`，等待三方回调。
- 提交失败 → 订单保持 `forward_failed`，运营可继续选其他通道重试。

响应 `200` 无响应体。

### 3.5 强制标记代收订单成功

`POST /api/pay/orders/{platformOrderNo}/mark-success`  
**权限**：`pay.order.mark_success`  
**查询参数**：`expectedStatus`（可选，强烈建议传当前页面显示的 `status`，见 3.0）  
**适用状态**：`waiting_callback` / `forward_failed` / `expired`

**使用场景**：
- `waiting_callback`：订单已转发三方，三方实际已收款但回调未到，导致卡单。
- `forward_failed`：三方通知失败，但运营核实确认实际已收款成功。
- `expired`：订单已超时过期，但运营核实确认实际已付款到账。

后端执行完整成功流程：
- 商户余额入账
- 写账本 + 代理佣金
- 供应商账本记录
- 异步通知商户

> ⚠️ 操作不可逆。执行后订单进入终态 `success`，商户将收到支付成功回调。

**前端按钮显示条件**：`status == "waiting_callback" || status == "forward_failed" || status == "expired"`

响应 `200` 无响应体。

### 3.6 强制标记代收订单失败

`POST /api/pay/orders/{platformOrderNo}/mark-failed`  
**权限**：`pay.order.mark_failed`  
**查询参数**：`expectedStatus`（可选，强烈建议传当前页面显示的 `status`，见 3.0）  
**适用状态**：`waiting_callback` / `forward_failed` / `expired`

**使用场景**：
- `waiting_callback`：订单已转发三方，三方实际已拒绝但回调未到，导致卡单。
- `forward_failed`：三方通知失败，运营确认无法继续处理，需关闭此单。
- `expired`：订单已超时过期，运营需补发商户失败通知或留存失败原因。

后端执行：
- 写失败原因（`fail_reason = "operator_mark_failed: {reason}"`）
- 写失败账本
- 异步通知商户失败
- 向商户绑定 TG 群发送「代收订单失败通知」

**请求体**：

```json
{ "reason": "收款未到账，确认失败" }
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `reason` | string | ✅ | 失败原因，写入订单 `failReason` 并记录操作日志 |

> ⚠️ 操作不可逆。执行后订单进入终态 `failed`，商户将收到支付失败回调。

**前端按钮显示条件**：`status == "created" || status == "waiting_callback" || status == "forward_failed" || status == "expired"`

**常见错误**：

| HTTP 状态 | message |
|---|---|
| 400 | `失败原因不能为空` |
| 400 | `只有 created、waiting_callback、forward_failed 或 expired 状态的订单才能强制标记失败` |
| 409 | `订单状态已变更为「…」，请刷新页面查看最新状态后再操作` |

响应 `200` 无响应体。

### 3.7 代收订单调额入账

`POST /api/pay/orders/{platformOrderNo}/adjust-amount`  
**权限**：`pay.order.adjust_amount`  
**查询参数**：`expectedStatus`（可选，强烈建议传当前页面显示的 `status`，见 3.0）  
**适用状态**：`created` / `waiting_callback` / `forward_failed`

**使用场景**：用户实际支付金额与订单金额不一致时（如订单 1000 元，用户只付了 100 元），运营通过此接口按实际金额结算，无需等待三方回调。

**处理规则**：
- 按新金额**重新计算手续费**（`newFee = newAmount × merchantRate + singleFee`，费率使用下单时快照）
- 商户实际到账 = `newAmount - newFee`
- **不发送商户回调通知**（⚠️ 请运营自行联系商户告知入账金额）
- 同时更新平台账本、代理佣金、供应商账本
- 订单状态 → `success`（终态，不可逆）

**请求体**：

```json
{ "amount": 100.00 }
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `amount` | number | ✅ | 实际需要入账的总金额（元，含手续费），必须 > 0 且 ≤ 原始订单金额 |

**前端按钮显示条件**：`status == "created" || status == "waiting_callback" || status == "forward_failed"`

**弹窗建议展示**（参考图示）：
- 原订单金额
- 输入框：「需要入账的金额」
- 红色警示：「此操作不会给商户发送回调！！！请注意通知商户」
- 说明：「系统将按新金额自动计算并扣除手续费」

**常见错误**：

| HTTP 状态 | message |
|---|---|
| 400 | `amount 不能为空` |
| 400 | `调额金额必须大于 0` |
| 400 | `调额金额不能超过原订单金额（原金额：xxx 元）` |
| 400 | `只有 created、waiting_callback 或 forward_failed 状态的订单才能调额入账` |
| 409 | `并发冲突：订单状态已被修改，请刷新后重试` |

响应 `200` 无响应体。

### 3.8 手动重推代收回调

`POST /api/pay/orders/{platformOrderNo}/notify-retry`  
**权限**：`pay.order.notify_retry`

触发异步重新向商户 `notifyUrl` 发送回调通知。响应 `200` 无响应体。

**按钮显示条件**（同时满足）：
1. `status` 是终态（`success` / `failed` / `expired` / `cancelled`）
2. `notifyStatus != "success"`

> 重推本身是异步的（`@Async`），接口返回 200 代表已成功触发，并不代表通知已送达。最终结果可通过查询 `GET /api/log/merchant-api-logs?apiType=pay_notify` 确认。

### 3.7A 更新代收订单备注

`PUT /api/pay/orders/{platformOrderNo}/remark`  
**权限**：`pay.order.manage`

更新指定代收订单的运营备注（任何状态均可操作，传空字符串或不传 `remark` 键则清空备注）。

**请求体**：
```json
{ "remark": "客户已确认付款，等待三方回调" }
```

**响应**：`200` 无响应体。

---

### 3.8 查看代收订单操作记录

`GET /api/pay/orders/{platformOrderNo}/op-logs`  
**权限**：`pay.order.op_log`

查询指定代收订单上的所有运营操作流水，按操作时间倒序返回（最多 200 条）。

**响应字段**：

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | number | 记录 ID |
| `username` | string | 操作人账号 |
| `ip` | string | 操作人 IP |
| `userType` | string | 用户类型 code（勿直接展示，使用 `userTypeName`） |
| `userTypeName` | string | **用户类型中文名**，直接用于「用户类型」列展示（如"商户API"、"系统"、"管理员"） |
| `bizType` | string | 业务类型 code（勿直接展示，使用 `bizTypeName`） |
| `bizTypeName` | string | **业务类型中文名**，直接用于「业务操作」列展示（如"自动转发代付订单"、"手动转发代付订单"） |
| `bizDescription` | string | **操作描述（含通道名/失败原因），可直接在「备注」列展示** |
| `opStatus` | string | 操作结果：`success` / `fail` |
| `channelName` | string \| null | 转发目标通道名称，仅手动转发操作有值 |
| `supplierName` | string \| null | 转发目标供应商名称，仅手动转发操作有值 |
| `failReason` | string \| null | 失败原因，标记失败或转发失败时有值 |
| `requestParams` | string \| null | 原始 JSON 字符串（备用） |
| `responseResult` | string \| null | JSON 字符串，一般为 `"success"` 或 `null` |
| `operatedAt` | string | 操作时间 |

> ✅ **推荐展示方式**：前端直接将 `bizDescription` 作为「备注」列内容展示，后端已将通道名、失败原因等拼入该字段（示例见下表）。`channelName` / `supplierName` / `failReason` 为额外解析字段，适合需要单独样式化展示的场景。

**`bizType` 与 `bizDescription` 示例**：

| `bizType` | `opStatus` | `bizDescription` 示例 |
|---|---|---|
| `pay.order.manual_forward` | `success` | 转三方通道代收，通道名：快捷通道A |
| `pay.order.manual_forward` | `fail` | 转三方通道代收失败，通道名：快捷通道A，原因：xxx |
| `pay.order.channel_callback` | `success` | 快捷通道A 回调支付成功 |
| `pay.order.channel_callback` | `fail` | 快捷通道A 回调支付失败，原因：xxx |
| `pay.order.update_remark` | `success` | 设置订单备注：商户要求取消 |
| `pay.order.mark_failed` | `success` | 手动标记代收失败，原因：客户要求取消 |
| `pay.order.mark_success` | `success` | （英文静态描述，结合 `bizTypeName` 展示） |

**按钮显示条件**：有 `pay.order.op_log` 权限时显示「操作记录」入口（任何状态均可查询）。

---

### 3.9 导出代收订单 Excel

`GET /api/pay/orders/export`  
**权限**：`pay.order.export`

查询参数与 3.1 代收订单列表完全相同，**不需要** `pageNumber` / `pageSize`（忽略）。最多导出 **50000 条**，按 `created_at` 倒序。

响应为 `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` 二进制流，`Content-Disposition: attachment; filename*=UTF-8''代收订单.xlsx`。

**导出列说明**：

| 列名 | 说明 |
|---|---|
| 平台订单号 | |
| 商户订单号 | |
| 商户名称 | |
| 产品名称 | |
| 供应商 | |
| 通道 | |
| 金额（元） | |
| 商户费率 | |
| 商户手续费（元） | |
| 通道成本（元） | |
| 代理佣金（元） | |
| 平台净收益（元） | |
| 订单状态 | 中文名称 |
| 回调状态 | 中文名称 |
| 测试单 | 是 / 否 |
| 失败原因 | |
| 转发时间 | `yyyy-MM-dd HH:mm:ss` |
| 完成时间 | `yyyy-MM-dd HH:mm:ss` |
| 创建时间 | `yyyy-MM-dd HH:mm:ss` |

**按钮显示条件**：有 `pay.order.export` 权限时在代收订单列表顶部显示「导出 Excel」按钮（任何筛选条件下均可使用）。

---

### 3.9A 代收订单冲正

`POST /api/pay/orders/{platformOrderNo}/reverse`  
**权限**：`pay.order.reverse`

三方回调已成功，但实际未收到款时，运营执行冲正操作。后端执行：

1. 订单状态：`success` → `reversed`（终态）
2. **是否扣回商户余额**（由 `deductMerchantBalance` 参数决定）：
   - `true`（默认）：扣回 `amount - fee`（即回调成功时的入账金额，流水类型：`pay_reverse` 代收冲正扣回）
   - `false`：不变动商户余额（适用于商户已主动退款或无需追回的场景）
3. 扣回代理佣金（如有，流水类型：`agent_commission_reverse` 代理佣金冲回）
4. 扣回供应商余额（`amount - cost`，流水类型：`pay_reverse`）

> ⚠️ 操作不可逆，订单进入终态 `reversed`。请在确认未收到款后再执行。

**冲正按钮显示条件**：`status == "success"` 且有 `pay.order.reverse` 权限

**前端弹窗交互**：点击冲正按钮后，弹出确认框，标题/说明文字为「是否扣除商户余额」，提供两个按钮：
- **是**：调用接口时传 `deductMerchantBalance=true`（扣除商户余额）
- **否**：调用接口时传 `deductMerchantBalance=false`（不扣除商户余额，仅冲正状态）

**查询参数**：

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `expectedStatus` | string | 否 | 强烈建议传当前页面显示的 `status`（乐观锁保护，见 3.0） |
| `deductMerchantBalance` | boolean | 否 | 是否扣回商户余额，默认 `true` |

**路径参数**：

| 参数 | 说明 |
|---|---|
| `platformOrderNo` | 平台订单号 |

**响应**：`200 OK`，无响应体。

**常见错误**：

| HTTP | message | 原因 |
|---|---|---|
| 400 | 只有 success 状态的代收订单才能执行冲正 | 订单不在 success 状态 |
| 400 | 测试订单无需冲正 | 订单为测试单（is_test=1） |
| 409 | 并发冲突：订单状态已被修改，无法冲正 | 状态已被他人修改，刷新后再操作 |
| 409 | 订单状态已变更为「xx」，请刷新页面查看最新状态后再操作 | 传了 `expectedStatus` 且与最新状态不一致，见 3.0 |
| 404 | 订单不存在：xxx | platformOrderNo 无效 |

---

### 3.10 代付订单统计

`GET /api/withdraw/orders/stats`  
**权限**：`withdraw.order.view`（复用列表权限）

搜索框与订单列表之间展示的汇总卡片接口。**查询参数与列表接口（3.9）完全一致**，前端应将搜索框当前所有筛选条件同时传给本接口，保证统计数据与列表始终对齐。

若 `startAt` / `endAt` 均未传，统计范围与列表一致（不限时间，统计全部数据）。**前端日期选择器默认填今天，请将该默认值同时传给统计接口**，保证两者数字对齐。

| 查询参数 | 类型 | 说明 |
|---|---|---|
| `platformOrderNo` | string | 平台单号（模糊） |
| `merchantOrderNo` | string | 商户单号（模糊） |
| `supplierOrderNo` | string | 三方单号（精确） |
| `status` | string | 订单状态（精确） |
| `notifyStatus` | string | 通知状态 |
| `isTest` | integer | 是否测试单（0/1） |
| `merchantId` | long | 商户 ID |
| `productId` | long | 产品 ID |
| `supplierId` | long | 供应商 ID |
| `channelId` | long | **通道 ID**（选通道后必须同步传入） |
| `amountMin` | decimal | 金额下限 |
| `amountMax` | decimal | 金额上限 |
| `agentId` | long | 代理 ID |
| `accountNo` | string | 收款账号（模糊） |
| `accountName` | string | 收款人（模糊） |
| `bankName` | string | 收款行（模糊） |
| `parentOrderNo` | string | 父单号（精确） |
| `isReversed` | boolean | 冲正过滤 |
| `startAt` | ISO datetime | 创建时间起，**不传则默认今日 00:00:00** |
| `endAt` | ISO datetime | 创建时间止，**不传则默认今日 23:59:59** |
| `finishedStartAt` | ISO datetime | 完成时间起 |
| `finishedEndAt` | ISO datetime | 完成时间止 |

> **重要**：前端搜索后，请将搜索框中所有已填写的条件同时传给统计接口，否则统计卡片数字与列表行数不一致。

**响应示例**：
```json
{
  "created": {
    "count": 8,
    "totalAmount": 4000.00,
    "totalFee": 0.00
  },
  "pending": {
    "count": 12,
    "totalAmount": 6000.00,
    "totalFee": 30.00
  },
  "waitingCallback": {
    "count": 5,
    "totalAmount": 2500.00,
    "totalFee": 12.50
  },
  "success": {
    "count": 98,
    "totalAmount": 49000.00,
    "totalFee": 245.00
  },
  "failed": {
    "count": 3,
    "totalAmount": 1500.00,
    "totalFee": 7.50
  },
  "avgSuccessSeconds": 187
}
```

**字段说明**：

| 字段 | 含义 | 对应订单状态 |
|---|---|---|
| `created` | **待转发**：已下单但从未转发通道，等运营手动选路 | `created` |
| `pending` | 待处理：曾转发但失败，需运营重新处置 | `pending` + `forward_failed` |
| `waitingCallback` | 待出款 | `waiting_callback` |
| `success` | 出款成功 | `success` |
| `failed` | 出款失败 | `failed` |
| `avgSuccessSeconds` | 平均出款速度（秒） | 仅统计 `success` 且有 `finished_at` 的订单；无成功订单时返回 `null` |

每组字段：`count`（笔数）、`totalAmount`（总金额，元）、`totalFee`（总手续费，元），空数据时均返回 `0`，不返回 `null`。`avgSuccessSeconds` 为整数秒，可按需格式化为"X 分 Y 秒"。

---

### 3.11 代付订单列表
`GET /api/withdraw/orders`

**查询参数**：

| 参数 | 类型 | 说明 |
|------|------|------|
| pageNumber | int | 页码，默认 1 |
| pageSize | int | 每页条数，默认 20 |
| platformOrderNo | string | 平台订单号（模糊） |
| merchantOrderNo | string | 商户订单号（模糊） |
| supplierOrderNo | string | 三方订单号（精确匹配） |
| status | string | 状态过滤：`created` / `waiting_callback` / `forward_failed` / `matched` / `success` / `failed` / `cancelled` / `expired` / `reversed` |
| notifyStatus | string | 商户通知状态：`pending` / `success` / `failed` |
| isTest | int | 是否测试单（0 正式 / 1 测试） |
| merchantId | long | 商户 ID |
| productId | long | 产品 ID |
| supplierId | long | 供应商 ID |
| channelId | long | 通道 ID |
| amountMin | decimal | 金额下限（元） |
| amountMax | decimal | 金额上限（元） |
| agentId | long | 代理 ID |
| accountNo | string | 收款账号（模糊），对应出款卡号 |
| accountName | string | 收款人姓名（模糊） |
| bankName | string | 收款银行名称（模糊） |
| parentOrderNo | string | 父单平台订单号（精确匹配），传入后仅返回该父单的子单列表；不传则返回所有订单（含子单） |
| isReversed | boolean | 冲正过滤：`true` 仅返回冲正订单，`false` 排除冲正订单，不传则不过滤 |
| startAt | datetime | 创建时间起（ISO 8601） |
| endAt | datetime | 创建时间止（ISO 8601） |
| finishedStartAt | datetime | 完成时间起（`finished_at`，ISO 8601） |
| finishedEndAt | datetime | 完成时间止（`finished_at`，ISO 8601） |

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
  "singleFee": 0.00,
  "channelSingleFee": 1.00,
  "cost": 1.50,
  "agentRate": 0.002,
  "agentCommission": 1.00,
  "income": 0.00,
  "bankName": "工商银行",
  "accountName": "张三",
  "accountNo": "6222880012341234",
  "supplierOrderNo": "SUP20260101000001",
  "parentOrderNo": null,
  "status": "success",
  "statusName": "代付成功",
  "notifyStatus": "success",
  "notifyStatusName": "已通知",
  "isTest": 0,
  "isReversed": false,
  "failReason": null,
  "callbackAt": "2026-03-20T15:31:00",
  "forwardedAt": "2026-03-20T15:30:05",
  "finishedAt": "2026-03-20T15:31:00",
  "createdAt": "2026-03-20T15:30:00",
  "updatedAt": "2026-03-20T15:31:00"
}
```

> **列表不返回** `requestPayload` / `callbackPayload` 原始报文字段，请调用详情接口（3.9）获取。
>
> `parentOrderNo` 不为 null 时，该行为拆单子单，前端可据此折叠展示或标记"子单"标签。

费用字段含义同代收订单，参见上方说明。

> **status 枚举值**
>
> **status 枚举值**（`statusName` 为后端返回的中文标签，前端应优先使用）
>
> | 值 | `statusName` | 含义 | 是否终态 | 推荐标签颜色 |
> |----|------|------|----------| ---- |
> | `created` | 已创建 | 待运营手动选路（尚未提交三方） | 否 | 灰 |
> | `waiting_callback` | 等待回调 | 已提交三方，等待三方回调 | 否 | 蓝 |
> | `forward_failed` | 转发失败-待处置 | 三方回调失败，待运营处置 | 否 | 橙 |
> | `matched` | 已撮合-待放款 | **收银台撮合单**：已被锁定用于撮合，等待用户转账核实后放款 | 否 | 紫 |
> | `success` | 代付成功 | 代付成功 | ✅ | 绿 |
> | `failed` | 代付失败 | 代付失败 | ✅ | 红 |
> | `reversed` | 已冲正 | 成功后发现打款未到账，运营冲正退款 | ✅ | 红 |
> | `split` | 已拆单 | 父单被拆为多笔子单，商户通知等所有子单终态后统一触发 | ✅ | 灰 |
> | `cancelled` | 已取消 | 已取消 | ✅ | 灰 |
> | `expired` | 已过期 | 等待超时，系统自动过期 | ✅ | 灰 |
>
> ⚠️ `matched` 是收银台撮合流程专属状态，普通代付订单不会进入该状态。  
> 前端标签组件需确保已包含 `matched` 状态的文字与颜色定义，否则会显示原始英文 code。
>
> **非终态处置入口**：
> - `created`（已创建，未提交三方）：运营可**手动转发**（见 3.11）、**驳回**（见 3.13.1）或**拆单**（见 3.15）。
> - `waiting_callback`（已转发三方，等待回调）：若三方已处理但回调未到导致卡单，运营可**强制标记成功**或**强制标记失败**（见 3.12～3.13）。
> - `forward_failed`：三方明确通知失败，运营可**再次转发**、**强制标记成功**、**强制标记失败**或**拆单**（见 3.10～3.13、3.15）。
> - `matched`：通过收银台审核接口处理（见 §7.5 审核通过 / §7.6 审核驳回），不走普通转发/标记流程。
>
> **子单说明**：通过 `parentOrderNo` 字段判断该订单是否为子单。子单**只和三方交互**（接收三方回调、由运营转发给三方、运营手动确认三方结果），**不与商户有任何交互**。商户通知由父单统一负责：父单所有子单终态后，运营在父单上手动标记成功/失败，触发商户回调。子单**不允许**再次拆单。

### 3.9 代付订单详情
`GET /api/withdraw/orders/{platformOrderNo}`  
**权限**：`withdraw.order.view`

返回单笔代付订单的完整信息，在列表字段基础上**额外包含** `requestPayload` 和 `callbackPayload`。代付订单额外包含银行卡相关字段（`bankName` / `accountName` / `accountNo`）。

**响应示例**：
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
  "singleFee": 0.00,
  "channelSingleFee": 1.00,
  "cost": 1.50,
  "agentRate": 0.002,
  "agentCommission": 1.00,
  "income": 0.00,
  "bankName": "工商银行",
  "accountName": "张三",
  "accountNo": "6222880012341234",
  "supplierOrderNo": null,
  "parentOrderNo": null,
  "status": "forward_failed",
  "statusName": "转发失败-待处置",
  "notifyStatus": "pending",
  "notifyStatusName": "待通知",
  "isTest": 0,
  "isReversed": false,
  "requestPayload": "{\"amount\":50000,...}",
  "callbackPayload": "{\"status\":\"FAILED\",...}",
  "failReason": "账户余额不足",
  "remark": "运营备注内容",
  "callbackAt": "2026-03-20T15:31:00",
  "forwardedAt": "2026-03-20T15:30:05",
  "finishedAt": "2026-03-20T15:31:00",
  "createdAt": "2026-03-20T15:30:00",
  "updatedAt": "2026-03-20T15:31:00"
}
```

> `requestPayload` / `callbackPayload` 仅详情接口返回，列表不返回。

**关键字段说明**：

| 字段 | 类型 | 说明 |
|------|------|------|
| `parentOrderNo` | string \| null | 父单平台订单号。**不为 null 时表示该订单是拆单子单**；为 null 时为普通单或拆单父单（可通过 `status == "split"` 区分父单） |
| `splitSummary` | object \| null | **拆单聚合摘要，仅 `status=split` 的父单有值**（子单和普通订单为 null），见下表 |
| `supplierOrderNo` | string \| null | 三方供应商订单号，提交三方后由三方返回写入 |
| `forwardedAt` | datetime \| null | 最近一次提交三方的时间，未提交过则为 null |
| `finishedAt` | datetime \| null | 订单进入终态（success/failed/expired/cancelled/reversed/split）的时间，未终态则为 null |
| `callbackAt` | datetime \| null | 最近一次三方回调或运营手动标记操作的时间 |
| `notifyStatus` | string | 商户通知状态：`pending`（待通知）、`success`（已通知成功）、`failed`（通知失败） |

> **子单的 notifyStatus**：子单本身的 `notifyStatus` 始终为 `pending`（子单不通知商户）；商户通知通过父单触发，查询父单的 `notifyStatus` 可了解通知结果。

**`splitSummary` 字段说明**（仅 `status=split` 的父单有值）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `total` | int | 子单总数 |
| `success` | int | 已成功的子单数（`status=success`） |
| `failed` | int | 已失败的子单数（`status ∈ {failed, expired, cancelled, reversed}`） |
| `pending` | int | 进行中的子单数（`created / waiting_callback / forward_failed / matched` 等非终态） |
| `display` | string | 聚合状态文案（见下表） |

**`display` 取值规则**：

| 条件 | display |
|------|---------|
| 全部子单成功 | `成功` |
| 有成功 + 无失败 + 有进行中 | `部分成功` |
| 全部子单失败（终态非成功） | `失败` |
| 无成功 + 有失败 + 有进行中 | `部分失败` |
| 有成功 + 有失败（无论是否有进行中） | `成功-失败` |
| 全部子单进行中（无任何终态） | `进行中` |

> `display` 仅用于前端展示，不存储在数据库，随子单状态实时计算。父单的 `status` 始终为 `split`，不随子单状态变化。

### 3.9.1 更新代付订单备注
`PUT /api/withdraw/orders/{platformOrderNo}/remark`  
**权限**：`withdraw.order.manage`

**请求体**：
```json
{ "remark": "备注内容" }
```

> 此接口为列表/详情页独立"备注"按钮专用。`remark` 传 `null` 时清空备注。

### 3.10 查询可用转发通道（代付）

`GET /api/withdraw/orders/{platformOrderNo}/available-channels`  
**权限**：`withdraw.order.view`

返回该订单可用的所有**已启用**代付通道列表，供运营在转发前选择目标通道。

- 若订单已指定产品（），仅返回绑定了该产品的通道。
- 若订单未指定产品（，商户下单时未填），返回租户下**全部启用**的代付通道，由运营自由选路。

**响应字段**：与代收侧相同（见 3.3），代付通道的 `singleFee` 通常有值（单笔固定费用）。

**响应示例**：
```json
[
  { "id": 4, "channelName": "代付通道A", "supplierId": 1, "supplierName": "三方A", "rate": 0.002, "singleFee": 1.00, "supplierBalance": 80000.00 },
  { "id": 6, "channelName": "代付通道B", "supplierId": 2, "supplierName": "三方B", "rate": 0.003, "singleFee": null, "supplierBalance": 5000.00 }
]
```

### 3.11 手动转发代付订单

`POST /api/withdraw/orders/{platformOrderNo}/forward`  
**权限**：`withdraw.order.forward`  
**查询参数**：`expectedStatus`（可选，强烈建议传当前页面显示的 `status`，见 3.0）  
**适用状态**：
- `created`：订单已建单但尚未提交三方（无产品 / 无匹配通道 / 自动转发关闭），运营手动选路首次提交。
- `forward_failed`：三方明确通知该订单失败后，运营重新选通道重试。

**请求体**：
```json
{ "channelId": 4 }
```

> ⚠️ **转发按钮显示条件（二选一满足即显示）**：
> 1. `status == "created"`：订单待运营手动选路，首次提交给三方。
> 2. `status == "forward_failed"`：三方明确通知该订单失败，运营重新选通道重试。
>
> 历史兼容：`status == "waiting_callback"` 且 `channelId == null` 的旧数据同样可转发。

无产品订单转发时，系统将根据所选通道绑定的产品自动计算费率，并**补扣手续费**（下单时仅预扣本金）。

**成功后状态**：`waiting_callback`。

**常见错误**：

| HTTP | message 示例 | 说明 / 前端处理 |
|---|---|---|
| 409 | `代付下单失败：{三方返回原因}` | 三方拒单，订单仍为 `forward_failed`，可换通道重试 |
| 409 | `三方出款请求已提交成功，但订单状态更新失败，请勿重复转发。请联系管理员核实出款结果后处理。` | **三方已受理出款**，但本地状态未更新，订单页面仍显示 `forward_failed`/`created`。前端须醒目弹窗展示，**禁止自动重试**；运营不得再次转发，应由管理员核实后标记成功/失败 |
| 409 | `操作冲突：三方出款请求已提交，但订单状态已被其他操作修改……` | 三方已受理，但同时有人改了订单状态，处理方式同上 |

> 三方受理之后的辅助步骤（重置超时任务、写操作日志）失败时，接口仍返回 `200`，订单正常进入 `waiting_callback`，后端记录 ERROR 日志供排查。

### 3.12 强制标记代付订单成功

`POST /api/withdraw/orders/{platformOrderNo}/mark-success`  
**权限**：`withdraw.order.mark_success`  
**查询参数**：`expectedStatus`（可选，强烈建议传当前页面显示的 `status`，见 3.0）  
**适用状态**：`waiting_callback` / `forward_failed`

**使用场景**：
- `waiting_callback`：订单已转发三方，三方实际已打款但回调未到，导致卡单。
- `forward_failed`：三方通知失败，但运营核实确认实际已打款到账。

后端执行：
- 写账本 + 代理佣金 + 供应商账本
- 异步通知商户成功（商户余额已在下单时预扣，此处**不再重复扣款**）

> ⚠️ 操作不可逆，订单进入终态 `success`。

**前端按钮显示条件**（额外要求 `parentOrderNo == null` 时通知商户；子单仅更新状态不通知）：
`(status == "waiting_callback" || status == "forward_failed") && parentOrderNo == null`

> 子单（`parentOrderNo != null`）同样可以执行此操作更新状态，但不会触发商户回调，商户通知由父单统一负责。

响应 `200` 无响应体。

### 3.13 强制标记代付订单失败

`POST /api/withdraw/orders/{platformOrderNo}/mark-failed`  
**权限**：`withdraw.order.mark_failed`  
**查询参数**：`expectedStatus`（可选，强烈建议传当前页面显示的 `status`，见 3.0）  
**适用状态**：`waiting_callback` / `forward_failed`

**使用场景**：
- `waiting_callback`：订单已转发三方，三方实际已拒绝出款但回调未到，导致卡单。
- `forward_failed`：三方通知失败，运营确认无法继续处理，需关闭此单。

后端执行：
- 写失败原因（`fail_reason = "operator_mark_failed: {reason}"`）
- 退还商户余额（金额 + 手续费）
- 写失败账本
- 异步通知商户失败
- 向商户绑定 TG 群发送「代付订单失败通知」

**请求体**：

```json
{ "reason": "支付中断，多次打款失败" }
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `reason` | string | ✅ | 失败原因，写入订单 `failReason` 并记录操作日志 |

> ⚠️ 操作不可逆，订单进入终态 `failed`。商户余额将退还。

**前端按钮显示条件**：`(status == "created" || status == "waiting_callback" || status == "forward_failed") && parentOrderNo == null`

> 子单（`parentOrderNo != null`）同样可以执行此操作更新状态和退余额，但不会触发商户回调。

**常见错误**：

| HTTP 状态 | message |
|---|---|
| 400 | `失败原因不能为空` |
| 400 | `只有 created、waiting_callback 或 forward_failed 状态的订单才能强制标记失败` |
| 409 | `订单状态已变更为「…」，请刷新页面查看最新状态后再操作` | `expectedStatus` 与 DB 当前状态不一致 |

响应 `200` 无响应体。

### 3.13.1 驳回代付订单（转发前）

`POST /api/withdraw/orders/{platformOrderNo}/reject`  
**权限**：`withdraw.order.reject`  
**查询参数**：`expectedStatus`（可选，强烈建议传当前页面显示的 `status`，见 3.0）  
**适用状态**：`created`（尚未提交三方）/ `forward_failed`

适用场景：商户提单后，运营发现订单不合规、通道暂不可用等，在转发出款前主动拒单。  
与"手动标记失败"的区别：本操作针对**从未转发过通道**的 `created` 订单，更早介入处置。

**请求体**：

```json
{ "reason": "收款方信息不符，请核实后重新提单" }
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `reason` | string | ✅ | 驳回原因，会写入订单 `failReason` 并记录操作日志 |

后端执行：
1. 校验状态为 `created`（未提交三方）或 `forward_failed`
2. 订单状态 → `failed`（终态），`fail_reason = "operator_reject: {reason}"`
3. 退还商户余额（金额 + 手续费）
4. 写账本
5. 异步通知商户失败
6. 移除自动撤单延迟任务

> ⚠️ 操作不可逆，订单进入终态 `failed`。

**前端按钮显示条件**：`status == "created" || status == "forward_failed"`

**常见错误**：

| HTTP 状态 | message |
|---|---|
| 400 | `驳回原因不能为空` |
| 400 | `只有「待受理」或「转发失败」状态的订单才能驳回` |
| 400 | `订单已转发出款，无法驳回；如需处置请使用手动标记失败` |
| 409 | `并发冲突：订单状态已被修改，请刷新后重试` |

响应 `200` 无响应体。

### 3.14 代付订单冲正

`POST /api/withdraw/orders/{platformOrderNo}/reverse`  
**权限**：`withdraw.order.reverse`  
**查询参数**：`expectedStatus`（可选，强烈建议传当前页面显示的 `status`，见 3.0）  
**适用状态**：`success`

三方回调已成功，但实际打款未到账时，运营执行冲正操作。后端执行：

1. 订单状态：`success` → `reversed`（终态）
2. 退还商户余额：本金 + 手续费（流水类型：`withdraw_reverse` 代付冲正退款）
3. 扣回代理佣金（如有代理）：从代理余额中扣除（流水类型：`agent_commission_reverse` 代理佣金冲回）
4. 向商户绑定 TG 群发送「代付订单冲正通知」

> ⚠️ 操作不可逆，订单进入终态 `reversed`。请在确认打款未到账后再执行。

**冲正按钮显示条件**：`status == "success"`

响应 `200` 无响应体（无需请求体）。

### 3.15 代付订单补偿退款

`POST /api/withdraw/orders/{platformOrderNo}/compensate-refund`  
**权限**：`withdraw.order.compensate_refund`  
**查询参数**：`expectedStatus`（可选，强烈建议传当前页面显示的 `status`，见 3.0）  
**适用状态**：`failed` / `cancelled` / `reversed`

#### 使用场景

服务器在重启部署过程中被强制 kill，恰好 kill 到「状态已更新为 failed 但余额退款 SQL 尚未执行」的中间状态，导致订单已终态却缺少对应的退款账本记录，商户余额少退。

运营确认以下两点后再操作：
1. 订单确实处于终态（`failed` / `cancelled` / `reversed`）
2. 在账本流水中搜索该订单号，**没有**对应的 `代付退款` 条目

#### 幂等保护

接口调用前会检查 `ledger_transaction` 表中是否已存在 `biz_type = 'withdraw_refund'` 且 `biz_ref = {platformOrderNo}` 的记录：
- **已存在** → 返回 `409 ALREADY_REFUNDED`，不执行补偿，防止双补
- **不存在** → 幂等执行补退（余额 + 退款账本）

#### 执行结果

1. 商户余额增加：本金 + 手续费（流水类型：`withdraw_refund` 代付退款）
2. 写入操作日志

**无请求体**，响应 `200` 无响应体。

**补偿退款按钮显示条件**（前端建议隐藏，仅在账本核查确认缺失退款后手动开启）：
```
status in ["failed", "cancelled", "reversed"]
// 且运营核实账本无 withdraw_refund 记录后才操作
```

> ⚠️ 操作前务必在账本流水页面搜索该订单号确认退款条目缺失，否则可能造成双重退款。
> 正常情况下前端**不需要展示此按钮**；只在运营排查脏数据时才使用。

---

### 3.16 代付订单拆单

`POST /api/withdraw/orders/{platformOrderNo}/split`  
**权限**：`withdraw.order.split`  
**查询参数**：`expectedStatus`（可选，强烈建议传当前页面显示的 `status`，见 3.0）  
**适用状态**：`forward_failed` 或 `waiting_callback`（`productId` 为 null）  
**限制**：**子单不允许再次拆单**（`parentOrderNo` 不为 null 的订单调用此接口会返回 400）

将大金额代付订单拆分为多笔小金额子单，分别向三方下单。

**请求体**：

```json
{
  "splits": [
    { "amount": 5000.00, "channelId": 1 },
    { "amount": 3000.00, "channelId": 2 },
    { "amount": 2000.00, "channelId": 1 }
  ]
}
```

**约束**：
- `splits` 至少 2 笔
- 所有 `amount` 之和必须精确等于父单金额（`parent.amount`）
- 每笔 `amount > 0`，`channelId` 不能为空
- 每个 `channelId` 对应的通道必须：启用、属于当前租户、已绑定产品

**余额逻辑**：
| 父单状态 | 说明 |
|---------|------|
| `forward_failed`（已预扣本金+手续费） | 子单不重复扣款，费率仅记账 |
| `waiting_callback + 无产品`（仅预扣本金） | 拆单时按各子单通道费率额外扣手续费 |

**执行结果**：
1. 父单状态：`forward_failed` / `waiting_callback` → `split`（终态）
2. 按 `splits` 列表创建子单，每笔子单 `parentOrderNo` = 父单平台订单号
3. 逐笔提交三方下单；单笔失败仅将该子单置为 `forward_failed`，不影响其他子单
4. **子单只和三方有交互，不通知商户**

**子单与三方的交互方式**：

| 子单操作 | 交互方向 | 说明 |
|---------|---------|------|
| 三方回调（callback） | 三方 → 我方 | 三方主动通知子单处理结果 |
| 转发（forward） | 我方 → 三方 | 运营手动将子单提交给三方 |
| 标记成功/失败（mark-success/failed） | 运营确认三方结果 | 三方未回调时运营依据线下沟通手动确认三方结果 |

以上任何子单操作均**不触发商户通知**。

**商户通知规则**（父单统一触发，运营手动操作，非自动）：

| 阶段 | 说明 |
|------|------|
| 子单处理中 | 无论子单状态如何变化，系统均**不通知商户** |
| 所有子单终态后 | 运营在**父单**上操作「标记成功」或「标记失败」，手动决定并触发商户通知 |
| 通知失败时 | 父单 `notifyStatus != success` → 可点击「回调重推」重试 |

- 父单 `split` 状态本身不变，`notifyStatus` 在运营标记后更新
- 子单结果混合（如2成功1失败）时，运营根据实际情况自行决定标记哪种结果

> **前端展示建议**：
> - 订单列表中，父单行可折叠展示子单列表（通过查询 `parentOrderNo` 过滤）
> - 子单行：显示「转发」按钮（forward_failed 时）；**不显示** 「拆单」、「标记成功/失败」（这两个是父单专属），也不显示商户通知相关按钮
> - 父单 `split` 状态下：当**所有子单均已终态**时，显示「标记成功」和「标记失败」两个按钮（触发商户通知）
> - 父单 `split` 且 `notifyStatus == "pending"` → 显示「标记成功」「标记失败」（仅一次，触发后隐藏）
> - 父单 `split` 且 `notifyStatus != "success"` 且 `notifyStatus != "pending"` → 显示「回调重推」按钮

**拆单按钮显示条件**（额外要求 `parentOrderNo == null`）：

```
parentOrderNo == null &&
((status == "created" && productId == null) || status == "forward_failed")
```

> 历史兼容：`status == "waiting_callback" && productId == null` 的旧数据同样可拆单。

> ⚠️ 父单一旦拆单（`split`）即为终态，不可再转发/标记成功/标记失败/冲正。

响应 `200` 无响应体。

---

### 3.16 拆单父单标记成功

`POST /api/withdraw/orders/{platformOrderNo}/split-mark-success`  
**权限**：`withdraw.order.split_mark_success`  
**适用状态**：`split`（父单）且所有子单已全部终态  

运营确认子单处理结果后，手动触发父单商户通知（success）。父单 `status` 保持 `split` 不变。

**执行效果**：
- 同步将**所有子单** `notifyStatus` 更新为 `success`（跟随父单，仅用于展示）
- 同步将父单 `notifyStatus` 预设为 `success`（防止重复标记；异步通知完成后会覆盖为实际结果）
- 触发父单商户异步回调

**此接口只能调用一次**，调用后父单 `notifyStatus` 不再为 `pending`，按钮自动隐藏。

**显示按钮条件**：
```
status == "split"
  && parentOrderNo == null
  && allChildrenTerminal == true
  && notifyStatus == "pending"   ← 已触发过通知后隐藏（避免重复标记）
```

> `allChildrenTerminal` 由前端通过查询 `GET /api/withdraw/orders?parentOrderNo={no}` 判断所有子单是否为终态。

响应 `200` 无响应体。

---

### 3.17 拆单父单标记失败

`POST /api/withdraw/orders/{platformOrderNo}/split-mark-failed`  
**权限**：`withdraw.order.split_mark_failed`  
**适用状态**：`split`（父单）且所有子单已全部终态  

运营确认子单处理结果后，手动触发父单商户通知（failed）。父单 `status` 保持 `split` 不变。

**执行效果**与 3.16 相同（所有子单 `notifyStatus` 更新为 `failed`，父单预设为 `failed`）。同样只能调用一次。

响应 `200` 无响应体。

---

### 3.18 手动重推代付回调

`POST /api/withdraw/orders/{platformOrderNo}/notify-retry`  
**权限**：`withdraw.order.notify_retry`

与 3.7 语义相同，适用于代付订单（含拆单父单）。响应 `200` 无响应体。

**拆单父单的重推逻辑**：重推时系统从子单终态重新推断通知结果（全部 success → success，否则 failed），无需运营再次指定。

**按钮显示条件**：

| 订单类型 | 显示条件 |
|----------|----------|
| 普通代付订单 | `status` 是终态（`success`/`failed`/`expired`/`cancelled`/`reversed`）**且** `notifyStatus != "success"` |
| 拆单**子单** | ❌ 永不显示（子单不通知商户） |
| 拆单**父单** | `status == "split"` **且** `notifyStatus != "pending"`（即已触发过标记）**且** `notifyStatus != "success"` |

> `waiting_callback` / `forward_failed` / `split`（父单 notifyStatus 为 pending）等非终态或尚未标记的订单**不显示**「回调重推」按钮。

最终结果可通过 `GET /api/log/merchant-api-logs?apiType=withdraw_notify` 确认。

---

### 3.19 催驳回

`POST /api/withdraw/orders/{platformOrderNo}/urge-reject`  
**权限**：`withdraw.order.urge_reject`

机器人向该订单对应的通道群发送「**平台单号 驳回**」消息，催促通道客服在其系统中处理驳回。

**前提条件（任意不满足均返回 400）**：

| 条件 | 说明 |
|------|------|
| 订单状态 | 必须为 `waiting_callback`（其他状态无需催驳回） |
| 通道供应商 | `supplierId` 不能为空 |
| 机器人已启用 | `app.telegram.enabled=true`，否则返回 500 |

响应 `200` 无响应体。

**常见错误**（HTTP 400，`message` 示例）：

| 场景 | message 示例 |
|------|-------------|
| 订单已成功 | `订单【DF2026...】已出款成功，无需催驳回` |
| 订单已失败 | `订单【DF2026...】已失败，无需催驳回` |
| 订单已撤销/过期/冲正 | `订单【DF2026...】已撤销，无需催驳回` 等 |
| 转发失败待处置 | `订单【DF2026...】处于转发失败待处置，请先转发或标记后再操作` |
| 尚未提交通道 | `订单【DF2026...】尚未提交通道，无法催驳回` |

> 接口会**实时查询**订单当前状态；列表页展示为待回调、但点击时状态已变更（如三方已回调成功/失败），将返回上表对应提示，不会发送催驳回消息。

**按钮显示条件**：`status == "waiting_callback"` 且 `supplierId != null` 时显示「催驳回」按钮。

> 与商户群发起驳回（见 §12.0.1）的区别：催驳回由租户运营主动触发；两条链路给通道群的驳回消息都使用**平台单号**。

---

### 3.20 催加急

`POST /api/withdraw/orders/{platformOrderNo}/urge-urgent`  
**权限**：`withdraw.order.urge_urgent`

机器人向该订单对应的通道群发送「**平台单号 加急**」消息，催促通道客服优先处理该笔出款。

**前提条件（任意不满足均返回 400）**：

| 条件 | 说明 |
|------|------|
| 订单状态 | 必须为 `waiting_callback`（其他状态无需催加急） |
| 通道供应商 | `supplierId` 不能为空 |
| 机器人已启用 | `app.telegram.enabled=true`，否则返回 500 |

响应 `200` 无响应体。

**常见错误**（HTTP 400，`message` 示例）：

| 场景 | message 示例 |
|------|-------------|
| 订单已成功 | `订单【DF2026...】已出款成功，无需催加急` |
| 订单已失败 | `订单【DF2026...】已失败，无需催加急` |
| 订单已撤销/过期/冲正 | `订单【DF2026...】已撤销，无需催加急` 等 |
| 转发失败待处置 | `订单【DF2026...】转发失败，请先重新转发三方再催加急` |
| 尚未提交通道 | `该订单尚未分配通道供应商，无法发送催加急消息` |

> 接口会**实时查询**订单当前状态；列表页展示为待回调、但点击时状态已变更，将返回上表对应提示，不会发送催加急消息。

**按钮显示条件**：`status == "waiting_callback"` 且 `supplierId != null` 时显示「催加急」按钮（与催驳回按钮并列）。

---

### 3.21 查看代付订单操作记录

`GET /api/withdraw/orders/{platformOrderNo}/op-logs`  
**权限**：`withdraw.order.op_log`

查询指定代付订单上的所有运营操作流水，按操作时间倒序返回（最多 200 条）。

**响应字段**与代收 §3.8 完全相同，含以下关键字段：

| 字段 | 类型 | 说明 |
|---|---|---|
| `userTypeName` | string | **用户类型中文名**，直接用于「用户类型」列展示（如"商户API"、"系统"、"管理员"） |
| `bizTypeName` | string | **业务类型中文名**，直接用于「业务操作」列展示（如"自动转发代付订单"、"手动转发代付订单"） |
| `bizDescription` | string | **操作描述（含通道名/失败原因），可直接在「备注」列展示** |
| `channelName` | string \| null | 转发目标通道名称，仅手动转发操作有值 |
| `supplierName` | string \| null | 转发目标供应商名称，仅手动转发操作有值 |
| `failReason` | string \| null | 失败原因，标记失败或转发失败时有值 |

> ✅ **推荐展示方式**：前端直接将 `bizDescription` 作为「备注」列内容展示，后端已将通道名、失败原因等拼入该字段（示例见下表）。

**`bizType` 与 `bizDescription` 示例**：

| `bizType` | `opStatus` | `bizDescription` 示例 |
|---|---|---|
| `withdraw.order.auto_forward` | `success` | 转三方通道出款，通道名：众赢代付 |
| `withdraw.order.manual_forward` | `success` | 转三方通道出款，通道名：欧易转卡 |
| `withdraw.order.manual_forward` | `fail` | 转三方通道出款失败，通道名：欧易转卡，原因：xxx |
| `withdraw.order.channel_callback` | `success` | 众赢代付 回调出款成功 |
| `withdraw.order.channel_callback` | `fail` | 众赢代付 回调出款失败，原因：支付中断 |
| `withdraw.order.update_remark` | `success` | 设置订单备注：商户要求取消 |
| `withdraw.order.mark_failed` | `success` | 手动标记代付失败，原因：三方未出款 |
| `withdraw.order.mark_success` | `success` | （英文静态描述，结合 `bizTypeName` 展示） |
| `withdraw.order.reject` | `success` | （英文静态描述，结合 `bizTypeName` 展示） |

**按钮显示条件**：有 `withdraw.order.op_log` 权限时显示「操作记录」入口（任何状态均可查询）。

> 子单（`parentOrderNo != null`）的操作记录同样可通过此接口查询，子单上的操作（转发、标记成功/失败等）都会落库到 `op_log`。

---

### 3.X 导出代付订单 Excel

`GET /api/withdraw/orders/export`  
**权限**：`withdraw.order.export`

查询参数与代付订单列表完全相同（包含 `finishedStartAt` / `finishedEndAt` 完成时间范围），**不需要** `pageNumber` / `pageSize`（忽略）。最多导出 **50000 条**，按 `created_at` 倒序。

响应格式同上，文件名：`代付订单.xlsx`。

**导出列说明**：

| 列名 | 说明 |
|---|---|
| 平台订单号 | |
| 商户订单号 | |
| 商户名称 | |
| 产品名称 | |
| 供应商 | |
| 通道 | |
| 收款银行 | |
| 收款账户名 | |
| 收款账号 | 原始完整账号（后台视角，不脱敏） |
| 金额（元） | |
| 商户费率 | |
| 商户手续费（元） | |
| 通道成本（元） | |
| 代理佣金（元） | |
| 平台净收益（元） | |
| 三方订单号 | |
| 主单号 | 子单专用，父单为空 |
| 订单状态 | 中文名称 |
| 回调状态 | 中文名称 |
| 测试单 | 是 / 否 |
| 失败原因 | |
| 转发时间 | `yyyy-MM-dd HH:mm:ss` |
| 完成时间 | `yyyy-MM-dd HH:mm:ss` |
| 创建时间 | `yyyy-MM-dd HH:mm:ss` |

**按钮显示条件**：有 `withdraw.order.export` 权限时在代付订单列表顶部显示「导出 Excel」按钮（任何筛选条件下均可使用）。

---

## 7. 收银台撮合（Cashier Match）

> 本章节同时面向两类读者：
> - **运营后台前端**：§7.5 审核接口
> - **收银台 H5 开发者**：§7.4 公开接口 + §7.7 H5 页面开发规范
>
> 收银台 H5 可以与管理后台放在同一前端项目里（新增 `/cashier/:token` 公开路由即可），也可单独部署。`cashier.base_url` 配置其域名根路径。

### 7.1 功能说明

收银台撮合是一套 **四方资金撮合** 流程：

1. **商户**调用 `POST /open/pay/createOrder`（传收银台产品编码 `productId`）获取平台订单号与收银台链接（`payData`），提供给付款用户。
2. **付款用户** 在 H5 收银台页面填写真实姓名，系统自动尝试将代收订单与未转发的代付订单撮合。
3. 撮合成功 → 展示代付收款方银行卡信息，用户线下转账后上传凭证图片。
4. 运营审核凭证：**通过** → 代收+代付订单同时成功；**驳回** → 代收失败，代付单恢复可撮合。
5. 超时未上传凭证 → 代收单过期，代付单解锁。

### 7.2 撮合四步算法

| 步骤 | 查询范围 | 条件 |
|------|----------|------|
| 1 | 本租户 | 金额完全相等，状态 created/forward_failed |
| 2 | 共享租户（开启 `withdraw.order.share_enabled`）| 同上 |
| 3 | 本租户拆单 | 代付金额为 [2x, 3x]，商户+租户均开启拆单开关 |
| 4 | 共享租户拆单 | 同上（跨租户） |
| 未命中 | 进入等待窗口 | 不立刻转三方；窗口内每秒重试上述 4 步，到期仍未命中再转三方 |

**新用户判定**：当前租户下无 `userName + realName` 的历史成功代收单 → 视为新用户 → 直接转三方，不参与撮合（也不进入等待窗口）。

**老用户未命中**：不立刻转三方，进入 `waiting_match` 等待窗口（`cashier.forward_wait_seconds`，默认 15 秒），窗口内每次 `GET /{token}` 重试 4 步撮合；到期仍未命中才转三方。

**等待到期后转三方失败**：若转三方抛错（无可用通道、商户/产品停用、三方拒单等）或三方受理但未返回支付链接，session 置为 `failed`（终态），此后 GET 一律返回 `phase=failed`，**不会再每秒重复向三方下单**；商户查单返回 `state=3`。

### 7.3 商户开放 API：收银台下单

```
POST /open/pay/createOrder   （传收银台产品编码 productId）
```

与代收统一下单为同一接口，需要商户签名（MD5）。原 `POST /open/pay/cashier` 已移除。
无需额外开通：商户「下单功能」开启 + 租户已配置 `domain` 即可直接使用。

**请求体**（字段与代收统一下单完全一致，`productId` **必填**且须为收银台产品，无 `payMode` 参数）

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| mchNo | string | ✅ | 商户号 |
| mchOrderNo | string | ✅ | 商户自定义订单号（幂等键） |
| amount | long | ✅ | 支付金额，单位：**分**，必须 > 0 |
| notifyUrl | string | ✅ | 异步回调地址，须以 http:// 或 https:// 开头 |
| productId | string | ✅ | **收银台产品编码**（运营在产品后台将 `pay_mode` 配置为 `cashier` 的产品） |
| userId | string | ✅ | 付款方唯一标识（不变 ID，不对外展示），落库为 `cashier_session.user_name` |
| clientIp | string | | 付款方 IP（不传取请求来源 IP） |
| extParam | string | | 商户透传字段，回调原样返回 |
| reqTime | long | ✅ | 13 位时间戳 |
| sign | string | ✅ | MD5 签名 |

**处理逻辑**

- 写入 `cashier_session`（status=pending），同时**预生成代收平台订单号**写入 `cashier_session.pay_order_no` 并返回商户；
  会员 start 时，无论撮合成功还是转发，均以该单号创建 `pay_order`。
- 同 `mchOrderNo` 重复提交：返回已有 session 的单号与链接（幂等）。
- 同 `userId` 存在活跃 session：返回该 session 的单号与链接（`mchOrderNo` 可能与本次不同）。
- 该 `mchOrderNo` 已用于普通代收：返回「商户订单号已存在，请勿重复提交」；反之普通代收使用已被收银台占用的 `mchOrderNo` 也会报同样错误。
- 查单 `POST /open/pay/query`：`pay_order` 不存在时回退查 `cashier_session`（按 `pay_order_no` 或 `merchant_order_no`），未过期 `state=1`，已过期或等待到期后转三方失败（session `failed`）`state=3`。

**响应**（与代收统一下单格式相同）

```json
{
  "code": 0,
  "msg": "SUCCESS",
  "data": {
    "payOrderId": "DS20261026000001",
    "mchOrderNo": "ORDER123",
    "payDataType": "payUrl",
    "payData": "https://pay.example.com/cashier/abc123xyz",
    "orderState": 1
  }
}
```

错误时 `code=9999`，`data=null`。常见 `msg`：`缺少 productId 参数`、`产品不存在或已停用`、`收银台模式缺少 userId 参数`、`商户下单功能已停用`、`收银台域名未配置，请联系管理员`、`商户订单号已存在，请勿重复提交`。

### 7.4 公开 API（付款 H5 页面调用，无需登录）

**路径前缀**：`/api/public/cashier/{token}`

#### GET /{token} - 获取当前阶段

轮询接口，付款页面定期调用以刷新 UI 状态。

**响应字段（JSON Object）**

| 字段 | 类型 | 含义 |
|------|------|------|
| `token` | string | 会话 token |
| `mchOrderNo` | string | 商户订单号 |
| `amount` | number | 支付金额（**元**，BigDecimal） |
| `expireAt` | string | **当前阶段的过期时间**（ISO-8601，东八区），GET 与 `POST /start` 均返回，前端统一用此字段做倒计时：`input_name`/`waiting_match` = 链接有效期（`cashier.session_expire_minutes`，从商户下单起算）；`matched` / `iframe` / `pay_link` = **订单过期时间**（统一取 `cashier.match_timeout_minutes`：撮合从撮合成功起算，转三方从向支付平台下单成功起算） |
| `serverNow` | string | **服务端当前时间**（ISO-8601，东八区）。前端倒计时用 `expireAt`/`matchWaitUntil` 与该字段的差值，避免 Safari 等浏览器本地时钟不准导致剩余时间偏短或直接不显示 |
| `phase` | string | 当前阶段（见下表） |
| `knownRealName` | string | 历史已知姓名（**仅 phase=input_name 且该用户曾输入过真实姓名时有值，无论历史订单是否成功**，见下方说明） |
| `pendingOrder` | object | **仅 phase=input_name 且该用户在同一商户下已有未完成订单时有值**；字段见下表。前端收到时弹出"您有一笔未完成订单"提示弹窗 |
| `matchWaitUntil` | string | 延迟转三方截止时间 ISO 8601（**仅 phase=waiting_match 时有值**） |
| `bankName` | string | 收款行（**仅 phase=matched 时有值**） |
| `accountName` | string | 收款户名（仅 phase=matched） |
| `accountNo` | string | 收款卡号（仅 phase=matched） |
| `matchExpireAt` | string | 仅 `phase=matched` 时有值，与该阶段的 `expireAt` 相同，保留作字段语义对齐 |
| `abnormalRemark` | string | 审核异常说明（**仅 phase=abnormal 时有值**），由审核人员填写，原样展示给付款方 |
| `abnormalAt` | string | 标记异常时间 ISO 8601（**仅 phase=abnormal 时有值**） |
| `transferAmount` | number | 需转账金额（元，仅 phase=matched；拆单时为原金额的一半） |
| `payUrl` | string | 支付链接（**仅 phase=`iframe` 或 `pay_link` 时有值**） |
| `channelType` | string | 通道类型（**仅 phase=`iframe` 或 `pay_link` 时有值**）：`third_party` 或 `native`，见下方说明 |
| `proofUploaded` | boolean | 已废弃，接口不再返回此字段。上传凭证后无论哪种路径均返回 `phase=pending_review`。 |
**`pendingOrder` 对象字段（仅 phase=input_name 时出现）**

| 字段 | 类型 | 含义 |
|------|------|------|
| `token` | string | 未完成订单的收银台 token |
| `amount` | number | 未完成订单金额（元） |

**前端弹窗规范**：
- 弹窗标题：「操作提示」
- 正文：「您有一笔金额为 **{amount}** 的订单尚未完成支付，请先完成或取消后再继续下单。」
- 按钮1（次要）**前往完成**：跳转到 `/cashier/{pendingOrder.token}` 页面
- 按钮2（主要蓝色）**取消订单**：调用 `DELETE /api/public/cashier/{pendingOrder.token}` 取消旧订单，成功后关闭弹窗，用户可继续当前下单流程
- 弹窗不可由用户随意关闭（无×关闭按钮），必须选择其一

> ⚠️ **买币统计（`userStats`）已从 H5 响应移除**。充值次数/近一月/今日/最高/平均金额等数据仅在**运营后台收银台订单列表**（`GET /api/pay/cashier-orders` 的 `payerStats` 字段）中展示，H5 付款页面不展示。

**phase 取值说明**

| phase | 含义 | 前端展示 |
|-------|------|----------|
| `input_name` | 初始，等待用户填写真实姓名 | 输入框 + 提交按钮 |
| `waiting_match` | 未撮合到内部单，等待窗口内重试 | Loading「正在为您匹配收款账户」；**每 1 秒**轮询 GET |
| `matched` | 已撮合，展示收款卡信息 | 卡号 + 上传凭证按钮 |
| `iframe` | 转三方（`channelType=third_party`），以 **iframe** 嵌入 payUrl | 嵌入 iframe，让用户在页面内完成支付 |
| `pay_link` | 转三方（`channelType=native`），展示「立即支付」**跳转按钮** | 蓝色大按钮 → 点击跳转到 payUrl |
| `pending_review` | 凭证已上传，等待审核（撮合 / 转三方两条路径都会进入） | 「凭证已提交，审核中」页 |
| `abnormal` | **待审核，且审核人员标记了异常**；同时返回 `abnormalRemark`（异常说明）、`abnormalAt`（标记时间） | **审核异常页**：醒目展示 `abnormalRemark`；提供"重新上传凭证"按钮（调用上传接口 `POST /{token}/proof`）；上传成功后 phase 变为 `pending_review` |
| `processing` | 处理中（已向支付平台下单，等待结果） | Loading「订单处理中」，**不展示倒计时**，与 `waiting_match` 区分展示 |
| `success` | 支付成功 | 成功页 |
| `failed` | 支付失败（凭证审核驳回、等待窗口到期后下单失败等） | 失败页，停止轮询 |
| `order_expired` | **订单已超时**（撮合后未在 `expireAt` 前完成转账，或转三方后超时未支付） | **订单超时页**，停止轮询 |
| `cancelled` | **用户主动取消**（任何阶段调用 `DELETE /{token}` 成功后） | **已取消页**，停止轮询 |
| `expired` | **链接已过期**（超过链接有效期且尚未生成订单） | 链接过期页，引导重新发起 |

> `failed`、`order_expired`、`cancelled`、`expired` 是四种不同的结束页，前端须分别展示，不能合并。

**`iframe` vs `pay_link` 前端处理差异**

| | `phase=iframe`（三方） | `phase=pay_link`（原生） |
|---|---|---|
| 展示方式 | `<iframe src="{payUrl}">` 嵌入页面内 | 「立即支付」按钮 → `window.open(payUrl)` 或页面跳转 |
| 上传凭证后 | `POST /{token}/proof` → 返回 `{"phase":"pending_review"}`，切换审核等待页 | 同左，`POST /{token}/proof` → 返回 `{"phase":"pending_review"}` |
| 取消订单 | 支持（DELETE /{token}，仅上传前） | 支持（DELETE /{token}，仅上传前） |
| 轮询刷新 | 继续轮询 GET /{token} | 继续轮询 GET /{token} |

#### POST /{token}/start - 启动收银台（接口 A）

用户填写真实姓名后调用，触发撮合。**幂等**：已 started 时若仍在等待窗口则继续撮合，否则返回当前阶段。

**请求体**

```json
{ "realName": "张三" }
```

> **`realName` 可选**：若 GET /{token} 返回了 `knownRealName`，前端可直接用该值提交（无需用户再次输入），即发送 `{"realName":"<knownRealName>"}` 或省略 `realName` 字段（后端会自动补全历史姓名）。  
> 若无历史姓名且 `realName` 为空，则返回 400。

**响应**（与 GET /{token} 相同结构，含当前 phase 及撮合信息）

新用户（无历史成功代收单）仍会**当场向支付平台下单并取回支付链接**。

老用户未撮合到内部代付单时，**不会立刻转三方**，而是返回等待窗口（租户配置 `cashier.forward_wait_seconds`，默认 15 秒）：

```json
{ "phase": "waiting_match", "matchWaitUntil": "2026-11-05T23:20:15" }
```

前端在 `matchWaitUntil` 之前**每 1 秒** `GET /{token}` 重试撮合。窗口内若出现可匹配的代付单，phase 变为 `matched`；到期仍未命中，下一次 GET 才向三方下单并返回 `iframe` / `pay_link`；下单失败或未取到支付链接则返回 `{"phase":"failed"}`（终态，之后 GET / start 均返回 `failed`）。

配置为 `0` 时保持原行为（未命中立刻转三方）。

新用户或等待到期后转三方成功时，响应直接带链接：

```json
{ "phase": "iframe",   "payUrl": "https://...", "channelType": "third_party" }
{ "phase": "pay_link", "payUrl": "https://...", "channelType": "native" }
```

| `phase` | `channelType` | 前端展示 |
|---|---|---|
| `iframe` | `third_party` | 页面内用 iframe 嵌入 `payUrl` |
| `pay_link` | `native` | 展示「立即支付」按钮，点击跳转 `payUrl` |

> `payUrl` 在下单成功后即落库：请求中途失败后再次调用本接口，返回的仍是同一条链接，不会重复下单。  
> 只有在**确实没有可用链接**时才会返回 `{"phase":"processing"}`，此时前端可继续轮询 GET /{token}。

**常见错误**

| HTTP | message |
|------|---------|
| 400 | 请输入您的真实姓名 |
| 400 | 收银台链接已过期，请重新发起支付 |
| 404 | 收银台链接无效或已过期 |
| 409 | 当前支付正在进行中，请勿重复操作（同一链接并发提交） |
| 409 | 当前暂无可用的支付方式，请稍后重试或联系客服（没有可下单的支付方式；未产生订单，可稍后直接重试） |

#### POST /{token}/proof - 上传支付凭证

`matched` 阶段（内部撮合）和 `iframe`/`pay_link` 阶段（转三方）均可调用。
Content-Type: `multipart/form-data`。

**支持同时上传多张图片（1-5 张），前端用相同字段名 `files` 追加多个文件项。**

| 字段 | 说明 |
|------|------|
| `files` | 图片文件，可重复传（1-5 张），每张 jpg/png/webp，单张 ≤ 5MB |

> **前端实现要点**
> - `<input type="file" name="files" multiple accept="image/jpeg,image/png,image/webp">` 开启多选。
> - 用户选图后展示缩略图列表，列表右上角提供「×」删除按钮，让用户在提交前删减。
> - 点确认后将所有未删除的文件以同名字段 `files` 组装到 `FormData`，一次性 POST。
> - 转三方路径支持重复上传（覆盖上一批截图）。

**响应**

| 路径 | 响应示例 | 前端行为 |
|------|----------|----------|
| 任意路径（撮合 / iframe / pay_link） | `{"phase":"pending_review"}` | 统一切换到「审核中」页面，停止轮询支付页 |

**常见错误**

| HTTP | message |
|------|---------|
| 400 | 请上传支付凭证 |
| 400 | 最多上传5张凭证图片 |
| 400 | 仅支持 jpg、png、webp 格式的图片 |
| 400 | 凭证图片大小不能超过 5MB |
| 400 | 当前支付状态不支持此操作，请刷新页面 |
| 404 | 收银台链接无效或已过期 |

---

#### POST /{token}/extend - 延长支付有效期 5 分钟

付款人还没上传转账截图、剩余支付时间 **≤ 5 分钟** 时，可点击「延长时间」，有效期在当前到期时间基础上 **+5 分钟**。不限制次数，但每次都必须剩余 ≤ 5 分钟才能申请。

**无请求体**

**前置状态**

| phase | 条件 | 延长对象 |
|-------|------|----------|
| `matched` | 撮合锁定中（未上传凭证），`matchExpireAt` 剩余 ≤ 5 分钟且未到期 | `matchExpireAt` |
| `iframe` / `pay_link` | 代收单为 `waiting_callback`（未上传凭证），`expireAt` 剩余 ≤ 5 分钟且未到期 | `expireAt` |

**成功后状态**：phase 不变，到期时间 +5 分钟。

**响应**

```json
{ "expireAt": "2026-11-08T10:25:00.000" }
```

| 字段 | 说明 |
|------|------|
| `expireAt` | 新的到期时间（东八区，无时区后缀）。`matched` 阶段对应 GET 的 `matchExpireAt`，`iframe`/`pay_link` 阶段对应 GET 的 `expireAt` |

**前端状态控制**

| phase | 按钮显示条件 | 成功后 |
|-------|-------------|--------|
| `matched` | `matchExpireAt - serverNow ≤ 5 分钟` 且 > 0 | 用返回的 `expireAt` 重置倒计时 |
| `iframe` / `pay_link` | `expireAt - serverNow ≤ 5 分钟` 且 > 0 | 用返回的 `expireAt` 重置倒计时 |
| 其他 phase | 不显示 | — |

> 剩余时间建议用 GET 返回的 `serverNow` 校准，避免手机本地时间不准导致按钮显示时机错误。

**常见错误**

| HTTP | message |
|------|---------|
| 400 | 有效期还超过5分钟，无需延长 |
| 400 | 延长失败：订单已过期、已上传凭证，或剩余时间仍充足，请刷新页面 |
| 400 | 当前支付状态不支持此操作，请刷新页面 |
| 404 | 收银台链接无效或已过期 |

---

#### DELETE /{token} - 用户取消收银台订单

**两条路径均支持取消，前置状态不同：**

| 路径 | 可取消的状态 | 不可取消 |
|------|------------|---------|
| 内部撮合（`matched` 阶段） | `matched`（order_match.status=`locked`，即凭证上传前） | 凭证已上传（`pending_review`）后不可取消，需运营审核驳回 |
| 转三方（`iframe`/`pay_link` 阶段） | `waiting_callback`、`forward_failed`、`created`、`pending_review`（含已上传凭证） | 已终态（success/failed/expired/cancelled） |

**无请求体**

**响应**

```json
{ "phase": "cancelled" }
```

**成功后状态**：之后 `GET /{token}` 与 `POST /{token}/start` 一律返回 `phase=cancelled`（含等待匹配阶段取消、尚未生成订单的情况），前端展示「已取消」页并停止轮询。

**取消后发生的事情**（对前端透明，仅供了解）：

*内部撮合路径：*

| 对象 | 变化 |
|------|------|
| 代收单（pay_order） | `matched` → `cancelled` |
| 撮合记录（order_match） | `locked` → `released` |
| 代付子单（拆单场景） | 全部 `cancelled`（含 matched 子单和余量 created 子单） |
| 代付父单（拆单场景） | `split` → `created`（重新可被后续收银台会员撮合） |
| 代付单（直接撮合场景） | 还原为撮合前状态（`created` / `forward_failed`） |

*转三方路径：*

| 对象 | 变化 |
|------|------|
| 代收单（pay_order） | `waiting_callback`/`forward_failed`/`created`/`pending_review` → `cancelled` |

*等待匹配阶段（尚未生成订单）：*

| 对象 | 变化 |
|------|------|
| 收银台会话（cashier_session） | `started` → `cancelled`（不生成代收单，不通知商户；商户查单返回 `state=3`） |

**常见错误**

| HTTP | message |
|------|---------|
| 400 | 当前订单状态无法取消，请刷新页面（已终态，或内部撮合路径凭证已上传） |
| 404 | 收银台链接无效或已过期 |

**前端建议**：  
- 内部撮合路径：在 `matched` 阶段提供「取消支付」按钮，上传凭证后隐藏。  
- 转三方路径：在 `iframe`/`pay_link` 阶段始终提供「取消订单」按钮。
- 等待匹配：在 `waiting_match` 阶段提供「取消」按钮。

---

#### POST /{token}/rematch - 换号（无法转账，重新获取收款账号）

仅限 **内部撮合路径的 `matched` 阶段**（凭证上传前）可调用。付款方发现无法向当前收款卡转账时使用。

**无请求体**

**响应**

```json
{
  "phase": "matched",
  "bankName": "工商银行",
  "accountName": "张三",
  "accountNo": "6222021234567890",
  "amount": "100.00",
  "expireAt": "2026-11-08T18:30:00",
  "serverNow": "2026-11-08T18:15:00"
}
```

| 字段 | 说明 |
|------|------|
| `bankName` | 新收款卡银行名称 |
| `accountName` | 新收款方户名 |
| `accountNo` | 新收款卡号 |
| `amount` | 转账金额（元，同原订单） |
| `expireAt` | **重置后的**新超时时间（前端用此更新倒计时） |

**换号后发生的事情**（对前端透明）：

| 对象 | 变化 |
|------|------|
| 旧代付单 | 还原为撮合前状态（`created`/`forward_failed`），`cashier_cancel_count +1` |
| 旧撮合记录（order_match） | `locked` → `released` |
| 新代付单 | 锁定为 `matched` |
| 新撮合记录（order_match） | 新建 `locked` 记录 |
| 代收单（pay_order） | 状态不变（仍为 `matched`），关联的代付单换新 |
| 超时队列 | 旧队列移除，新队列以新 `expireAt` 投递 |

**代付单取消次数阈值**：每次换号后旧代付单的 `cashier_cancel_count +1`；该值超过租户配置 `cashier.match.max_cancel_count`（默认 3）后，该代付单不再参与收银台撮合。

**常见错误**

| HTTP | message |
|------|---------|
| 400 | 当前支付状态不支持此操作，请刷新页面（非 matched 阶段） |
| 400 | 暂无可用收款账号，请稍后重试或联系客服（库存耗尽或全部超过取消次数阈值） |
| 404 | 收银台链接无效或已过期 |

**前端建议**：在 `matched` 阶段收款卡信息下方提供「🔄 无法转账，重新获取账号」按钮；换号成功后用响应字段更新页面显示的卡号和倒计时，不需要整页刷新。

### 7.5 运营审核接口

所需权限：`pay.order.match_review`

#### GET /api/pay/orders/{platformOrderNo} — 代收单详情（含撮合信息）

> **审核前必须先调此接口**，从中取得付款人姓名和凭证路径后再展示审核页。

**权限**：`pay.order.view`

撮合单在普通字段基础上额外返回以下字段（非撮合订单这些字段均为 `null`）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `payerUserName` | string | 商户透传的付款方唯一标识（会员 ID），即下单时传入的 `userId` |
| `payerRealName` | string | 付款方真实姓名（用户在收银台输入） |
| `matchStatus` | string | 撮合记录状态：`locked` / `proof_submitted` / `success` / `failed` / `released` |
| `matchProofPath` | string | 凭证文件名，多张以英文逗号分隔（非 null 时表示已上传，可通过下方接口逐一获取图片） |
| `matchExpireAt` | datetime | 撮合超时时间（用户须在此时间前上传凭证） |
| `matchAbnormalRemark` | string | 审核异常说明（标记异常后有值，未标记为 `null`） |
| `matchAbnormalAt` | datetime | 标记异常时间（未标记为 `null`） |
| `matchRejectRemark` | string | 驳回内部备注（驳回时填写，仅运营可见；未填写为 `null`） |
| `matchProofResubmittedAt` | datetime | 付款方重新提交凭证时间（null = 未重提）；**有值时在审核页展示"已重新提交凭证"提示** |
| `withdrawOrderNo` | string | 对应代付平台单号（点击可跳到代付列表查看） |

#### GET /api/pay/orders/{platformOrderNo}/proof-image — 查看支付凭证

**权限**：`pay.order.view`

直接返回图片二进制流（`Content-Type: image/jpeg` 或 `image/png` 等），前端用 `<img src="...">` 展示。
仅当 `matchProofPath` 不为 null 时可用，否则返回 404。

**前端审核页推荐布局**：
1. 调用详情接口取得 `payerRealName`、`matchProofPath`、`withdrawOrderNo`
2. 展示付款人姓名、对应代付卡号（可通过 `withdrawOrderNo` 查代付单详情获取）
3. `matchProofPath` 按英文逗号拆分为多个文件名，逐个拼接 `/api/pay/orders/{platformOrderNo}/proof-image?file={filename}` 展示；不传 `file` 参数时默认返回第一张（向下兼容单图旧数据）
4. `matchProofResubmittedAt` 不为 null 时，在审核页顶部展示黄色提示条"已重新提交凭证（{matchProofResubmittedAt}）"
5. 提供「审核通过」「审核驳回」「异常」三个按钮；已标记异常（`matchAbnormalRemark` 有值）时在审核页展示异常说明

#### POST /api/pay/orders/{platformOrderNo}/match-approve - 审核通过

**权限**：`pay.order.match_review`

**前置状态**：代收单 `pending_review` + order_match `proof_submitted`

**成功后状态**：代收单 `success`，代付单 `success`，order_match `success`

**无请求体**（路径参数为代收平台订单号）

**常见错误**

| HTTP | message |
|------|---------|
| 400 | 收银台链接无效或已过期（订单不存在） |
| 400 | 订单不在待审核状态，请刷新后重试 |
| 409 | 并发冲突：代收/代付订单状态已变更，请刷新后重试 |

#### POST /api/pay/orders/{platformOrderNo}/match-reject - 审核驳回

**权限**：`pay.order.match_review`

**前置状态**：代收单 `pending_review` + order_match `proof_submitted`

**成功后状态**：代收单 `failed`，代付单恢复至撮合前状态（`created` 或 `forward_failed`），order_match `failed`

**请求体**

```json
{ "reason": "转账金额与订单不符", "remark": "用户已联系客服，确认退款" }
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `reason` | string | ✅ | 驳回原因（**展示给付款方**，收银台 `failReason` 字段） |
| `remark` | string | ❌ | 内部备注（**仅运营可见**，不展示给付款方；管理后台订单详情 `matchRejectRemark` 字段） |

**管理后台订单详情新增字段**

| 字段 | 类型 | 说明 |
|------|------|------|
| `matchRejectRemark` | string \| null | 驳回时填写的内部备注；未填写时为 `null` |

#### POST /api/pay/orders/{platformOrderNo}/match-abnormal - 标记异常

审核人员核实凭证时发现问题（如金额不符、凭证模糊），填写异常说明，**异常说明会原样展示在付款方的收银台页面**（`phase=abnormal`）。

**权限**：`pay.order.match_review`（与审核通过/驳回相同，无新增权限码）

**前置状态**：代收单 `pending_review` + order_match `proof_submitted`

**成功后状态**：**订单状态不变**（仍为 `pending_review`），写入异常说明；付款方页面变为 `phase=abnormal`。之后仍可「审核通过」或「审核驳回」，审核后付款方页面变为 `success` / `failed`。可重复调用，以最后一次说明为准。

**请求体**

```json
{ "remark": "转账金额与订单不符，请联系客服" }
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| remark | string | ✅ | 异常说明，不能为空，**不超过 200 字**；会展示给付款方，请勿填写内部信息 |

**响应**：无响应体（HTTP 200）

**常见错误**

| HTTP | message |
|------|---------|
| 400 | 异常说明不能为空 |
| 400 | 异常说明不能超过200个字 |
| 400 | 订单不在待审核状态，请刷新后重试 |
| 403 | 无权限 / 订单不属于当前系统 |

**前端状态控制表（运营后台收银台订单）**

| 代收单 `status` | 可展示操作 | 接口 | 成功后 `status` |
|---|---|---|---|
| `pending_review` | 审核通过 | `match-approve` | `success` |
| `pending_review` | 审核驳回 | `match-reject` | `failed` |
| `pending_review` | 异常 | `match-abnormal` | `pending_review`（不变，`matchAbnormalRemark` 有值，付款方见 `abnormal` 页） |
| 其他 | 不展示以上三个按钮 | — | — |

> **付款方重新提交凭证后**：`matchAbnormalRemark` 自动清空，`matchProofResubmittedAt` 写入重提时间；审核页刷新后展示"已重新提交凭证"提示，三个按钮继续可用（可再次审核通过、驳回或再次标记异常）。

### 7.7 H5 收银台页面开发规范

> **本节供 H5 收银台前端开发者阅读。** H5 收银台是独立于管理后台的前端项目，部署后需将根路径配置到租户的 `cashier.base_url` 系统配置项中。

#### 页面路由

在前端项目（管理后台或独立项目均可）中新增一个**公开路由**：

| 路由 | 说明 |
|------|------|
| `/cashier/:token` | 收银台主页面，无需登录、不挂 JWT 守卫 |

收银台链接（下单响应 `payData`）格式为 `{cashier.base_url}/cashier/{token}`。如果收银台与管理后台同项目，`cashier.base_url` 填管理后台的域名根路径即可（如 `https://admin.huixinpay.com`）。

#### 整体 UI 状态机

进入页面后，通过 token 轮询 `GET /api/public/cashier/{token}` 获取当前 `phase`，并切换展示内容：

```
[进入页面]
    ↓
GET /{token} → phase
    ↓
┌──────────────────────────────────────────────────────────────┐
│ phase        │ UI 展示                   │ 用户操作           │
├──────────────────────────────────────────────────────────────┤
│ input_name   │ 有knownRealName→Loading自动提交；无→输入框+提交 │ 有姓名→自动POST /start；无→填写后POST /start │
│ waiting_match│ Loading「正在匹配收款账户」│ 每秒轮询 GET；可取消   │
│ matched      │ 收款方银行卡信息 + 上传   │ 上传凭证 → POST /proof  │
│ iframe       │ 内嵌三方支付页面（iframe）│ 用户在 iframe 内完成   │
│ pending_review│ 「凭证已提交，审核中」提示│ 仅展示，无操作         │
│ abnormal     │ 审核异常页（展示abnormalRemark）│ 仅展示；继续轮询   │
│ processing   │ Loading / 处理中          │ 继续轮询               │
│ success      │ 支付成功页                │ 关闭或返回商户         │
│ failed       │ 支付失败页（含等待后下单失败）│ 停止轮询；关闭或返回商户 │
│ order_expired│ 订单超时页                │ 停止轮询；引导重新发起 │
│ cancelled    │ 已取消页                  │ 停止轮询；关闭或返回商户 │
│ expired      │ 链接已过期页              │ 引导用户重新发起       │
└──────────────────────────────────────────────────────────────┘
```

#### 各阶段展示要点

**`input_name` — 填写姓名**
- 展示支付金额（`amount` 字段，单位元）
- **若响应包含 `knownRealName`**（该用户曾在此商户下输入过真实姓名，无论历史订单是否成功）：
  - ❌ **不显示任何姓名输入框、确认按钮、"不是我？更换姓名"入口**
  - **前端应立即（无需用户操作）自动调用** `POST /{token}/start`，body 省略 `realName`（后端用历史姓名自动补全）
  - 自动提交期间可展示简短 Loading，提交后按返回的 `phase` 切换界面
- **若无 `knownRealName`**（首次填写）：
  - 展示输入框，placeholder：「请输入您的真实姓名」
  - 用户填写后点击「确认」调 `POST /{token}/start`，body：`{"realName":"张三"}`
- 接口返回后刷新 phase，不要 loading 太久（通常 < 1s）
- ❌ **不显示任何买币次数统计**（`userStats` 已从 H5 响应移除，充值次数等数据仅在运营后台展示）

**`waiting_match` — 等待内部撮合（减少三方下单）**
- 展示 Loading + 「正在为您匹配收款账户，请稍候」
- **用 `matchWaitUntil` 展示倒计时**：剩余秒数 = `Math.ceil((new Date(matchWaitUntil) - Date.now()) / 1000)`，每秒刷新展示「倒计时 XX 秒」；归零后倒计时隐藏，继续轮询等待 phase 变化
- **每 1 秒**轮询 `GET /{token}`（不要用 processing 的 3 秒间隔）
- 窗口内若出现可匹配代付单，phase 变为 `matched`；`matchWaitUntil` 到期后继续每秒轮询，直到 phase 变为 `matched` / `iframe` / `pay_link` / `processing` / `failed`
- **倒计时归零后不要停留在 0**：phase 仍为 `waiting_match` 时展示「正在为您分配支付方式」Loading；收到 `failed` 立即切换失败页并停止轮询；收到 `processing` 切换为「订单处理中」
- 支持取消（`DELETE /{token}`），取消后无需再轮询

**`matched` — 撮合成功，展示收款卡**
- 展示收款行、户名、卡号、需转账金额（`transferAmount`，单位元）
- 用 `matchExpireAt` 展示**倒计时**：「请在 MM:SS 内完成转账并上传凭证」
  - 倒计时归零后，后端自动将代收单置 `expired`、代付单还原为撮合前状态（无需前端操作）
  - 归零后前端继续轮询（建议切换为 3 秒一次），等到 `phase=order_expired` 时展示订单超时页
  - 剩余 ≤ 5 分钟时显示「延长时间」按钮，调 `POST /{token}/extend`，成功后用返回的 `expireAt` 重置倒计时
- 提供「上传凭证」按钮，打开图片选择器
- 上传调 `POST /{token}/proof`，Content-Type `multipart/form-data`，字段名 `file`
- 支持 jpg/png/webp，限制 5MB（前端预检，超限给提示）

**`iframe` — 转三方支付**
- 将 `payUrl` 以 `<iframe>` 嵌入全屏展示
- 移动端注意 `allowfullscreen`、高度撑满视口
- `iframe` / `pay_link` 阶段同样按 `expireAt` 展示倒计时；未上传凭证且剩余 ≤ 5 分钟时显示「延长时间」按钮（`POST /{token}/extend`）

**`pending_review` — 等待运营审核**
- 展示「凭证已提交，正在人工核实，请耐心等待」
- 继续轮询（审核通过 → `success`，驳回 → `failed`，标记异常 → `abnormal`）

**`abnormal` — 审核异常**
- 审核人员核实凭证发现问题时标记，**醒目展示 `abnormalRemark`**（如「转账金额与订单不符，请联系客服」），可附 `abnormalAt` 时间
- 不是终态：继续按 5 秒轮询，审核人员之后仍会通过（→ `success`）或驳回（→ `failed`）
- **提供"重新上传凭证"按钮**：调用 `POST /{token}/proof` 上传新凭证；成功后 phase 自动变为 `pending_review`，`abnormalRemark` 清空；审核人员在后台会看到"已重新提交凭证"提示

**`success` / `failed` / `order_expired` / `cancelled` / `expired`** — 五种不同的结束页，均停止轮询
- `success`：感谢页 + 引导回商户 APP 或关闭窗口
- `failed`：支付失败页（接口暂不返回驳回原因，前端统一显示「支付失败，请联系客服」）
- `order_expired`：订单超时页（「订单已超时，请重新发起支付」）
- `cancelled`：已取消页（「订单已取消」）
- `expired`：链接已过期页，引导重新发起

#### 轮询策略

| 阶段 | 轮询间隔 | 轮询时机 |
|------|----------|----------|
| `input_name` | 不轮询 | 等用户提交 |
| `waiting_match` | 每 **1 秒** 轮询一次 | 窗口内重试内部撮合；到期后继续轮询直到转三方、撮合成功或 `failed` |
| `matched` | 倒计时归零后每 **3 秒**轮询一次 | 等用户上传；倒计时归零前不轮询 |
| `pending_review` / `abnormal` | 每 **5 秒** 轮询一次 | 等运营审核 |
| `processing` | 每 **3 秒** 轮询一次 | 处理中 |
| 终态（success / failed / order_expired / cancelled / expired）| 停止轮询 | — |

> 页面进入时先做一次 GET 请求，根据 phase 决定是否启动轮询，**避免在 `input_name` 阶段无效轮询**。

#### 页面刷新与恢复
- 用户刷新页面后，从 URL 中取 token 重新 `GET /{token}`，按返回 phase 恢复对应 UI，无需任何本地状态。

#### 移动端适配要求
- 页面使用 `<meta name="viewport" content="width=device-width, initial-scale=1">` 适配手机
- 图片上传使用 `<input type="file" accept="image/*" capture="environment">` 支持直接拍照
- 转账金额、卡号请使用大字号展示，确保用户可清晰核对

### 7.6 收银台付款方黑名单

运营可将骗单的付款方 userId 拉黑，拉黑后该 userId 在任何收银台链接执行 `POST /{token}/start` 时将被拒绝，返回 `{"code":"BAD_REQUEST","message":"支付受限，请联系客服"}`。

**所需权限**

| 操作 | 权限码 |
|------|--------|
| 查看列表 | `cashier.blacklist.view` |
| 新增 / 删除 | `cashier.blacklist.manage` |

#### GET /api/cashier/user-blacklist — 分页查询

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `pageNumber` | number | 否 | 默认 1 |
| `pageSize` | number | 否 | 默认 20 |
| `merchantId` | number | 否 | 按商户 ID 过滤 |
| `userName` | string | 否 | 按 userId 关键词模糊搜索 |

响应：标准分页结构，记录包含 `id`、`merchantId`（null=租户级）、`userName`、`reason`、`createdBy`、`createdAt`。

#### POST /api/cashier/user-blacklist — 新增

```json
{
  "merchantId": 1,
  "userName": "user_abc_123",
  "reason": "多次骗单，拒绝支付"
}
```

| 字段 | 必填 | 说明 |
|------|------|------|
| `merchantId` | 否 | 不填则为**租户级黑名单**（对该租户所有商户生效） |
| `userName` | 是 | 商户透传的付款方唯一标识（userId） |
| `reason` | 否 | 拉黑原因，可选备注 |

响应：新建的黑名单实体；重复添加时返回 400。

#### DELETE /api/cashier/user-blacklist/{id} — 删除

按 ID 删除，只能操作本租户内记录，跨租户返回 403。

---

### 7.7 相关租户配置

| 配置键 | 默认值 | 含义 |
|--------|--------|------|
| `cashier.session_expire_minutes` | 30 | 收银台链接有效期（分钟），从商户下单开始计时，对应响应字段 `expireAt`。只约束填姓名、等待匹配阶段；已生成代收单后不再按此判过期 |
| `cashier.match_timeout_minutes` | 15 | **收银台订单过期时间**（分钟），撮合订单与转三方订单统一使用：撮合从撮合成功起算，到期释放代付单、代收单置 `expired`；转三方从下单成功起算，到期未支付则代收单置 `expired`。对应响应字段 `expireAt`（matched / iframe / pay_link 阶段）。不受链接有效期截断 |

> 配置值有 10 分钟 Redis 缓存：通过后台「系统配置」修改会立即清缓存；直接改数据库需等缓存过期才生效。
| `cashier.forward_wait_seconds` | 15 | 未撮合到内部单时延迟转三方的秒数（0=立即转三方，最大 300） |
| `cashier.base_url` | （系统默认） | 收银台 H5 地址前缀 |
| `cashier.split_enabled` | false | 租户级拆单开关 |
| `cashier.match.max_cancel_count` | 3 | 代付单被收银台「换号」取消的最大次数；超过此阈值后该代付单不再参与收银台撮合（但仍可三方转发）。设为较大值可禁用阈值效果 |
| `withdraw.order.share_enabled` | false | 是否开放代付单给其他租户撮合 |

代收商户还有一个专属开关：`pay_merchant.split_enabled`（只有租户+商户双开才触发拆单）。
