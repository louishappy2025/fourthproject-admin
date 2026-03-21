# FourSide 前端对接 API 文档

> **Base URL**: `http://localhost:8080`  
> **认证方式**: JWT Bearer Token  
> **请求 Header**: `Authorization: Bearer <token>`  
> **时区**: 所有日期时间字段均为 **东八区（Asia/Shanghai）**，ISO-8601 格式（如 `"2026-03-20T15:30:00"`）  
> **分页响应通用结构**:
> ```json
> { "pageNumber": 1, "pageSize": 20, "totalRow": 100, "records": [...] }
> ```
> **注意**: 所有接口的入参和出参均使用 DTO，不直接暴露数据库实体类字段。

### 多租户（平台级）

- JWT 载荷含 **`tid`（租户 ID）**；登录成功响应中的 **`tenantId`** 与之对应。**超级管理员**账号在库中 `admin_user.tenant_id` 为空，登录后 **`tenantId` 为 `null`**，JWT 中无 `tid`。
- **租户内后台用户**（如 `admin`、`finance` 等，且绑定具体租户）：所有业务列表/详情由后端 **按 JWT 租户自动过滤**，请求中 **无需、也不应** 手动传 `tenantId` 来切换租户。
- **超级管理员**：可读 **跨租户** 业务列表与汇总（列表/详情不按租户过滤）；对 **租户业务数据**（商户、产品、通道、供应商、代理、订单、费率、系统配置等）的 **新增/修改/删除** 返回 **403**，须用 **对应租户的管理员账号** 操作。可使用 **`/api/platform/tenants`** 管理租户实体。
- **平台级角色与用户（总台自用）**：超级管理员可通过 **`/api/system/roles`**、**`/api/system/users`** 维护 **系统级角色**（`role.tenant_id = null`）与 **平台账号**（`admin_user.tenant_id = null`）。**POST 保存角色**：无 `id` 时创建系统级角色；带 `id` **仅允许** 更新系统级角色，改租户侧角色 **403**。内置 **`super_admin`** 角色不可删、不可改状态。**新建平台用户** 时 `roleId` 须为系统级角色，使用租户角色 **403**。租户管理员仅维护 **本租户** 角色与用户，**不得** 将 **`super_admin`** 赋给新用户（**403**）。建议前端总台对「租户侧角色」仅做只读展示，删除/启停入口仅面向系统级角色，避免误操作。
- **第三方回调**（如 `/api/thirdparty/pay/callback`）**不带 JWT**，平台根据订单上的 `tenant_id` 写入账本、补单日志等。

#### 控制台路由决策树

登录成功后，前端根据 `tenantId` 决定进入哪个控制台：

```
POST /api/auth/login
  ├─ tenantId == null  →  进入【超级管理员总台】
  │    可见模块：
  │      · 租户管理（/api/platform/tenants，需 super_admin）
  │      · 业务数据只读：商户 / 产品 / 通道 / 供应商 / 代理 / 订单 / 账单 / 分析 / 账本等（列表跨租户）
  │      · 平台角色与用户：/api/system/roles、/api/system/users（仅可操作「系统级角色」与「平台账号」，规则见下文）
  │    禁止/受限：上述业务模块的 POST/PUT/DELETE（403）；系统配置写入（403）
  └─ tenantId != null  →  进入【租户管理控制台】
       可见模块：本租户全套业务（供应商 / 商户 / 订单 / 账单 / 机器人等，含读写）
       禁止模块：/api/platform/tenants（403）
```

#### 接口权限矩阵

