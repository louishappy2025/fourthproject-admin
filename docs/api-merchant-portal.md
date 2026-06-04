> [← 返回总览](../frontend_integration.md)

# 商户控制台（Merchant Portal）

## 15. 商户端（Merchant Portal）

> **使用对象**：商户方的运营/财务人员（**非** 平台总台、**非** 租户管理员）。
>
> **角色**：`role_code = merchant_user`（新增）。此角色**只能**访问 `/api/merchant/**` 下的接口，**无法** 访问 `/api/pay/**`、`/api/withdraw/**`、`/api/system/**` 等后台接口（访问返回 **403**）。
>
> **账号与商户的绑定**：
> - `merchant_user` 是 **系统级封印角色**（`tenant_id = NULL` 单例，权限固定为 9 条 `merchant.*`），租户侧的角色列表 / 下拉 **不返回** 该角色。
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
| `merchant.bill.view` | 查看账单 | 预留，暂未实现 |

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
  "payRemindAmount": 500.00,
  "payOrderEnabled": 1,
  "payOrderIpWhitelist": "1.2.3.4,5.6.7.8",
  "withdrawMerchantId": 2,
  "withdrawMerchantName": "示例代付商户",
  "withdrawBalance": 5000.00,
  "withdrawRemindAmount": 200.00,
  "withdrawOrderEnabled": 1,
  "withdrawOrderIpWhitelist": null
}
```

> 若商户仅绑定了代收或代付单侧，另一侧的全部字段为 `null`。前端应据此隐藏相应模块。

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

### 15.6 代收订单列表

`GET /api/merchant/orders/pay`  
**权限**：`merchant.order.view`。

| 查询参数 | 类型 | 说明 |
|---|---|---|
| `pageNumber` | long | 默认 1 |
| `pageSize` | long | 默认 20 |
| `platformOrderNo` | string | 精确匹配 |
| `merchantOrderNo` | string | 精确匹配 |
| `status` | string | `pending` / `success` / `failed` / `expired` |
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
  "isTest": 0,
  "failReason": null,
  "callbackAt": "2026-04-01T15:00:00",
  "createdAt": "2026-04-01T14:59:00",
  "updatedAt": "2026-04-01T15:00:00"
}
```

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

### 15.9 代付订单列表

`GET /api/merchant/orders/withdraw`  
**权限**：`merchant.withdraw.view`。

查询参数与 15.6 相同。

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
  "isTest": 0,
  "failReason": null,
  "callbackAt": "2026-04-01T15:01:00",
  "createdAt": "2026-04-01T14:59:30",
  "updatedAt": "2026-04-01T15:01:00"
}
```

> `accountNo` 做 **部分脱敏**：保留前 4 位 + 后 4 位，中间 `****`。若原账号长度 ≤ 8 位则原样返回。

### 15.10 代付订单详情

`GET /api/merchant/orders/withdraw/{platformOrderNo}` — 权限 `merchant.withdraw.view`，非本商户订单 `404 NOT_FOUND`。

### 15.11 导出代付订单 Excel

`GET /api/merchant/orders/withdraw/export`  
**权限**：`merchant.withdraw.export`。

查询参数与 15.9 列表接口完全相同（无需传分页参数），最多导出 **50000 条**。  
响应为 `.xlsx` 二进制流，文件名 `代付订单.xlsx`。

**导出列**：平台订单号、商户订单号、收款银行、收款账户名、收款账号（脱敏）、金额（元）、商户费率、手续费（元）、订单状态、回调状态、测试单、失败原因、创建时间。

> 商户视角不包含 `cost`、`agentCommission`、`income` 及三方订单号等平台内部字段。

**按钮显示条件**：有 `merchant.withdraw.export` 权限时在代付订单列表顶部显示「导出 Excel」按钮。

### 15.12 资金流水

`GET /api/merchant/ledger`  
**权限**：`merchant.ledger.view`。

仅返回 `owner_type ∈ {pay_merchant, withdraw_merchant}` 且 `owner_id` = 当前商户 ID 的流水。

| 查询参数 | 类型 | 说明 |
|---|---|---|
| `pageNumber` / `pageSize` | long | 分页 |
| `side` | string | `pay` / `withdraw` / 留空表示两侧 |
| `bizType` | string | `pay_credit` / `withdraw_deduct` / `withdraw_refund` / `manual_adjust` / `prepay` |
| `bizRef` | string | 模糊匹配业务单号 |
| `startAt` / `endAt` | ISO datetime | `operated_at` 范围 |

**响应** `records` 单条：
```json
{
  "id": 5001,
  "ownerType": "pay_merchant",
  "flowType": "credit",
  "amountBefore": 10000.00,
  "amountChange": 99.00,
  "amountAfter": 10099.00,
  "bizType": "pay_income",
  "bizRef": "P20260401001",
  "operatedAt": "2026-04-01T15:00:00"
}
```

> 商户侧 **不透出** 操作人（operator）信息，避免暴露租户内部账号。

### 15.12 常见错误

| 场景 | HTTP | `code` | `message` |
|---|---|---|---|
| 商户用户访问 `/api/pay/**`、`/api/withdraw/**`、`/api/system/**` | 403 | FORBIDDEN | permission denied |
| 后台用户（非 `merchant_user`）访问 `/api/merchant/**` | 403 | FORBIDDEN | permission denied |
| 访问未绑定一侧的 `side`（如仅绑定 pay，却操作 withdraw） | 403 | FORBIDDEN | merchant not bound |
| 商户订单不属于当前登录商户 | 404 | NOT_FOUND | pay/withdraw order not found |
| 绑定商户被禁用后携旧 JWT 访问 | 401 | UNAUTHORIZED | merchant disabled |
