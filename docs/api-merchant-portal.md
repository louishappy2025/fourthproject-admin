> [← 返回总览](../frontend_integration.md)

# 商户控制台（Merchant Portal）

## 15. 商户端（Merchant Portal）

> **使用对象**：商户方的运营/财务人员（**非** 平台总台、**非** 租户管理员）。
>
> **角色**：`role_code = merchant_user`（新增）。此角色**只能**访问 `/api/merchant/**` 下的接口，**无法** 访问 `/api/pay/**`、`/api/withdraw/**`、`/api/system/**` 等后台接口（访问返回 **403**）。
>
> **账号与商户的绑定**：
> - `merchant_user` 是 **系统级封印角色**（`tenant_id = NULL` 单例，权限固定为 **23 条 `merchant.*`**），租户侧的角色列表 / 下拉 **不返回** 该角色。
> - 创建商户登录账号的唯一入口是 [§10.6.1 新增商户登录账号](api-system.md#1061-新增商户登录账号) `POST /api/system/merchant-users`（不要尝试通过 `/api/system/users` 创建；那条路径会拒绝 `merchant_user` roleId）。
> - 创建时后端校验 **目标租户下** 存在 `account = merchantAccount` 且 `status = 1` 的 `pay_merchant` 或 `withdraw_merchant`（至少一个）。
> - 同一租户下，若 `pay_merchant.account` 与 `withdraw_merchant.account` 同名，则视为同一商业实体，该商户用户将 **同时** 看到其代收 / 代付数据。
> - 登录时后端会再次实时校验：绑定的 `pay_merchant` / `withdraw_merchant` 至少仍有一个为启用状态；未绑定或均已禁用时返回明确中文提示（见 §1.1 登录失败表）。JWT 存活期内，若所绑商户被禁用，**无需等 JWT 过期即刻生效**，下一次请求返回 `401` 及对应中文 `message`。

### 15.0 控制台路由决策树（补充）

商户用户登录后，`GET /api/auth/me` 响应会带 `roleCode = "merchant_user"` 以及非空的 `merchantAccount` 字段，前端据此跳转至 **商户控制台**：

```
POST /api/auth/login
  ├─ roleCode == "super_admin"   →  超级管理员总台
  ├─ roleCode == "merchant_user" →  商户控制台（仅 /api/merchant/**）
  └─ 其他                        →  租户管理控制台
```

> **商户控制台** 仅包含：首页概览（余额/今日订单）、代收订单、代付订单、资金流水、账户设置（IP 白名单 / 重置开放 API 密钥 / 修改密码）。不应展示供应商、通道、产品、代理、系统配置等平台级入口。

### 15.1 权限码

商户角色专属权限，均以 `merchant.` 开头；不应授予给 `admin` / `super_admin` 等后台角色。

| 权限码 | 名称 | 覆盖接口 |
|---|---|---|
| `merchant.self.view` | 查看商户自身信息 | GET /api/merchant/self |
| `merchant.self.manage` | 修改商户自助字段 | PUT /api/merchant/self/ip-whitelist |
| `merchant.self.secret_key` | 重置开放 API 密钥 | POST /api/merchant/self/secret-key |
| `merchant.order.view` | 查看代收订单 | GET /api/merchant/orders/pay、/api/merchant/orders/pay/{platformOrderNo} |
| `merchant.order.export` | 导出代收订单 Excel | GET /api/merchant/orders/pay/export |
| `merchant.withdraw.view` | 查看代付订单 | GET /api/merchant/orders/withdraw、/api/merchant/orders/withdraw/{platformOrderNo} |
| `merchant.withdraw.export` | 导出代付订单 Excel | GET /api/merchant/orders/withdraw/export |
| `merchant.ledger.view` | 查看资金流水 | GET /api/merchant/ledger |
| `merchant.ledger.export` | 导出资金流水 Excel | GET /api/merchant/ledger/export |
| `merchant.bill.view` | 查看账单 | 预留，暂未实现 |
| `merchant.report.view` | 查看商户报表 | GET /api/merchant/reports |
| `merchant.report.export` | 导出商户报表 Excel | GET /api/merchant/reports/export |
| `merchant.usdt_recharge.view` | 查看 U 充值/还预付款 | GET /api/merchant/usdt-recharge |
| `merchant.usdt_recharge.submit` | 提交 U 充值/还预付款 | POST/PUT /api/merchant/usdt-recharge/** |
| `merchant.prepay.view` | 查看预付借款申请 | GET /api/merchant/prepay |
| `merchant.prepay.submit` | 发起预付借款 | POST /api/merchant/prepay |

### 15.2 查看商户自身信息与余额

`GET /api/merchant/self`  
**权限**：`merchant.self.view`。

**响应示例**：
```json
{
  "username": "merchant_u1",
  "merchantAccount": "acct-001",
  "tenantId": 1,
  "payMerchantId": 1,
  "payMerchantName": "示例代收商户",
  "payBalance": 10000.00,
  "payPrepayUsdt": 100.000000,
  "payPrepayCny": 12000.00,
  "payPrepayRemaining": 2000.00,
  "payRemindAmount": 500.00,
  "payOrderEnabled": 1,
  "payOrderIpWhitelist": "1.2.3.4,5.6.7.8",
  "withdrawMerchantId": 2,
  "withdrawMerchantName": "示例代付商户",
  "withdrawBalance": 5000.00,
  "withdrawPrepayUsdt": 0.000000,
  "withdrawRemindAmount": 200.00,
  "withdrawOrderEnabled": 1,
  "withdrawOrderIpWhitelist": null
}
```

> 若商户仅绑定了代收或代付单侧，另一侧的全部字段为 `null`。前端应据此隐藏相应模块。  
> **`payPrepayUsdt` / `withdrawPrepayUsdt`**：向平台借的 USDT 欠款，精度 6 位；首页/账户页建议醒目展示，并在「还预付款」表单中校验还款额 ≤ 当前欠款。
> **`payPrepayCny`**：人民币预付（机器人 `+/-金额` 命令维护，结算时清零），未设置时为 `0`。
> **`payPrepayRemaining`**：剩余预付 = `payPrepayCny - payBalance`，与机器人「查询余额」中的「剩余预付」口径一致；可为负数（余额超过预付）。仅代收侧有，未绑定代收商户时为 `null`。

### 15.3 更新 IP 白名单

`PUT /api/merchant/self/ip-whitelist`  
**权限**：`merchant.self.manage`。

**请求体**：
```json
{ "side": "pay", "ipWhitelist": "1.2.3.4,5.6.7.8" }
```

以英文逗号分隔 IPv4 列表；传空串或 `null` 表示不做限制。

### 15.4 重置开放 API 密钥

`POST /api/merchant/self/secret-key`  
**权限**：`merchant.self.secret_key`。

**请求体**：
```json
{ "side": "pay", "googleCode": "" }
```

- `googleCode` 预留给后续的 Google Authenticator 二次认证，当前未启用，可传空。
- 响应返回 **一次性** 明文新密钥，前端应立刻引导商户复制/下载，页面刷新后无法再次获取完整明文。

**响应**：
```json
{ "secretKey": "c0ffee...<48 hex chars>" }
```

### 15.5 代收订单统计卡片

`GET /api/merchant/orders/pay/stats`  
**权限**：`merchant.order.view`

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| startAt | ISO datetime | 否 | 统计起始时间；null = 今日 00:00:00 |
| endAt   | ISO datetime | 否 | 统计结束时间；null = 今日 23:59:59 |

**响应示例**：

```json
{
  "processing":  { "count": 5,  "totalAmount": "500.00", "totalFee": "5.00"  },
  "success":     { "count": 72, "totalAmount": "7200.00","totalFee": "72.00" },
  "failed":      { "count": 3,  "totalAmount": "300.00", "totalFee": "3.00"  }
}
```

| 字段 | 说明 |
|---|---|
| processing | 进行中：`waiting_callback` |
| success    | 收款成功：`success` |
| failed     | 失败：`failed` + `expired` |

> **前端建议**：与列表筛选条件的 `startAt`/`endAt` 联动，筛选时间变化时同步刷新统计卡片。

---

### 15.6 代收订单列表

`GET /api/merchant/orders/pay`  
**权限**：`merchant.order.view`。

| 查询参数 | 类型 | 说明 |
|---|---|---|
| `pageNumber` | long | 默认 1 |
| `pageSize` | long | 默认 20 |
| `platformOrderNo` | string | 精确匹配 |
| `merchantOrderNo` | string | 精确匹配 |
| `status` | string | `created` / `waiting_callback` / `forward_failed` / `success` / `failed` / `expired` |
| `amountMin` / `amountMax` | decimal | 金额区间（闭区间） |
| `startAt` / `endAt` | ISO datetime | `created_at` 闭区间范围（含两端） |

**响应** `records` 单条：
```json
{
  "id": 1001,
  "platformOrderNo": "P20260401001",
  "merchantOrderNo": "MCH-001",
  "productId": 1,
  "amount": 100.00,
  "merchantRate": 0.0100,
  "fee": 1.00,
  "status": "success",
  "statusName": "支付成功",
  "notifyStatus": "success",
  "notifyStatusName": "已通知",
  "isTest": 0,
  "failReason": null,
  "callbackAt": "2026-04-01T15:00:00",
  "createdAt": "2026-04-01T14:59:00",
  "updatedAt": "2026-04-01T15:00:00"
}
```

**`statusName` 商户友好映射**（与 `status` 字段对应）：

| `status` | `statusName` |
|---|---|
| `waiting_callback` | 受理中 |
| `forward_failed` | 处理中 |
| `success` | 支付成功 |
| `failed` | 支付失败 |
| `expired` | 已过期 |
| `cancelled` | 已撤销 |

**`failReason` 说明**：仅 `status=failed` 时有值。系统内部路由/通道错误会脱敏为「支付处理失败，请联系客服」；卡号有误等商户侧原因透出具体描述。

> **与 `/api/pay/orders` 的差异**：商户侧响应 **隐藏** `cost`、`agentRate`、`agentCommission`、`income`、`supplierId`、`channelId`、`agentId`、`tenantId` 等平台毛利字段，避免泄露内部成本与分润。

### 15.7 代收订单详情

`GET /api/merchant/orders/pay/{platformOrderNo}`  
**权限**：`merchant.order.view`。

非本商户订单返回 `404 NOT_FOUND`（`message: "pay order not found"`），不暴露是否存在。

### 15.8 导出代收订单 Excel

`GET /api/merchant/orders/pay/export`  
**权限**：`merchant.order.export`。

查询参数与 15.6 列表接口完全相同（无需传分页参数），最多导出 **50000 条**。  
响应为 `.xlsx` 二进制流，文件名 `代收订单.xlsx`。

**导出列**：平台订单号、商户订单号、金额（元）、商户费率、手续费（元）、订单状态、回调状态、测试单、失败原因、创建时间。

> 商户视角不包含 `cost`、`agentCommission`、`income` 等平台成本字段。

**按钮显示条件**：有 `merchant.order.export` 权限时在代收订单列表顶部显示「导出 Excel」按钮。

### 15.9 代付订单统计卡片

`GET /api/merchant/orders/withdraw/stats`  
**权限**：`merchant.withdraw.view`

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| startAt | ISO datetime | 否 | 统计起始时间；null = 今日 00:00:00 |
| endAt   | ISO datetime | 否 | 统计结束时间；null = 今日 23:59:59 |

**响应示例**（结构与租户后台代付统计完全一致）：

```json
{
  "pending":         { "count": 0,  "totalAmount": "0.00",    "totalFee": "0.00"  },
  "waitingCallback": { "count": 0,  "totalAmount": "0.00",    "totalFee": "0.00"  },
  "success":         { "count": 72, "totalAmount": "27570.00","totalFee": "55.14" },
  "failed":          { "count": 24, "totalAmount": "11070.00","totalFee": "22.14" }
}
```

| 字段 | 说明 |
|---|---|
| pending         | 待处理：`pending` + `forward_failed` |
| waitingCallback | 待出款：`waiting_callback` |
| success         | 出款成功：`success` |
| failed          | 出款失败：`failed` |

> **前端建议**：与列表筛选条件的 `startAt`/`endAt` 联动，筛选时间变化时同步刷新统计卡片。

---

### 15.10 代付订单列表

`GET /api/merchant/orders/withdraw`  
**权限**：`merchant.withdraw.view`。

| 查询参数 | 类型 | 说明 |
|---|---|---|
| `pageNumber` | long | 默认 1 |
| `pageSize` | long | 默认 20 |
| `platformOrderNo` | string | 精确匹配 |
| `merchantOrderNo` | string | 精确匹配 |
| `status` | string | `created` / `waiting_callback` / `forward_failed` / `success` / `failed` / `cancelled` / `expired` / `reversed` |
| `amountMin` / `amountMax` | decimal | 金额区间（元，闭区间） |
| `isReversed` | boolean | 冲正过滤：`true` 仅返回冲正订单，`false` 排除冲正订单，不传则不过滤 |
| `startAt` / `endAt` | ISO datetime | `created_at` 闭区间范围（含两端） |
| `finishedStartAt` / `finishedEndAt` | ISO datetime | `finished_at` 闭区间范围（含两端） |

**响应** `records` 单条：
```json
{
  "id": 2001,
  "platformOrderNo": "W20260401001",
  "merchantOrderNo": "WDR-001",
  "productId": 2,
  "amount": 500.00,
  "merchantRate": 0.0050,
  "fee": 2.50,
  "bankName": "招商银行",
  "accountName": "张三",
  "accountNo": "6222****0123",
  "status": "success",
  "statusName": "代付成功",
  "notifyStatus": "success",
  "notifyStatusName": "已通知",
  "isTest": 0,
  "isReversed": false,
  "failReason": null,
  "callbackAt": "2026-04-01T15:01:00",
  "finishedAt": "2026-04-01T15:01:00",
  "createdAt": "2026-04-01T14:59:30",
  "updatedAt": "2026-04-01T15:01:00"
}
```

> `accountNo` 做 **部分脱敏**：保留前 4 位 + 后 4 位，中间 `****`。若原账号长度 ≤ 8 位则原样返回。  
> `finishedAt`：订单进入终态（success / failed / expired / cancelled / reversed）的时间，进行中时为 `null`。  
> `isReversed`：布尔值，等同于 `status == "reversed"`，便于前端直接判断是否已冲正。

**`statusName` 商户友好映射**（与 `status` 字段对应）：

| `status` | `statusName` | 说明 |
|---|---|---|
| `waiting_callback` | 受理中 | 订单已创建，处理中 |
| `forward_failed` | 处理中 | 仍在处理，运营介入中（不暴露内部状态） |
| `success` | 出款成功 | 已出款 |
| `failed` | 出款失败 | 最终失败 |
| `expired` | 已过期 | 超时未处理 |
| `cancelled` | 已撤销 | 已取消 |
| `reversed` | 已冲正 | 出款后回滚 |
| `split` | 已拆单 | 已拆分为多笔子单 |

**`failReason` 说明**：仅 `status=failed` 时有值。系统内部基础设施错误（如路由失败）会统一脱敏为「出款处理失败，请联系客服」，不暴露平台内部细节；因卡号有误、余额不足等商户侧原因导致的失败会透出具体原因。

### 15.11 代付订单详情

`GET /api/merchant/orders/withdraw/{platformOrderNo}` — 权限 `merchant.withdraw.view`，非本商户订单 `404 NOT_FOUND`。

### 15.12 批量手动提交代付订单

`POST /api/merchant/withdraw/submit`  
**权限**：`merchant.withdraw.submit`

商户在门户一次性提交多笔代付申请（如截图所示的多行表单）。商户 ID 由会话自动确定，无需传入；
每笔订单独立处理，进入 `waiting_callback` 状态后由运营在后台手动选通道转发出款。

**某笔失败不中断其余笔**，响应中每条对应 `success=true/false` 及失败原因。

#### 请求体

```json
{
  "items": [
    {
      "paymentType": "bank_card",
      "bankName": "中国农业银行",
      "subbranch": "北京朝阳支行",
      "accountNo": "6228420311250577578",
      "accountName": "张三",
      "amount": "1000.00",
      "merchantOrderNo": "MO20260706001"
    },
    {
      "paymentType": "alipay",
      "accountNo": "zhangsan@example.com",
      "accountName": "李四",
      "amount": "500.00",
      "merchantOrderNo": "MO20260706002"
    }
  ],
  "googleCode": "123456"
}
```

**外层字段**：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `items` | array | 是 | 代付明细列表，至少 1 条 |
| `googleCode` | string | 否 | Google 验证码（字段预留，当前不校验） |

**items 中每条字段**：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `paymentType` | string | 是 | `"bank_card"`（银行卡）或 `"alipay"`（支付宝） |
| `bankName` | string | 银行卡必填 | 银行名称，如 "中国工商银行"；支付宝时留空，系统自动填 "支付宝" |
| `subbranch` | string | 否 | 开户地址 / 支行（银行卡选填） |
| `accountNo` | string | 是 | 银行卡号 或 支付宝账号 |
| `accountName` | string | 是 | 收款人姓名 |
| `amount` | number | 是 | 代付金额（元，最多 2 位小数，必须 > 0） |
| `merchantOrderNo` | string | 否 | 商户自定义单号，重复时该笔返回失败，不影响其余笔 |

#### 响应

```json
{
  "results": [
    {
      "index": 0,
      "success": true,
      "platformOrderNo": "DF2026070600000001",
      "status": "waiting_callback",
      "amount": 1000.00,
      "errorMessage": null
    },
    {
      "index": 1,
      "success": false,
      "platformOrderNo": null,
      "status": null,
      "amount": 500.00,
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
| `status` | 初始状态固定为 `waiting_callback`（成功时有值） |
| `amount` | 该笔请求金额（元）|
| `errorMessage` | 失败原因（失败时有值，前端可直接展示给运营） |

**整体失败（HTTP 非 200）**：

| HTTP 状态 | message | 说明 |
|---|---|---|
| 400 | 代付明细不能为空 | items 为空或 null |
| 403 | 当前账号未绑定代付商户 | 登录用户没有绑定代付商户 |

**单笔失败（HTTP 200，对应 item 的 success=false）**：

| errorMessage | 说明 |
|---|---|
| 代付金额必须大于 0 | amount ≤ 0 |
| 收款账号不能为空 | accountNo 为空 |
| 收款人姓名不能为空 | accountName 为空 |
| 银行卡出款必须填写银行名称 | paymentType=bank_card 但 bankName 为空 |
| 商户订单号已存在... | merchantOrderNo 重复 |
| 代付商户余额不足... | 商户余额不足 |

**前端按钮显示条件**：有 `merchant.withdraw.submit` 权限时，显示「提交代付」按钮。

---

### 15.12 导出代付订单 Excel

`GET /api/merchant/orders/withdraw/export`  
**权限**：`merchant.withdraw.export`。

查询参数与 15.10 列表接口完全相同（含 `finishedStartAt` / `finishedEndAt`，无需传分页参数），最多导出 **50000 条**。  
响应为 `.xlsx` 二进制流，文件名 `代付订单.xlsx`。

**导出列**：平台订单号、商户订单号、收款银行、收款账户名、收款账号（脱敏）、金额（元）、商户费率、手续费（元）、订单状态、回调状态、测试单、失败原因、创建时间。

> 商户视角不包含 `cost`、`agentCommission`、`income` 及三方订单号等平台内部字段。

**按钮显示条件**：有 `merchant.withdraw.export` 权限时在代付订单列表顶部显示「导出 Excel」按钮。

### 15.13 资金流水

`GET /api/merchant/ledger`  
**权限**：`merchant.ledger.view`。

仅返回 `owner_type ∈ {pay_merchant, withdraw_merchant}` 且 `owner_id` = 当前商户 ID 的流水。

| 查询参数 | 类型 | 说明 |
|---|---|---|
| `pageNumber` / `pageSize` | long | 分页 |
| `side` | string | `pay` / `withdraw` / 留空表示两侧 |
| `bizType` | string | `pay_credit` / `withdraw_deduct` / `withdraw_refund` / `manual_adjust` / `prepay_borrow` / `prepay_repay` / `usdt_recharge` 等 |
| `bizRef` | string | 平台单号模糊搜索 |
| `merchantOrderNo` | string | **商户单号模糊搜索**（订单类流水含此字段，调账等非订单场景为 null） |
| `startAt` / `endAt` | ISO datetime | `operated_at` 范围 |

**响应** `records` 单条：
```json
{
  "id": 5001,
  "ownerType": "pay_merchant",
  "ownerTypeName": "代收商户",
  "flowType": "credit",
  "flowTypeName": "入账",
  "amountBefore": 10000.00,
  "amountChange": 99.00,
  "amountAfter": 10099.00,
  "displayAmountBefore": 10000.00,
  "displayAmountChange": 99.00,
  "displayAmountAfter": 10099.00,
  "displayAmountUnit": "CNY",
  "bizType": "pay_credit",
  "bizTypeName": "代收入账",
  "bizRef": "P20260401001",
  "merchantOrderNo": "MCHT-ORDER-001",
  "operatedAt": "2026-04-01T15:00:00"
}
```

> 账本流水**只记录 CNY 余额变动**；展示变动金额请用 `displayAmountChange`（入账为正，出账为负）。

> 商户侧 **不透出** 操作人（operator）信息，避免暴露租户内部账号。

### 15.14 导出资金流水 Excel

`GET /api/merchant/ledger/export`  
**权限**：`merchant.ledger.export`。

查询参数与 15.13 相同（无需传分页参数，含 `merchantOrderNo`），最多导出 **50000 条**。  
响应为 `.xlsx` 二进制流，文件名 `资金流水.xlsx`。

**导出列**：账户类型、流向、变动前余额（元）、变动金额（元）、变动后余额（元）、业务类型、平台单号、商户单号、操作时间。

> 与列表接口一致，商户视角不含操作人字段。

**按钮显示条件**：有 `merchant.ledger.export` 权限时在资金流水列表顶部显示「导出 Excel」按钮。

---

## 16. 系统管理（子账号 & 角色）

> **使用对象**：商户主账号（`merchant_user` 角色）。  
> **路由前缀**：`/api/merchant/system`  
> **前提**：主账号拥有对应的 `merchant.system.*` 权限（默认全量授予）。

### 16.1 角色管理

商户主账号可创建**商户自定义角色**，并为角色分配 `merchant.*` 范围内的权限，再将子账号绑定到对应角色。

#### 16.1.1 列出自定义角色列表

`GET /api/merchant/system/roles`  
**权限**：`merchant.system.role.view`

**响应** `List<RoleResp>`，仅返回属于当前商户的自定义角色。

#### 16.1.2 创建自定义角色

`POST /api/merchant/system/roles`  
**权限**：`merchant.system.role.create`

| 字段 | 类型 | 说明 |
|---|---|---|
| `roleName` | string | 角色显示名称 |
| `roleCode` | string | 角色编码（当前商户内唯一） |

#### 16.1.3 修改角色名称

`PUT /api/merchant/system/roles/{id}`  
**权限**：`merchant.system.role.update`

请求体：`{"roleName": "新名称"}`

#### 16.1.4 删除角色

`DELETE /api/merchant/system/roles/{id}`  
**权限**：`merchant.system.role.delete`

> 仍有子账号绑定该角色时，返回 `400`：「该角色下仍有子账号，请先删除或更换子账号角色后再删除角色」

#### 16.1.5 配置角色权限

`PUT /api/merchant/system/roles/{id}/permissions`  
**权限**：`merchant.system.role.set_permissions`

请求体：权限码数组，例如 `["merchant.order.view","merchant.withdraw.view"]`。

- 仅允许分配 `merchant.*` 范围内的 **21 条**权限，超出范围返回 `403`。
- 为防止自锁，使用固定天花板 `MERCHANT_ONLY_PERMISSIONS`，而非操作人当前持有的权限集合。

#### 16.1.6 获取可配置权限列表

`GET /api/merchant/system/permissions`  
**权限**：`merchant.system.role.view`

返回所有 `merchant.*` 范围内的权限定义（共 **21 条**），供前端渲染权限勾选树。

---

### 16.2 子账号管理

#### 16.2.1 列出子账号

`GET /api/merchant/system/users`  
**权限**：`merchant.system.user.view`

| 查询参数 | 说明 |
|---|---|
| `pageNumber` / `pageSize` | 分页，默认 1/20 |

**响应** `Page<AdminUserResp>`，不含主账号（`merchant_user` 封印角色的账号）。

#### 16.2.2 创建子账号

`POST /api/merchant/system/users`  
**权限**：`merchant.system.user.create`

| 字段 | 类型 | 说明 |
|---|---|---|
| `username` | string | 登录用户名（**租户内唯一**，同租户不可重名；不同租户可同名）。登录时配合 `X-Tenant-Code` 头定位租户。 |
| `password` | string | 明文密码（后端 SHA-256 存储） |
| `roleId` | long | 商户自定义角色 ID（必须属于当前商户） |

> 子账号登录后，`GET /api/auth/me` 的 `roleCode` 为自定义角色编码，仍可访问 `/api/merchant/**`，但权限受所绑角色限制。

#### 16.2.3 启停子账号

`PUT /api/merchant/system/users/{id}/status`  
**权限**：`merchant.system.user.toggle_status`

请求体：`{"status": 0}` （0=停用，1=启用）

#### 16.2.4 重置子账号密码

`PUT /api/merchant/system/users/{id}/password`  
**权限**：`merchant.system.user.reset_password`

请求体：`{"newPassword": "新密码"}`

---

### 16.3 架构说明

| 概念 | 说明 |
|---|---|
| **主账号** | 由租户管理员创建，`admin_user.role_id` 指向全局封印角色 `merchant_user`（`tenant_id=NULL`），拥有所有 `merchant.*` 权限 |
| **子账号** | 由主账号创建，`admin_user.role_id` 指向商户自定义角色，权限由角色决定 |
| **商户自定义角色** | `role.tenant_id=X` + `role.merchant_account='acc'`，仅当前商户可见；管理端角色列表不可见 |
| **权限天花板** | 商户角色只能持有 `merchant.*` 范围的 **21 条**权限，无法访问后台资源 |

---

### 15.15 常见错误

| 场景 | HTTP | `code` | `message` |
|---|---|---|---|
| 商户用户访问 `/api/pay/**`、`/api/withdraw/**`、`/api/system/**` | 403 | FORBIDDEN | permission denied |
| 后台用户（非 `merchant_user`）访问 `/api/merchant/**` | 403 | FORBIDDEN | permission denied |
| 访问未绑定一侧的 `side`（如仅绑定 pay，却操作 withdraw） | 403 | FORBIDDEN | merchant not bound |
| 商户订单不属于当前登录商户 | 404 | NOT_FOUND | pay/withdraw order not found |
| 绑定商户被禁用后携旧 JWT 访问 | 401 | UNAUTHORIZED | merchant disabled |

---

## 15.9 U 充值（Merchant Portal）

> 所需权限：`merchant.usdt_recharge.view`（查看）、`merchant.usdt_recharge.submit`（提交/转账）  
> U 充值订单**仅用于充值上分**，还预付款请使用 §15.9A。

### 订单状态与前端控制

| 当前 `status` | 商户可展示操作 | 接口 |
|---|---|---|
| `pending_rate` | 无 | — |
| `pending_transfer` | 完成转账 | `PUT .../submit-transfer` |
| `pending_confirm` | 无 | — |

### 15.9.1 查看 U 充值订单列表

`GET /api/merchant/usdt-recharge`  **权限**：`merchant.usdt_recharge.view`

**查询参数**：

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| pageNumber | int | 否 | 默认 1 |
| pageSize | int | 否 | 默认 20 |
| platformOrderNo | string | 否 | 平台单号（模糊） |
| merchantType | string | 否 | `pay` / `withdraw`；不传则返回两者 |
| status | string | 否 | 状态过滤，取值见 `api-finance.md` §10 |
| startAt / endAt | ISO 8601 | 否 | 创建时间范围 |

**说明**：仅返回当前登录商户自己的充值订单（按 `merchant_id` 严格过滤）。  
商户接口仅返回 `effectiveRate`（实际汇率 = 底价 + 上浮），不暴露内部定价字段。

**响应示例**：

```json
{
  "pageNumber": 1,
  "pageSize": 20,
  "totalRow": 1,
  "records": [
    {
      "platformOrderNo": "UC2026060700000001",
      "merchantType": "pay",
      "merchantAccount": "m001",
      "usdtAmount": 100.000000,
      "effectiveRate": 7.30,
      "cnyAmount": 730.00,
      "usdtWalletAddress": "TRC20xxxxx",
      "receiptUrl": null,
      "status": "pending_transfer",
      "createdBy": "merchant",
      "createdAt": "2026-06-07T10:00:00"
    }
  ]
}
```

### 15.9.2 提交 U 充值申请

`POST /api/merchant/usdt-recharge`  **权限**：`merchant.usdt_recharge.submit`

**成功后状态**：`pending_rate`。

**请求体**：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `merchantType` | string | 是 | `pay` 或 `withdraw` |
| `usdtAmount` | decimal | 二选一 | USDT 数量，须 **> 0** |
| `cnyAmount` | decimal | 二选一 | 期望上分 CNY 金额 |
| `note` | string | 否 | 备注 |

```json
{
  "merchantType": "pay",
  "usdtAmount": "100",
  "note": "充值备注"
}
```

**常见错误**：

| HTTP | message 示例 |
|---|---|
| 400 | `merchantType 必须为 pay 或 withdraw` |
| 400 | `usdtAmount 或 cnyAmount 必须填写一个且大于0` |

### 15.9.3 提交转账凭证

`PUT /api/merchant/usdt-recharge/{platformOrderNo}/submit-transfer`  **权限**：`merchant.usdt_recharge.submit`

**前置状态**：`pending_transfer` → **成功后** `pending_confirm`。

```json
{ "receiptUrl": "https://example.com/receipt.png" }
```

**常见错误**：

| HTTP | message 示例 |
|---|---|
| 404 | `U充值订单不存在` |
| 403 | `无权操作该订单` |
| 400 | `订单当前状态为 xxx，不允许该操作` |

---

## 15.9A 预付记录（Merchant Portal）

> 所需权限：`merchant.prepay.view`（查看）、`merchant.prepay.submit`（提交）  
> 涵盖**发起预付（借款）** 和 **还预付（还U/还CNY）** 两种操作。

### 15.9A.1 列表

`GET /api/merchant/prepay`  **权限**：`merchant.prepay.view`

查询参数：`pageNumber`、`pageSize`、`platformOrderNo`、`merchantType`、`orderType`、`repayMethod`、`status`、`startAt`、`endAt`（仅返回本商户订单）。

**响应 `records` 单条**：

```json
{
  "platformOrderNo": "PP2026061300000001",
  "orderType": "borrow",
  "repayMethod": null,
  "merchantType": "pay",
  "usdtAmount": 100.000000,
  "effectiveRate": 7.10,
  "cnyAmount": 710.00,
  "prepayUsdtBefore": 0.000000,
  "prepayUsdtAfter": 100.000000,
  "status": "completed",
  "createdAt": "2026-06-13T10:00:00"
}
```

| 字段 | 说明 |
|---|---|
| `orderType` | `borrow`=发起预付；`repay`=还预付 |
| `repayMethod` | 借款时 null；还预付时 `usdt` 或 `cny` |
| `cnyAmount` | **人民币变动金额**：借款=到账CNY；还CNY=扣款CNY；还U=null |
| `prepayUsdtBefore/After` | 操作前后 USDT 欠款快照（completed 后填入） |

### 15.9A.2 提交借款申请

`POST /api/merchant/prepay`  **权限**：`merchant.prepay.submit`

**成功后状态**：`pending_rate`（等租户设汇率后确认放款）。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `merchantType` | string | 是 | `pay` / `withdraw` |
| `usdtAmount` | decimal | 二选一 | 借款 USDT 数量 |
| `cnyAmount` | decimal | 二选一 | 期望到账 CNY（租户设汇率后重算） |
| `note` | string | 否 | 备注 |

```json
{
  "merchantType": "pay",
  "usdtAmount": "100",
  "note": "临时周转"
}
```

### 15.9A.3 提交还预付申请

`POST /api/merchant/prepay/repay`  **权限**：`merchant.prepay.submit`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `merchantType` | string | 是 | `pay` / `withdraw` |
| `repayMethod` | string | 是 | `usdt`（还U）或 `cny`（还CNY） |
| `usdtAmount` | decimal | 条件 | 还U时**必填** |
| `cnyAmount` | decimal | 条件 | 还CNY时**必填** |
| `note` | string | 否 | 备注 |

**还 U 示例**（提交后 → `pending_transfer`，须转账并 submit-transfer）：

```json
{
  "merchantType": "pay",
  "repayMethod": "usdt",
  "usdtAmount": "50"
}
```

**还 CNY 示例**（提交后 → `pending_rate`，等租户设汇率后确认）：

```json
{
  "merchantType": "pay",
  "repayMethod": "cny",
  "cnyAmount": "355.00"
}
```

### 15.9A.4 提交还U转账凭证

`PUT /api/merchant/prepay/{platformOrderNo}/submit-transfer`  **权限**：`merchant.prepay.submit`

**前置状态**：`pending_transfer`（仅还U订单） → **成功后** `pending_confirm`。

```json
{ "receiptUrl": "https://example.com/receipt.png" }
```

**前端建议**：预付记录列表可在同一菜单展示借款和还预付，通过 `orderType` 过滤 Tab。还U订单在 `pending_transfer` 状态显示「完成转账」按钮；还CNY订单不展示此按钮。

---

## 15.10 商户报表

> **权限要求**：查看 `merchant.report.view`，导出 `merchant.report.export`。

商户报表显示当前商户自身的代收/代付汇总统计（仅计成功订单），按类型分行展示。

### 15.10.1 查询商户报表

`GET /api/merchant/reports`

**查询参数**

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `startAt` | ISO-8601 datetime | 否 | 开始时间，默认今日 00:00 |
| `endAt` | ISO-8601 datetime | 否 | 结束时间，默认明日 00:00 |

**响应示例**

```json
[
  {
    "name": "代收汇总",
    "orderType": "代收",
    "totalCount": 80,
    "totalAmount": 40000.00,
    "totalFee": 400.00,
    "avgFee": 5.0000,
    "creditAmount": 40000.00,
    "debitAmount": 0.00
  },
  {
    "name": "代付汇总",
    "orderType": "代付",
    "totalCount": 20,
    "totalAmount": 10000.00,
    "totalFee": 100.00,
    "avgFee": 5.0000,
    "creditAmount": 0.00,
    "debitAmount": 10000.00
  }
]
```

**说明**：
- 仅关联代收商户时，只返回「代收」行；仅关联代付商户时，只返回「代付」行；两者均有则返回两行。
- `creditAmount`：商户代收成功金额（后台入款）；`debitAmount`：商户代付成功金额（后台扣款）。

### 15.10.2 导出商户报表

`GET /api/merchant/reports/export`

查询参数同 15.10.1，返回 Excel 文件（`Content-Disposition: attachment;filename*=UTF-8''商户报表.xlsx`）。