| 接口分类 | HTTP 方法 | 路径前缀示例 | 超级管理员 | 租户管理员 |
|---|---|---|---|---|
| 租户管理 | GET / POST / PUT / DELETE | `/api/platform/tenants/**` | ✅ 完整 CRUD（需 `super_admin`） | ❌ 403 |
| 业务数据（读） | GET | `/api/suppliers`, `/api/merchants`, `/api/pay/orders` 等 | ✅ 查看全部租户数据 | ✅ 仅本租户 |
| 业务数据（写） | POST / PUT / DELETE | `/api/suppliers`, `/api/merchants` 等 | ❌ 403 | ✅ 仅本租户 |
| 收银台下单 | POST | `/api/pay/cashier`, `/api/withdraw/cashier` | ✅（订单归属从商户继承） | ✅ 本租户 |
| 账单 / 分析 | GET | `/api/bills/**`, `/api/analytics/**` | ✅ 跨租户汇总 | ✅ 仅本租户 |
| 账本 | GET | `/api/ledger/**` | ✅ 跨租户 | ✅ 仅本租户 |
| 系统配置（读/写） | GET / POST / DELETE | `/api/system/config/**` | GET ✅ 跨租户；写 ❌ 403 | ✅ 仅本租户 |
| 角色 / 管理员用户 | GET | `/api/system/roles`, `/api/system/users` | ✅ 列表含全部租户 + 系统级 | ✅ 仅本租户 |
| 角色（写） | POST 等 | `/api/system/roles` | ✅ 仅 **新增** 系统级；**更新** 仅 `tenant_id=null` 的角色；❌ 改租户角色 403 | ✅ 本租户角色 |
| 管理员用户（写） | POST 等 | `/api/system/users` | ✅ 仅 **平台账号** + **系统级** `roleId`；❌ 使用租户角色 403 | ✅ 本租户用户；❌ 分配 `super_admin` 403 |
| 认证 | POST / GET / PUT | `/api/auth/**` | ✅ | ✅ |

> **注意**：`/api/system/config` 的 GET 接口现需要认证（JWT），未登录访问返回 401。
> 订单详情 `GET /api/pay/orders/{no}` 和 `GET /api/withdraw/orders/{no}` 对租户管理员做了越权保护，知道其他租户单号也无法访问（返回 404）。

---

## 1. 认证模块

### 1.1 登录
`POST /api/auth/login`

**请求体**:
```json
{ "username": "admin", "password": "123456" }
```

**响应（租户管理员）**:
```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9...",
  "message": "ok",
  "tenantId": 1
}
```

**响应（超级管理员）**:
```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9...",
  "message": "ok",
  "tenantId": null
}
```

`tenantId`：当前账号所属租户 ID；**超级管理员**为 `null`，前端应据此跳转至总台视图（见上方控制台路由决策树）。

### 1.2 获取当前用户信息
`GET /api/auth/me`  
需要登录。

**响应**（与 `AdminAuthContext` 一致）:
```json
{ "adminUserId": 1, "username": "admin", "roleCode": "admin", "tenantId": 1 }
```
`tenantId` 为 `null` 时表示超级管理员上下文。

---

## 1A. 租户管理（仅超级管理员）

基础路径：`/api/platform/tenants`  
**角色要求**：`super_admin`。

### 1A.1 分页列表
`GET /api/platform/tenants?pageNumber=1&pageSize=20&tenantCode=&tenantName=&status=`

### 1A.2 新增或编辑
`POST /api/platform/tenants`  
请求体（`TenantSaveReq`）：`tenantCode`、`tenantName`、`status`；编辑时带 `id`。

### 1A.3 启用/禁用
`PUT /api/platform/tenants/{id}/status`  
请求体：`{ "status": 1 }` 或 `0`（以服务端约定为准）。

### 1A.4 删除
`DELETE /api/platform/tenants/{id}`

---

## 2. 支付 / 代付收银台

### 2.1 创建支付订单
`POST /api/pay/cashier`

**请求体**:
```json
{
  "merchantId": 1,
  "merchantOrderNo": "M20260101001",
  "productIdentifier": "quick_pay",
  "amount": 100.00,
  "notifyUrl": "https://merchant.com/notify",
  "returnUrl": "https://merchant.com/return",
  "clientIp": "1.2.3.4",
  "isTest": 0
}
```

**响应**:
```json
{
  "platformOrderNo": "PAY20260101000001",
  "payUrl": "https://third-party.com/pay?...",
  "status": "pending"
}
```

### 2.2 创建代付订单
`POST /api/withdraw/cashier`

**请求体**:
```json
{
  "merchantId": 1,
  "merchantOrderNo": "W20260101001",
  "productIdentifier": "bank_transfer",
  "amount": 500.00,
  "bankCardNo": "6222020000001",
  "bankName": "建设银行",
  "accountName": "张三",
  "notifyUrl": "https://merchant.com/notify",
  "isTest": 0
}
```

