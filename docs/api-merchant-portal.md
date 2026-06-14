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

### 15.11 代付订单详情

`GET /api/merchant/orders/withdraw/{platformOrderNo}` — 权限 `merchant.withdraw.view`，非本商户订单 `404 NOT_FOUND`。

### 15.12 导出代付订单 Excel

`GET /api/merchant/orders/withdraw/export`  
**权限**：`merchant.withdraw.export`。

查询参数与 15.10 列表接口完全相同（无需传分页参数），最多导出 **50000 条**。  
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
| `bizRef` | string | 模糊匹配业务单号 |
| `startAt` / `endAt` | ISO datetime | `operated_at` 范围 |

**响应** `records` 单条：
```json
{
  "id": 5001,
  "ownerType": "pay_merchant",
  "flowType": "credit",
  "changeScope": "balance",
  "amountBefore": 10000.00,
  "amountChange": 99.00,
  "amountAfter": 10099.00,
  "displayAmountBefore": 10000.00,
  "displayAmountChange": 99.00,
  "displayAmountAfter": 10099.00,
  "displayAmountUnit": "CNY",
  "bizType": "pay_credit",
  "bizRef": "P20260401001",
  "operatedAt": "2026-04-01T15:00:00"
}
```

> 列表「变动金额」三列请用 `displayAmount*` + `displayAmountUnit`，勿在 `changeScope=prepay_usdt` 时仍绑 `amount*`（还 U 还预付款时 `amountChange=0`）。规则见 [frontend_integration.md §账本流水列表](../frontend_integration.md#账本流水列表--变动金额三列展示必读)。

> 商户侧 **不透出** 操作人（operator）信息，避免暴露租户内部账号。

### 15.14 导出资金流水 Excel

`GET /api/merchant/ledger/export`  
**权限**：`merchant.ledger.export`。

查询参数与 15.13 相同（无需传分页参数），最多导出 **50000 条**。  
响应为 `.xlsx` 二进制流，文件名 `资金流水.xlsx`。

**导出列**：账户类型、流向、变动前余额（元）、变动金额（元）、变动后余额（元）、业务类型、关联单号、操作时间。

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

## 15.9 U 充值 / 还预付款（Merchant Portal）

> 所需权限：`merchant.usdt_recharge.view`（查看）、`merchant.usdt_recharge.submit`（提交/转账）

### 业务类型 `purpose`

| `purpose` | 含义 | 商户侧文案建议 |
|---|---|---|
| `recharge`（默认） | 充值上分 | 「充值」 |
| `repay_prepay` | 偿还预付款欠款 | 「还预付款」 |

还预付款时须额外传 `repayMethod`：

| `repayMethod` | 含义 | 商户操作流程 |
|---|---|---|
| `usdt` | 向平台 USDT 地址转账还款 | 设汇率 → 展示收款地址 → 转账 → 提交凭证 → 等租户确认 |
| `cny` | 从 CNY 余额扣款还款 | 设汇率 → 等租户确认（**无需转账**） |

### 订单状态与前端控制

**充值（`purpose=recharge`）** — 与租户端一致：

| 当前 `status` | 商户可展示操作 | 接口 |
|---|---|---|
| `pending_rate` | 无 | — |
| `pending_transfer` | 完成转账 | `PUT .../submit-transfer` |
| `pending_confirm` | 无 | — |

**还预付款 · 还 U** — 提交后直接进入 `pending_transfer`（**无需租户设汇率**），须 `submit-transfer`。

**还预付款 · 还 CNY** — 提交后 `pending_rate`，租户设汇率后进入 `pending_confirm`，**不展示**「完成转账」按钮。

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

**说明**：商户接口仅返回 `effectiveRate`（实际汇率 = 底价 + 上浮），不暴露 `usdtBaseRate`、`usdtMarkup`、`agentUsdtMarkup`、`agentProfit` 等内部定价字段（防止商户看到平台及代理的利润）。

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
      "purpose": "recharge",
      "repayMethod": null,
      "createdBy": "merchant",
      "createdAt": "2026-06-07T10:00:00"
    }
  ]
}
```

> **注意**：`effectiveRate` 已包含所有上浮，是商户实际收到的汇率；内部底价及利润字段仅租户端 API（`/api/usdt-recharge`）可见。

### 15.9.2 提交 U 充值申请

`POST /api/merchant/usdt-recharge`  **权限**：`merchant.usdt_recharge.submit`

**前置状态**：无（新建）。

**成功后状态**：

| `purpose` | `repayMethod` | 下一状态 |
|---|---|---|
| `recharge`（默认） | — | `pending_rate` |
| `repay_prepay` | `usdt` | `pending_transfer`（已下发收款地址，可直接转账） |
| `repay_prepay` | `cny` | `pending_rate`（等租户设汇率） |

**请求体**：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `merchantType` | string | 是 | `pay` 或 `withdraw` |
| `usdtAmount` | decimal | 二选一 | USDT 数量，须 **> 0**；与 `cnyAmount` 互斥 |
| `cnyAmount` | decimal | 二选一 | 期望金额（充值=期望上分 CNY；还 CNY=还款扣款 CNY） |
| `purpose` | string | 否 | `recharge`（默认）或 `repay_prepay` |
| `repayMethod` | string | 条件 | `purpose=repay_prepay` 时**必填**：`usdt` 或 `cny` |
| `note` | string | 否 | 备注 |

**请求体（填 USDT 金额）**：

```json
{
  "merchantType": "pay",
  "usdtAmount": "100",
  "note": "备注（可选）"
}
```

**请求体（填 CNY 期望上分金额）**：

```json
{
  "merchantType": "withdraw",
  "cnyAmount": "710",
  "note": "备注（可选）"
}
```

**请求体（还预付款 · 还 U）**：

```json
{
  "merchantType": "pay",
  "usdtAmount": "50",
  "purpose": "repay_prepay",
  "repayMethod": "usdt",
  "note": "还预付款"
}
```

**请求体（还预付款 · 还 CNY）**：

```json
{
  "merchantType": "pay",
  "cnyAmount": "13800",
  "purpose": "repay_prepay",
  "repayMethod": "cny"
}
```

**说明**：
- 决定上分到代收或代付余额。
- **充值**（`purpose=recharge`）仍支持「USDT 数量 / 期望上分 CNY」二选一。
- **还预付款**时金额字段与 `repayMethod` 绑定，**不要**再展示「填写方式」：`repayMethod=usdt` 只填 `usdtAmount`；`repayMethod=cny` 只填 `cnyAmount`（还款扣款人民币，设汇率后**不变**）。
- 商户提交时已填 `cnyAmount` 的订单，租户 `set-rate` 仅按汇率反算 `usdtAmount`，**不修改** `cnyAmount`。
- **未设汇率前响应字段**：还 CNY（`pending_rate`）仅返回 `cnyAmount`，`usdtAmount` 为 null；还 U（无 `effectiveRate`）仅返回 `usdtAmount`，`cnyAmount`/`effectiveRate` 为 null。
- 上浮字段下单时自动快照，**响应不返回**内部定价字段。

**常见错误**：

| HTTP | message 示例 |
|---|---|
| 400 | `merchantType 必须为 pay 或 withdraw` |
| 400 | `usdtAmount 或 cnyAmount 必须填写一个且大于0` |
| 400 | `purpose 必须为 recharge 或 repay_prepay` / `repayMethod 必须为 usdt 或 cny` |

### 15.9.3 提交转账凭证

`PUT /api/merchant/usdt-recharge/{platformOrderNo}/submit-transfer`  **权限**：`merchant.usdt_recharge.submit`

**路径参数**：`platformOrderNo` — 平台单号（必填）。

**前置状态**：`pending_transfer`（须为本商户订单；其他状态或跨商户返回 `400`/`403`）。

**成功后状态**：`pending_confirm`。

**请求体**（整个 body 可省略）：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `receiptUrl` | string | 否 | 转账回单 URL |

```json
{ "receiptUrl": "https://example.com/receipt.png" }
```

**说明**：
- 前端仅在 `pending_transfer` 行展示「完成转账」。
- 仅订单所属商户可操作。

**常见错误**：

| HTTP | message 示例 |
|---|---|
| 404 | `U充值订单不存在` |
| 403 | `无权操作该订单` |
| 400 | `订单当前状态为 xxx，不允许该操作` |

| 400 | `当前商户未绑定代收账户` / `当前商户未绑定代付账户` |

---

## 15.9A 预付借款（Merchant Portal）

> 所需权限：`merchant.prepay.view`、`merchant.prepay.submit`  
> 商户向平台申请「借 U」：租户确认后到账 CNY、增加 `prepayUsdt` 欠款。  
> **与 U 充值的「还预付款」不同**：借款走本模块；还款走 §15.9 且 `purpose=repay_prepay`。

### 15.9A.1 列表

`GET /api/merchant/prepay`  **权限**：`merchant.prepay.view`

查询参数：`pageNumber`、`pageSize`、`platformOrderNo`、`merchantType`、`status`、`startAt`、`endAt`（仅返回本商户订单）。

### 15.9A.2 提交借款申请

`POST /api/merchant/prepay`  **权限**：`merchant.prepay.submit`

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

**成功后** `status=pending_rate`；后续由租户在后台 `PUT /api/prepay/orders/{no}/set-rate` → `confirm`，商户侧无写操作直至 `completed`。

**说明**：商户接口仅返回 `effectiveRate`（实际汇率 = 底价 + 上浮），不暴露 `usdtBaseRate`、`usdtMarkup` 等内部定价字段。

**前端建议**：借款申请页与「预付记录」列表可合并为同一菜单；列表数据来自 `GET /api/merchant/prepay`，流水明细用 `GET /api/merchant/ledger?bizType=prepay_borrow`（可选）。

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