### 2.3 第三方支付回调
`POST /api/thirdparty/pay/callback`

第三方直接调用，平台内部处理。

### 2.4 第三方代付回调
`POST /api/thirdparty/withdraw/callback`

### 2.5 订单补单
`POST /api/order/repair`

**请求体**:
```json
{ "platformOrderNo": "PAY20260101000001", "orderType": "pay" }
```

---

## 3. 支付管理

### 3.1 支付订单列表
`GET /api/pay/orders`

**查询参数**:
| 参数 | 类型 | 说明 |
|------|------|------|
| pageNumber | int | 页码，默认 1 |
| pageSize | int | 每页条数，默认 20 |
| platformOrderNo | string | 平台订单号（模糊） |
| merchantOrderNo | string | 商户订单号（模糊） |
| status | string | 状态（pending/success/failed/expired） |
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
  "productId": 2,
  "productName": "快捷支付",
  "supplierId": 3,
  "supplierName": "三方A",
  "channelId": 4,
  "channelName": "快捷通道A",
  "amount": 100.00,
  "realAmount": 100.00,
  "status": "success",
  "isTest": 0,
  "createdAt": "2026-03-20T15:30:00",
  "updatedAt": "2026-03-20T15:31:00"
}
```

### 3.2 支付订单详情
`GET /api/pay/orders/{platformOrderNo}`

响应结构同列表单条记录。

### 3.3 支付补单记录
`GET /api/pay/repair-logs`

**查询参数**: platformOrderNo、merchantOrderNo、status、startAt、endAt、pageNumber、pageSize

### 3.4 代付订单列表
`GET /api/withdraw/orders`

查询参数同支付订单列表。

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "platformOrderNo": "WIT20260101000001",
  "merchantOrderNo": "W20260101001",
  "merchantId": 1,
  "merchantName": "测试商户",
  "productId": 2,
  "productName": "银行转账",
  "supplierId": 3,
  "supplierName": "三方A",
  "channelId": 4,
  "channelName": "代付通道A",
  "amount": 500.00,
  "status": "success",
  "createdAt": "2026-03-20T15:30:00",
  "updatedAt": "2026-03-20T15:31:00"
}
```

### 3.5 代付订单详情
`GET /api/withdraw/orders/{platformOrderNo}`

### 3.6 代付补单记录
`GET /api/withdraw/repair-logs`

---

## 4. 商户管理

### 4.1 商户列表
`GET /api/merchants`

**查询参数**: pageNumber、pageSize、account（模糊）、agentId、status

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "account": "merchant001",
  "merchantName": "测试商户",
  "agentId": 2,
  "agentName": "代理A",
  "orderIpWhitelist": "1.2.3.4",
  "remindAmount": 1000.00,
  "status": 1,
  "orderEnabled": 1,
  "realtimeEnabled": 1,
  "createdAt": "2026-03-20T10:00:00"
}
```

### 4.2 商户详情
`GET /api/merchants/{id}`

响应结构同列表单条记录。

### 4.3 新增 / 更新商户
`POST /api/merchants`

**请求体** (新增时不传 id，更新时传 id):
```json
{
  "id": null,
  "account": "merchant001",
  "merchantName": "测试商户",
  "agentId": 1,
  "orderIpWhitelist": "1.2.3.4,5.6.7.8",
  "airplaneGroupId": 12345678,
  "remindAmount": 1000.00,
  "status": 1,
  "orderEnabled": 1,
  "realtimeEnabled": 1
}
```

### 4.4 商户启停
`PUT /api/merchants/{id}/status`

```json
{ "status": 1, "orderEnabled": 1, "realtimeEnabled": 0 }
```

### 4.5 删除商户
`DELETE /api/merchants/{id}`

### 4.6 商户费率列表
`GET /api/merchants/{id}/rates`

**响应**:
```json
[
  {
    "id": 1,
    "merchantId": 1,
    "productId": 2,
    "productName": "快捷支付",
    "merchantRate": 0.006,
    "agentRate": 0.004,
    "protectEnable": 0,
    "createdAt": "2026-03-20T10:00:00"
  }
]
```

### 4.7 设置商户费率
`POST /api/merchants/{id}/rate`

```json
{ "productId": 2, "merchantRate": 0.006, "agentRate": 0.004, "protectEnable": 0 }
```

---

## 5. 供应商管理

> **租户归属说明**：供应商与通道均归属于**当前登录租户**，由各租户独立维护，租户间不共享。超级管理员账号无法创建或修改供应商及通道（服务端返回 **403**），请使用对应租户的管理员账号操作。

### 5.1 供应商列表
`GET /api/suppliers`

**查询参数**: pageNumber、pageSize、supplierName（模糊）、status

> **注意**: 列表接口中 `secretKey` 字段脱敏为 `"***"`，详情接口返回完整值。

### 5.2 供应商详情
`GET /api/suppliers/{id}`

### 5.3 新增 / 更新供应商
`POST /api/suppliers`

```json
{
  "id": null,
  "supplierName": "三方A",
  "serviceName": "快捷支付",
  "merchantIdentifier": "XXXXX",
  "appId": "app001",
  "secretKey": "sk_xxx",
  "orderSubmitUrl": "https://api.supplier.com/pay",
  "queryStatusUrl": "https://api.supplier.com/query",
  "callbackUrl": "https://platform.com/thirdparty/pay/callback",
  "callbackType": "default",
  "callbackTimeoutMinutes": 30,
  "status": 1
}
```

### 5.4 供应商启停
`PUT /api/suppliers/{id}/status`

```json
{ "status": 1 }
```

### 5.5 删除供应商
`DELETE /api/suppliers/{id}`

---

## 6. 通道管理

> **租户归属说明**：通道归属于**当前登录租户**，与供应商一样由各租户独立维护。超级管理员账号无法创建或修改通道（服务端返回 **403**）。

### 6.1 通道列表
`GET /api/channels`

**查询参数**: pageNumber、pageSize、channelName（模糊）、channelCode（模糊）、supplierId、status、priorityStatus

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "supplierId": 2,
  "supplierName": "三方A",
  "channelName": "快捷通道A",
  "channelCode": "QUICK_A",
  "rate": 0.006,
  "weight": 100,
  "priorityStatus": 0,
  "singleFee": 0,
  "status": 1,
  "createdAt": "2026-03-20T10:00:00"
}
```

### 6.2 通道详情
`GET /api/channels/{id}`

### 6.3 新增 / 更新通道
`POST /api/channels`

```json
{
  "id": null,
  "supplierId": 1,
  "channelName": "快捷通道A",
  "channelCode": "QUICK_A",
  "rate": 0.006,
  "weight": 100,
  "priorityStatus": 0,
  "singleFee": 0,
  "status": 1
}
```

### 6.4 通道启停
`PUT /api/channels/{id}/status`

```json
{ "status": 1 }
```

### 6.5 通道优先切换
`PUT /api/channels/{id}/priority`

```json
{ "priorityStatus": 1 }
```

### 6.6 删除通道
`DELETE /api/channels/{id}`

---

## 7. 产品管理

### 7.1 产品列表
`GET /api/products`

**查询参数**: pageNumber、pageSize、productName（模糊）、productIdentifier（模糊）、status

### 7.2 产品详情
`GET /api/products/{id}`

### 7.3 新增 / 更新产品
`POST /api/products`

```json
{
  "id": null,
  "productName": "快捷支付",
  "productIdentifier": "quick_pay",
  "pollingStrategy": "weight",
  "status": 1
}
```

### 7.4 产品启停
`PUT /api/products/{id}/status`

```json
{ "status": 1 }
```

### 7.5 删除产品
`DELETE /api/products/{id}`

---

## 8. 账单模块

### 8.1 系统账单
`GET /api/bills/system`

**查询参数**: date（YYYY-MM-DD）

### 8.2 商户账单
`GET /api/bills/customer`

**查询参数**: merchantId、date

### 8.3 账本流水
`GET /api/ledger/transactions`

**查询参数**: pageNumber、pageSize、ownerType（merchant/supplier/agent）、ownerName（模糊）、bizType、bizRef（模糊）、startAt、endAt

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "ownerType": "merchant",
  "ownerId": 1,
  "flowType": "income",
  "amountBefore": 500.00,
  "amountChange": 100.00,
  "amountAfter": 600.00,
  "bizType": "pay_success",
  "bizRef": "PAY20260101000001",
  "operatorUsername": "system",
  "operatedAt": "2026-03-20T15:31:00"
}
```

### 8.4 调账记录
`GET /api/ledger/adjustments`

**查询参数**: pageNumber、pageSize、ownerType、ownerName、bizRef、startAt、endAt

### 8.5 预付记录
`GET /api/ledger/prepay`

**查询参数**: pageNumber、pageSize、ownerType、ownerName、bizRef、startAt、endAt

---

## 9. 数据分析

### 9.1 按产品统计
`GET /api/analytics/pay/products`

**查询参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| startAt | datetime | 否 | 开始时间（ISO 8601），默认今日 00:00 |
| endAt | datetime | 否 | 结束时间（ISO 8601），默认明日 00:00 |
| isTest | int | 否 | 是否测试单 |

### 9.2 按商户统计
`GET /api/analytics/pay/merchants`

查询参数同 9.1。

### 9.3 按供应商统计
`GET /api/analytics/pay/suppliers`

查询参数同 9.1。

### 9.4 按通道统计
`GET /api/analytics/pay/channels`

查询参数同 9.1。

---

## 10. 机器人管理员

### 10.1 列表
`GET /api/robot-admins`

**查询参数**: pageNumber、pageSize、account（模糊）

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "airplaneAccount": "bot_001",
  "remark": "主群机器人",
  "createdAt": "2026-03-20T10:00:00"
}
```

### 10.2 新增
`POST /api/robot-admins`

```json
{ "airplaneAccount": "bot_001", "remark": "主群机器人" }
```

### 10.3 删除
`DELETE /api/robot-admins/{id}`

---

## 11. 系统管理

> **总台 vs 租户（角色与用户）**  
> - **列表**：超级管理员 `GET` 返回 **全库** 角色与用户（含各租户 + 系统级）；租户管理员仅 **本租户**。  
> - **超级管理员写角色**：`POST /api/system/roles` **无 `id`** 时创建 **系统级角色**（服务端 `tenant_id = null`）；**带 `id` 更新** 时，**仅允许** 更新原本就是系统级的角色（否则 **403**）。内置 **`super_admin`** 角色不可删、不可改状态（**403**）。  
> - **超级管理员写用户**：`POST /api/system/users` 新建用户为 **平台账号**（`tenant_id = null`），**`roleId` 必须是系统级角色**（`role.tenant_id = null`），否则 **403**。  
> - **租户管理员写用户**：不得将 **`super_admin`** 赋给新用户（**403**）。  
> - **用户启停 / 重置密码**：超级管理员可对 **任意** `admin_user` 调用 `PUT /api/system/users/{id}/status` 与 `PUT .../reset-password`（跨租户运维）；租户管理员仅可操作 **本租户** 用户。  
> 前端总台可在「角色管理」中区分展示：系统级角色（供平台账号使用）与租户角色（列表可见但超管不可编辑）；新建平台用户时 `roleId` 下拉仅展示系统级角色。

### 11.1 角色列表
`GET /api/system/roles`

**查询参数**: pageNumber、pageSize、roleName（模糊）、roleCode（模糊）、status

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "roleName": "超级管理员",
  "roleCode": "super_admin",
  "status": 1,
  "createdAt": "2026-03-20T10:00:00"
}
```

### 11.2 新增 / 更新角色
`POST /api/system/roles`

```json
{ "id": null, "roleName": "运营", "roleCode": "operator", "status": 1 }
```

**说明**：租户管理员提交后角色归属 **当前租户**；超级管理员提交且无 `id` 时创建 **系统级角色**（供平台账号绑定）。超级管理员 **不得** 通过带 `id` 的 POST 修改 **租户侧** 角色。

### 11.3 角色启停
`PUT /api/system/roles/{id}/status`

```json
{ "status": 0 }
```

### 11.4 删除角色
`DELETE /api/system/roles/{id}`

### 11.5 用户列表
`GET /api/system/users`

**查询参数**: pageNumber、pageSize、username（模糊）、roleId、status

**响应示例**（`records` 内每条记录，不含密码字段）:
```json
{
  "id": 1,
  "tenantId": 1,
  "username": "admin",
  "roleId": 1,
  "roleName": "管理员",
  "roleCode": "admin",
  "status": 1,
  "lastLoginAt": "2026-03-20T15:00:00",
  "createdAt": "2026-03-01T10:00:00"
}
```

`tenantId`：**租户管理员** 为具体租户 ID；**平台账号（超级管理员等）** 为 `null`。

### 11.6 新增用户
`POST /api/system/users`

```json
{ "username": "operator1", "password": "Pass@1234", "roleId": 2 }
```

**说明**：租户管理员创建的用户归属 **当前租户**，`roleId` 须为本租户角色且 **不能** 为 `super_admin`。超级管理员创建 **平台用户**，`roleId` 须为 **系统级角色**（与内置 `super_admin` 等同为 `tenant_id` 空）。

### 11.7 用户启停
`PUT /api/system/users/{id}/status`

```json
{ "status": 0 }
```

### 11.8 重置用户密码
`PUT /api/system/users/{id}/reset-password`

```json
{ "newPassword": "NewPass@5678" }
```

### 11.9 代理列表
`GET /api/system/agents`

**查询参数**: pageNumber、pageSize、account（模糊）、status

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "account": "agent001",
  "balance": 5000.00,
  "status": 1,
  "createdAt": "2026-03-20T10:00:00"
}
```

### 11.10 新增 / 更新代理
`POST /api/system/agents`

```json
{ "id": null, "account": "agent001", "balance": 0, "status": 1 }
```

### 11.11 代理启停
`PUT /api/system/agents/{id}/status`

```json
{ "status": 1 }
```

### 11.12 删除代理
`DELETE /api/system/agents/{id}`

---

## 12. 系统配置

> **认证说明**：所有系统配置接口（含读接口）均需要有效 JWT（`Authorization: Bearer <token>`）。未登录访问返回 **401**。
> 系统配置属于**租户业务数据**，超级管理员账号无法写入（返回 **403**），读时可跨租户查看所有配置。

### 12.1 配置列表
`GET /api/system/config`  
需要认证。超管可见所有租户配置，租户管理员仅见本租户配置。

### 12.2 配置详情
`GET /api/system/config/{configKey}`  
需要认证。租户管理员越权访问其他租户的 key 返回 **404**。

### 12.3 新增 / 更新配置
`POST /api/system/config`

```json
{ "configKey": "site_title", "configValue": "FourSide" }
```

### 12.4 删除配置
`DELETE /api/system/config/{configKey}`

---

## 13. 机器人配置

### 13.1 配置列表
`GET /api/system/robots`

**响应示例**（数组，每项）:
```json
{
  "id": 1,
  "robotName": "主群机器人",
  "token": "bot:token_xxx",
  "internalGroupId": 12345678,
  "status": "running",
  "dailyCutTime": "00:00:00",
  "reminderIntervalHours": 1,
  "enableRepair": 1,
  "createdAt": "2026-03-20T10:00:00"
}
```

### 13.2 配置详情
`GET /api/system/robots/{id}`

### 13.3 新增 / 更新配置
`POST /api/system/robots`

```json
{
  "id": null,
  "robotName": "主群机器人",
  "token": "bot:token_xxx",
  "internalGroupId": 12345678,
  "status": "running",
  "dailyCutTime": "00:00:00",
  "reminderIntervalHours": 1,
  "sendFeeRateChange": 1,
  "enableAdSending": 0,
  "enableRepair": 1,
  "forwardSupplierReplyToMerchant": 0
}
```

### 13.4 删除配置
`DELETE /api/system/robots/{id}`

---

## 14. 系统安全

### 14.1 锁定 IP
`POST /api/security/ip-lock`

```json
{ "ip": "1.2.3.4", "lockedMinutes": 60 }
```
或指定截止时间:
```json
{ "ip": "1.2.3.4", "lockedUntil": "2026-03-20T10:00:00" }
```

### 14.2 查询 IP 锁定状态
`GET /api/security/ip-lock?ip=1.2.3.4`

**响应**:
```json
{ "ip": "1.2.3.4", "lockedUntil": "2026-03-20T10:00:00", "remainingSeconds": 3600 }
```

### 14.3 解锁 IP
`DELETE /api/security/ip-lock/{ip}`

---

## 15. 系统监控

### 15.1 登录日志
`GET /api/monitor/login-logs`

**查询参数**: pageNumber、pageSize、username（模糊）、ip（模糊）、loginType（success/fail）、userType、startAt、endAt

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "username": "admin",
  "ip": "127.0.0.1",
  "location": "本地",
  "osName": "Mac OS X",
  "loginType": "success",
  "userType": "admin",
  "loginAt": "2026-03-20T15:00:00",
  "createdAt": "2026-03-20T15:00:00"
}
```

### 15.2 操作日志
`GET /api/monitor/op-logs`

**查询参数**: pageNumber、pageSize、username（模糊）、ip（模糊）、bizType、opStatus（success/fail）、startAt、endAt

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "username": "admin",
  "ip": "127.0.0.1",
  "bizType": "merchant.create",
  "bizDescription": "create merchant",
  "opStatus": "success",
  "requestParams": "{\"account\":\"merchant001\"}",
  "operatedAt": "2026-03-20T15:00:00"
}
```

### 15.3 IP 锁定列表
`GET /api/monitor/ip-locks`

**查询参数**: pageNumber、pageSize、ip（模糊）

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "ip": "1.2.3.4",
  "lockedUntil": "2026-03-20T18:00:00",
  "operatorUserId": 1,
  "createdAt": "2026-03-20T15:00:00"
}
```

---

## 错误码说明

所有错误响应统一格式如下（不再返回 Spring Boot 默认的多字段结构）：

```json
{
  "code": "UNAUTHORIZED",
  "message": "invalid username or password"
}
```

| HTTP 状态 | code 字段 | 说明 |
|-----------|-----------|------|
| 200 | — | 成功 |
| 400 | BAD_REQUEST | 请求参数错误 |
| 401 | UNAUTHORIZED | 未认证 / Token 失效 |
| 403 | FORBIDDEN | 无权限 |
| 404 | NOT_FOUND | 资源不存在 |
| 500 | INTERNAL_ERROR | 服务器内部错误 |

> **前端建议**：统一读取响应体中的 `message` 字段展示给用户，不要同时读取 `error` 字段。

---

## 架构说明

- **认证**: JWT HS256，Token 在 Header 中携带，拦截器统一解析；载荷含 `uid`、`sub`、`role`、`tid`（租户 ID）。**超级管理员**无 `tid`，服务端 `tenantId` 为 `null`。
- **权限**: `@RequireRoles` 注解控制，`*` 表示任意登录用户均可访问；`/api/platform/tenants` 等需 `super_admin`
- **租户隔离**: 读接口在 Service 层按 `TenantScope.currentTenantIdOrNull()` 决定是否追加 `tenant_id` 条件；`null`（超管）不按租户过滤。**写租户业务** 通过 `requireTenantIdForWrite()`，超管恒为 **403**
- **时区**: 服务端统一使用 `Asia/Shanghai`（UTC+8），所有日期时间字段输出 ISO-8601 格式
- **分页**: 所有列表接口统一返回 `PageResp<T>` 结构
- **DTO 规范**: 所有接口入参使用 `*SaveReq` / `*PageRequest`，出参使用 `*Resp`，不直接暴露数据库实体
- **关联名称**: 订单、通道、商户等响应中自动补充关联名称（如 `merchantName`、`channelName` 等），前端无需二次查询
- **敏感字段**: 供应商列表中 `secretKey` 脱敏为 `"***"`，详情接口返回完整值；用户列表不返回密码哈希
- **三方对接**: Strategy Pattern（`ThirdPartyCallbackMapper` 接口 + Factory），新增三方只需实现接口并注册，无需修改核心流程
- **日志**: 所有写操作自动写入 `op_log`，登录事件写入 `login_log`
- **CORS**: 开发阶段已开放跨域，前端可直接对接
