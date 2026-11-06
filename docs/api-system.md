> [← 返回总览](../frontend_integration.md)

# 系统与配置

## 9. Bot 用户命令权限

> **权限码**：`system.robot.manage`
>
> 控制哪些 Telegram 账号可以在群内使用哪些 Bot 命令。
> - `merchant_id = 0`：不限商户（该账号可对本租户内任意商户使用该命令）  
> - `merchant_id = 具体 ID`：仅限该商户（用于精细化授权）

### 9.0 动态命令列表（配置权限时用）
`GET /api/bot/user-commands/commands`

返回系统注册的所有**非公开**命令及其分类，供前端配置权限时展示下拉列表。

**查询参数**：

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `username` | string | | 飞机账号用户名；**传入后自动过滤该账号已有权限的命令**，下拉框只展示尚未授权的命令 |

> **使用建议**：打开"为某账号授权"弹窗时，带上该账号的 `username` 请求此接口，前端下拉框就不会出现已有权限的命令，避免重复授权。不传 `username` 时返回全部命令。

**响应示例**:
```json
[
  { "command": "ye",      "label": "/ye 查询商户余额",                  "description": "查询商户余额",          "category": "MERCHANT_QUERY", "categoryDisplayName": "商户查询" },
  { "command": "dfcd",    "label": "/dfcd 查询代付订单",                 "description": "查询代付订单",          "category": "MERCHANT_QUERY", "categoryDisplayName": "商户查询" },
  { "command": "dfrb",    "label": "/dfrb 查询代付日报",                 "description": "查询代付日报",          "category": "MERCHANT_QUERY", "categoryDisplayName": "商户查询" },
  { "command": "dfback",  "label": "/dfback 代付回单查询（成功订单）",    "description": "代付回单查询（成功订单）", "category": "MERCHANT_QUERY", "categoryDisplayName": "商户查询" },
  { "command": "dffl",    "label": "/dffl 查询代付费率",                 "description": "查询代付费率",          "category": "MERCHANT_QUERY", "categoryDisplayName": "商户查询" },
  { "command": "dscd",    "label": "/dscd 查询代收订单",                 "description": "查询代收订单",          "category": "MERCHANT_QUERY", "categoryDisplayName": "商户查询" },
  { "command": "dsrb",    "label": "/dsrb 查询代收日报",                 "description": "查询代收日报",          "category": "MERCHANT_QUERY", "categoryDisplayName": "商户查询" },
  { "command": "dsfl",    "label": "/dsfl 查询代收费率",                 "description": "查询代收费率",          "category": "MERCHANT_QUERY", "categoryDisplayName": "商户查询" },
  { "command": "bindsh",  "label": "/bindsh 绑定商户到当前群",            "description": "绑定商户到当前群",       "category": "ADMIN",          "categoryDisplayName": "管理" },
  { "command": "unbindsh","label": "/unbindsh 解绑商户与当前群",          "description": "解绑商户与当前群",       "category": "ADMIN",          "categoryDisplayName": "管理" },
  { "command": "shlist",  "label": "/shlist 查询当前群绑定的商户列表",     "description": "查询当前群绑定的商户列表", "category": "ADMIN",          "categoryDisplayName": "管理" }
]
```

> **前端使用建议**：下拉 select option 直接用 `label` 字段展示；选中后提交 `command` 字段的值。

> **命令分类说明**：
> | 分类 | 含义 | merchant_id 建议 |
> |---|---|---|
> | `PUBLIC` | 无需权限（help/chatid/usdt/okxs），不会出现在此列表 | — |
> | `MERCHANT_QUERY` | 查询余额、订单、费率、日报 | 0（不限）或具体商户 ID |
> | `MERCHANT_OP` | 下单等写操作 | 0 或具体商户 ID |
> | `TENANT_OP` | 余额增减等租户级操作 | 填 0 |
> | `ADMIN` | 绑群、Bot 管理 | 填 0 |

### 9.1 账号分页列表（列表页）
`GET /api/bot/user-commands/users`

**查询参数**：

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `username` | string | | 用户名关键词，模糊搜索 |
| `pageNumber` | int | | 页码，从 1 开始，默认 1 |
| `pageSize` | int | | 每页条数，默认 20 |

**响应示例**（标准分页结构）:
```json
{
  "pageNumber": 1,
  "pageSize": 20,
  "totalRow": 3,
  "totalPage": 1,
  "records": [
    { "telegramUsername": "alice",   "commandCount": 9, "lastGrantedAt": "2026-07-09T18:07:40" },
    { "telegramUsername": "bob",     "commandCount": 3, "lastGrantedAt": "2026-07-09T17:30:00" },
    { "telegramUsername": "charlie", "commandCount": 1, "lastGrantedAt": "2026-07-09T16:00:00" }
  ]
}
```

点击账号行后，调用下面的**权限明细**接口展示该账号拥有的具体命令。

### 9.2 查询账号权限明细（详情页）
`GET /api/bot/user-commands/user/{username}`

**响应示例**:
```json
[
  { "id": 1, "telegramUsername": "alice", "command": "ye",   "merchantId": 0,   "merchantAccount": null,      "remark": "不限商户",  "createdAt": "2026-07-09T18:07:40" },
  { "id": 2, "telegramUsername": "alice", "command": "dfcd", "merchantId": 123, "merchantAccount": "M-abc123", "remark": "仅限商户",  "createdAt": "2026-07-09T18:07:40" }
]
```

| 字段 | 说明 |
|---|---|
| `merchantId` | `0` = 不限商户；具体数字 = 仅限该商户 ID |
| `merchantAccount` | 对应商户的账号（`withdraw_merchant.account`）；`merchantId = 0` 时为 `null` |

### 9.3 批量授予权限
`POST /api/bot/user-commands/batch`

一次为**一个或多个账号**、同一商户范围授予多条命令权限。

```json
{
  "telegramUsernames": ["alice", "bob", "charlie"],
  "commands": ["ye", "dfcd", "dffl", "dfrb", "dfback"],
  "merchantId": 0,
  "remark": "初始化授权"
}
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `telegramUsernames` | string[] | ✅ | Telegram 用户名列表，含 @ 或不含均可，支持同时授权多人 |
| `commands` | string[] | ✅ | 命令名列表，不能为空 |
| `merchantId` | number | | `0` 或不传 = 不限商户；具体数字 = 仅限该商户 ID |
| `remark` | string | | 备注（统一应用到所有条目） |

> 幂等：已存在的条目直接跳过，不影响其他条目写入。

**响应**：`BotUserCommandResp[]` 扁平列表，包含所有用户所有命令的授权结果，每条含 `telegramUsername` 字段，前端可按需分组展示。

### 9.4 撤销单条权限
`DELETE /api/bot/user-commands/{id}`

### 9.5 撤销某用户全部权限
`DELETE /api/bot/user-commands/user/{username}`

---

## 10. 系统管理

> **总台 vs 租户（角色与用户）**  
> - **列表**：超级管理员 `GET` 返回 **全库** 角色与用户（含各租户 + 系统级）；租户管理员仅 **本租户**。  
> - **超级管理员写角色**：`POST /api/system/roles` **无 `id`** 时创建 **系统级角色**（服务端 `tenant_id = null`）；**带 `id` 更新** 时，**仅允许** 更新原本就是系统级的角色（否则 **403**）。内置 **`super_admin`** 角色不可删、不可改状态（**403**）。  
> - **超级管理员写用户**：`POST /api/system/users` 新建用户为 **平台账号**（`tenant_id = null`），**`roleId` 必须是系统级角色**（`role.tenant_id = null`），否则 **403**。  
> - **租户管理员写用户**：不得将 **`super_admin`** 赋给新用户（**403**）。  
> - **用户启停 / 重置密码**：超级管理员可对 **任意** `admin_user` 调用 `PUT /api/system/users/{id}/status` 与 `PUT .../reset-password`（跨租户运维）；租户管理员仅可操作 **本租户** 用户。  
> 前端总台可在「角色管理」中区分展示：系统级角色（供平台账号使用）与租户角色（列表可见但超管不可编辑）；新建平台用户时 `roleId` 下拉仅展示系统级角色。

### 10.1 角色选项列表（下拉专用）
`GET /api/system/roles/options`

**无需参数**，返回所有启用中（status=1）的角色，用于**新增/编辑管理员**时的角色下拉选择。

**响应示例**:
```json
[
  { "id": 1, "roleName": "超级管理员", "roleCode": "super_admin", "status": 1 },
  { "id": 2, "roleName": "运营", "roleCode": "operator", "status": 1 }
]
```

### 10.2 角色列表（分页）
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

### 10.2 新增角色
`POST /api/system/roles`（权限 `system.role.create`）

```json
{ "roleName": "运营", "roleCode": "operator", "status": 1 }
```

**说明**：租户管理员提交后角色归属 **当前租户**；超级管理员提交时创建 **系统级角色**（供平台账号绑定）。不要传 `id`，后端已忽略。

### 10.2A 更新角色
`PUT /api/system/roles/{id}`（权限 `system.role.update`）

```json
{ "roleName": "运营（改名）", "roleCode": "operator", "status": 1 }
```

**说明**：超级管理员 **仅允许** 更新系统级角色（`role.tenant_id = null`）；修改租户侧角色 → **403**。

### 10.3 角色启停
`PUT /api/system/roles/{id}/status`

```json
{ "status": 0 }
```

### 10.4 删除角色
`DELETE /api/system/roles/{id}`

### 10.5 用户列表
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
  "merchantAccount": null,
  "status": 1,
  "lastLoginAt": "2026-03-20T15:00:00",
  "createdAt": "2026-03-01T10:00:00"
}
```

| 字段 | 说明 |
|---|---|
| `tenantId` | **租户管理员** 为具体租户 ID；**平台账号（超级管理员等）** 为 `null` |
| `merchantAccount` | **商户用户** 绑定的商户账号（`pay_merchant.account` / `withdraw_merchant.account`）；其他角色为 `null` |

### 10.6 新增用户
`POST /api/system/users`

此接口仅用于创建 **总台/租户级管理员**（如 admin、财务等）。**商户登录账号请使用 [§10.10 新增商户登录账号](#1010-新增商户登录账号)**，不要从这里创建。

```json
{ "username": "operator1", "password": "Pass@1234", "roleId": 2 }
```

**说明**：
- 租户管理员创建的用户归属 **当前租户**，`roleId` 须为本租户角色且 **不能** 为 `super_admin`。超级管理员创建 **平台用户**，`roleId` 须为 **系统级角色**（与内置 `super_admin` 等同为 `tenant_id` 空）；如需为指定租户创建用户，额外传 `tenantId`。
- 传入的 `roleId` 若对应 **系统级封印角色** `merchant_user` → 后端返回 `403 FORBIDDEN`: `merchant_user role must be assigned via POST /api/system/merchant-users`。
- 列表 `GET /api/system/roles` 与下拉 `GET /api/system/roles/options` 已经帮你过滤掉 `merchant_user`，正常流程下前端看不到它。

### 10.6.1 新增商户登录账号
`POST /api/system/merchant-users`

**权限**：`system.user.create`（与新建普通管理员一致）。

**请求体**：
```json
{
  "username": "merchant_u1",
  "password": "Pass@1234",
  "merchantAccount": "acct-001",
  "tenantId": null
}
```

**字段说明**：

| 字段 | 必填 | 说明 |
|---|---|---|
| `username` | ✅ | 登录用户名，租户维度唯一 |
| `password` | ✅ | 明文密码，后端以 SHA-256 存储 |
| `merchantAccount` | ✅ | 绑定商户账号，必须在目标租户下存在 **启用态** 的 `pay_merchant.account` 或 `withdraw_merchant.account`（至少一个），否则 `400 BAD_REQUEST` |
| `tenantId` | 超管必填 / 租户管理员忽略 | 超级管理员必须指定目标租户；租户管理员此字段被忽略，强制为自身租户 |

**响应**：与 [§10.5 用户列表](#105-用户列表) 中的单个元素同构；`roleCode = "merchant_user"`、`roleId` 为系统级固定 ID、`merchantAccount` 非空。

**为什么单独拉一个接口**：

- `merchant_user` 是 **系统级封印角色**（`tenant_id = NULL` 全局单例，类似 `super_admin`），权限固定为 **21 条 `merchant.*`**（含 `merchant.self.*`、`merchant.order.*`、`merchant.withdraw.*`、`merchant.ledger.*`、`merchant.bill.*`、`merchant.system.*`、`merchant.usdt_recharge.*`），不接受修改。
- 租户侧的角色列表 / 下拉中不返回该角色，避免租户管理员误选、误改、误删；创建商户登录账号走此独立端点，后端自动绑定到固定角色。
- 若前端同时拥有 `system.user.manage` 权限，建议在"用户管理"模块下单独列一个"商户登录账号"入口调用此接口。

**相关错误**：

| 场景 | HTTP | message |
|---|---|---|
| `merchantAccount` 为空 | 400 | `merchantAccount required` |
| `merchantAccount` 在目标租户没有启用商户 | 400 | `merchantAccount not bound to any enabled pay/withdraw merchant in tenant` |
| 超管调用未传 `tenantId` | 400 | `targetTenantId required when super admin creates merchant user` |
| 全局 `merchant_user` 角色缺失（未执行 migration） | 500 | `global merchant_user role not seeded; run db/migration-merchant-user.sql` |

### 10.7 用户启停
`PUT /api/system/users/{id}/status`

```json
{ "status": 0 }
```

### 10.8 重置用户密码（管理员操作）
`PUT /api/system/users/{id}/reset-password`

需要 `system.user.reset_password` 权限。**由管理员直接设置新密码，无需提供旧密码**，适用于用户忘记密码的场景。

```json
{ "newPassword": "NewPass@5678" }
```

> - **超级管理员**可对任意租户下的任意账号重置密码（跨租户运维）。
> - **租户管理员**只能重置**本租户内**的用户密码，操作其他租户用户返回 **403**。
> - 修改成功返回 `200`，无响应体。
>
> **另见 [1.3 修改当前用户密码](api-overview.md#13-修改当前用户密码自助)**：用户自行修改密码（需提供旧密码），总台和租户账号均可调用。

### 10.8b 重置用户谷歌验证（管理员操作）
`DELETE /api/system/users/{id}/google`

需要 `system.user.reset_google` 权限。清除用户的 Google Authenticator 绑定（将 `google_key` 置空）。  
重置后，该用户**下次登录**会重新触发绑定二维码流程。

无请求体，成功返回 `200 OK` 无响应体。

> - **超级管理员**可重置任意租户下任意账号的谷歌验证。
> - **租户管理员**只能重置**本租户内**用户的谷歌验证，操作其他租户用户返回 **403**。

### 10.8c 删除管理员账号
`DELETE /api/system/users/{id}`

**权限**：`system.user.delete`

删除指定管理员账号，**操作人必须在请求体中提供自己的谷歌验证码**完成二次鉴权，防止误操作或越权。

**请求体**：
```json
{ "googleCode": "123456" }
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `googleCode` | string | 是 | 操作人自己的 Google Authenticator 当前 6 位验证码 |

成功返回 `200 OK` 无响应体。

**限制**：
- 不能删除**自己**（返回 **403**）
- 不能删除**超级管理员**账号（返回 **403**）
- **租户管理员**只能删除**本租户**内的用户，跨租户返回 **404**
- 操作人未绑定谷歌验证器时返回 **403**

**常见错误**：

| HTTP 状态码 | message | 说明 |
|---|---|---|
| 400 | 请输入谷歌验证码 | 请求体中 `googleCode` 为空 |
| 403 | 谷歌验证码错误，请重试 | 验证码不正确 |
| 403 | 操作人未绑定谷歌验证器，无法执行此操作 | 操作人尚未完成谷歌绑定 |
| 403 | 不能删除自己的账号 | 目标用户就是当前登录用户 |
| 403 | 超级管理员账号不可删除 | 目标为超管账号 |
| 404 | 管理员用户不存在 | 目标用户不存在或跨租户 |

### 10.9 代理选项列表（下拉专用）
`GET /api/system/agents/options`

| 参数 | 类型 | 说明 |
|---|---|---|
| `includeDisabled` | boolean | 是否包含已禁用代理，默认 `false`。**订单查询页**传 `true`；新增/编辑商户时不传 |

**响应示例**:
```json
[
  { "id": 1, "account": "agent001", "balance": 5000.00, "status": 1 }
]
```

### 10.10 代理列表（分页）
`GET /api/system/agents`

**查询参数**: pageNumber、pageSize、account（模糊）、status

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "account": "agent001",
  "balance": 5000.00,
  "payRate": 0.003,
  "withdrawRate": 0.004,
  "usdtMarkup": 0.20,
  "status": 1,
  "statusName": "启用",
  "remark": "VIP代理",
  "createdAt": "2026-03-20T10:00:00"
}
```

> **费率字段说明**
> | 字段 | 含义 |
> |---|---|
> | `payRate` | 代收代理佣金费率（小数，如 `0.003` = 0.3%）；下单时快照到订单的 `agentRate` |
> | `withdrawRate` | 代付代理佣金费率（小数）；逻辑同上 |
> | `usdtMarkup` | U充值汇率上浮（如 `0.20` 表示代理在商户上浮之上再加 0.2 元/USDT）；差值即代理利润 |

### 10.10 新增代理
`POST /api/system/agents`（权限 `system.agent.create`）

### 10.10b 编辑代理
`PUT /api/system/agents/{id}`（权限 `system.agent.update`）

> **代理无独立详情接口（无 `GET /{id}`）**，编辑前所需数据直接取自 `GET /api/system/agents` 列表中的对应记录。列表已返回全部可编辑字段（`payRate`、`withdrawRate`、`usdtMarkup`、`balance`、`status`、`remark`）。
>
> PUT 时仅传需要修改的字段即可，未传字段保留数据库原值（MyBatis-Flex 默认忽略 null）。`password` 不传时密码不变。

```json
{
  "account": "agent001",
  "balance": 0,
  "payRate": 0.003,
  "withdrawRate": 0.004,
  "usdtMarkup": 0.20,
  "status": 1,
  "remark": "备注（可选）"
}
```

### 10.11 更新代理备注
`PUT /api/system/agents/{id}/remark`（权限 `system.agent.update`）

**请求体**:
```json
{ "remark": "VIP代理" }
```

> `remark` 传 `null` 时清空备注。此接口为列表页独立"备注"按钮专用，不走完整编辑表单。

### 10.12 代理启停
`PUT /api/system/agents/{id}/status`

```json
{ "status": 1 }
```

### 10.13 删除代理
`DELETE /api/system/agents/{id}`

---

## 10.11 商户分组（`/api/system/merchant-groups`）

商户分组用于批量绑定代收/代付通道，避免运营逐一为商户分配通道。商户下单时路由优先级：**商户直接绑定通道 → 商户所属分组通道 → 产品级通道兜底**。

### 10.11.0 商户分组下拉（新增/编辑商户时用）
`GET /api/system/merchant-groups/options`

无需特定权限（`@RequireRoles("*")`）。返回当前租户所有**启用中**的分组列表，用于新增/编辑代收/代付商户时选择所属分组。

**响应示例**：
```json
[
  {"id": 1, "groupName": "VIP商户组", "description": "高频大额商户", "status": 1, "statusName": "启用",
   "payMerchantCount": 5, "withdrawMerchantCount": 3, "createdAt": "2026-10-01T00:00:00"}
]
```

### 10.11.1 商户分组列表（分页）
`GET /api/system/merchant-groups`（权限 `system.merchant_group.view`）

**查询参数**：pageNumber、pageSize、groupName（模糊）、status（1启用/0停用）

**响应示例**（records 内每条）：
```json
{
  "id": 1,
  "groupName": "VIP商户组",
  "description": "高频大额商户",
  "status": 1,
  "statusName": "启用",
  "payMerchantCount": 5,
  "withdrawMerchantCount": 3,
  "createdAt": "2026-10-01T00:00:00",
  "updatedAt": "2026-10-24T00:00:00"
}
```

### 10.11.2 新增商户分组
`POST /api/system/merchant-groups`（权限 `system.merchant_group.create`）

**请求体**：
```json
{"groupName": "VIP商户组", "description": "高频大额商户", "status": 1}
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `groupName` | string | 是 | 分组名称，同租户内唯一 |
| `description` | string | 否 | 备注说明 |
| `status` | number | 否 | 1=启用（默认），0=停用 |

### 10.11.3 编辑商户分组
`PUT /api/system/merchant-groups/{id}`（权限 `system.merchant_group.update`）

请求体同新增（无需传 id）。

### 10.11.4 删除商户分组
`DELETE /api/system/merchant-groups/{id}`（权限 `system.merchant_group.delete`）

> ⚠️ 如果分组下还有代收或代付商户，则拒绝删除，前端需提示用户先将商户改为其他分组或清空分组。

**常见错误**：

| HTTP | message | 原因 |
|---|---|---|
| 400 | 该分组下还有 N 个代收商户，请先移除后再删除 | 分组下仍有商户 |
| 400 | 该分组下还有 N 个代付商户，请先移除后再删除 | 分组下仍有代付商户 |

---

### 10.11.5 查询分组已绑定的代收通道
`GET /api/system/merchant-groups/{id}/pay-channels`（权限 `system.merchant_group.view`）

**响应示例**：
```json
[
  {"id": 1, "groupId": 1, "channelId": 10, "channelName": "AB支付-银行卡",
   "productId": null, "productName": null, "weight": 5, "createdAt": "2026-10-01T00:00:00"}
]
```

> 代收通道无 `productId`/`productName`（为 null）；代付通道有这两个字段。

### 10.11.6 批量绑定代收通道到分组
`POST /api/system/merchant-groups/{id}/pay-channels/batch-bind`（权限 `system.merchant_group.update`）

```json
{"channelIds": [10, 11, 12], "weight": 5}
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `channelIds` | number[] | 是 | 代收通道 ID 列表 |
| `weight` | number | 否 | 权重（默认 1，范围 1~10000） |
| `productId` | - | - | 代收无需此字段 |

已绑定的通道会更新权重（幂等操作）。

### 10.11.7 批量解绑代收通道
`DELETE /api/system/merchant-groups/{id}/pay-channels/batch-unbind`（权限 `system.merchant_group.update`）

**请求体**：`[10, 11]`（channelId 数组）

---

### 10.11.8 查询分组已绑定的代付通道
`GET /api/system/merchant-groups/{id}/withdraw-channels`（权限 `system.merchant_group.view`）

响应格式同代收，但含 `productId`/`productName`。

### 10.11.9 批量绑定代付通道到分组
`POST /api/system/merchant-groups/{id}/withdraw-channels/batch-bind`（权限 `system.merchant_group.update`）

```json
{"productId": 2, "channelIds": [20, 21], "weight": 3}
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `productId` | number | 是 | 产品 ID（代付必填） |
| `channelIds` | number[] | 是 | 代付通道 ID 列表 |
| `weight` | number | 否 | 权重（默认 1） |

### 10.11.10 批量解绑代付通道
`DELETE /api/system/merchant-groups/{id}/withdraw-channels/batch-unbind`（权限 `system.merchant_group.update`）

```json
{"productId": 2, "channelIds": [20, 21]}
```

---

## 11. 配置中心（System Config）

配置项分为两个作用域：

- **平台级（`scope=platform`）**：影响整个系统的全局配置（如机器人总开关、登录失败锁定阈值），仅总台超管可读写，权限码 `system.config.platform_manage`。
- **租户级（`scope=tenant`）**：每个租户独立维护（如本租户的回调超时时长、通知频率），由租户管理员维护，权限码 `system.config.tenant_manage`。

> **认证说明**：所有配置中心接口（含读接口）均需要有效 JWT。未登录访问返回 **401**。
>
> **权限**：
> - `/api/system/config/platform/**` 需要 `system.config.platform_manage`（仅 super_admin 可持有）。
> - `/api/system/config/tenant/**` 需要 `system.config.tenant_manage`（租户 admin 默认拥有）。

### 配置项数据结构

```json
{
  "id": 1,
  "scope": "platform",                   // platform / tenant
  "tenantId": null,                       // platform 时为 null；tenant 时为本租户 id
  "configGroup": "feature",               // 分组：feature / limit / notify / security / display / general
  "configKey": "feature.telegram_bot_enabled",
  "configName": "Telegram 机器人总开关",   // 中文展示名
  "configValue": "true",                  // 字符串形式存储；前端按 valueType 解析
  "valueType": "boolean",                 // boolean / int / decimal / string / json
  "defaultValue": "true",                 // 用于"恢复默认"按钮
  "description": "关闭后所有租户机器人停止运行",
   "uiWidget": "switch",
   // 前端控件类型：text/textarea/number/password/radio/select/switch/time/json
   "uiOptions": null,
   // radio/select 候选项 JSON 字符串：[{label,value}]
   "uiProps": "{\"min\":1,\"max\":10}",
   // 控件属性 JSON 字符串：placeholder/min/max/step/unit...
  "sensitive": 0,                          // 1 = 敏感，列表脱敏为 ***
  "sortOrder": 110,                        // 组内排序
  "updatedByUsername": "superadmin",
  "updatedAt": "2026-05-06T10:00:00",
  "createdAt": "2026-05-06T10:00:00"
}
```

> **类型校验**：upsert 时后端按 `valueType` 校验 `configValue`。`boolean` 仅接受 `"true"/"false"`，`int` 必须是整数，`decimal` 必须是合法 BigDecimal，`json` 必须是合法 JSON，校验失败返回 **400**。

### 平台级配置（仅总台超管）

| Method | Path | 说明 |
|---|---|---|
| GET    | `/api/system/config/platform?group={group}` | 列表，可按 `group` 过滤 |
| GET    | `/api/system/config/platform/{configKey}` | 详情；不存在返回 **404** |
| POST   | `/api/system/config/platform` | 新增/更新（按 `configKey` upsert） |
| PUT    | `/api/system/config/platform/{configKey}/reset` | 恢复默认值（写回 `defaultValue`） |
| DELETE | `/api/system/config/platform/{configKey}` | 删除 |

### 租户级配置（租户管理员）

| Method | Path | 说明 |
|---|---|---|
| GET    | `/api/system/config/tenant?group={group}` | 列表（仅本租户） |
| GET    | `/api/system/config/tenant/{configKey}` | 详情 |
| POST   | `/api/system/config/tenant` | 新增/更新 |
| PUT    | `/api/system/config/tenant/{configKey}/reset` | 恢复默认值 |
| DELETE | `/api/system/config/tenant/{configKey}` | 删除 |

### 前端渲染约定

系统配置采用 **Schema 驱动 UI** 设计：后端每条记录携带完整渲染元数据，前端无需硬编码 configKey，只需按 `uiWidget` 渲染对应控件：

| `uiWidget` 值 | 渲染控件 | 说明 |
|---|---|---|
| `switch`   | 开关 | `configValue` 为 `"true"/"false"` |
| `text`     | 单行文本框 | — |
| `textarea` | 多行文本框 | `uiProps.maxlength` 限制长度 |
| `number`   | 数字输入框 | 读 `uiProps.min/max/step/unit` |
| `password` | 密码框 | 列表响应中脱敏为 `***` |
| `radio`    | 单选 | 选项来自 `uiOptions`（JSON 数组） |
| `select`   | 下拉 | 选项来自 `uiOptions`（JSON 数组） |
| `json`     | JSON 编辑器 | 读 `uiProps.mode`（如 `array_number`） |

**保存流程**（前端只传 `configValue`，无需重复传元数据）：

```json
POST /api/system/config/tenant
{
  "configKey": "usdt_wallet_address",
  "configValue": "TRC20xxxxxx"
}
```

> 已存在记录时仅 `configValue` 必传，元数据字段不传则保持原值。

### 上传请求体（完整，首次手动创建时使用）

```json
{
  "configKey": "feature.bot_quote_reply",
  "configValue": "true",
  "configGroup": "feature",
  "configName": "机器人引用回复",
  "valueType": "boolean",
  "defaultValue": "true",
  "description": "关闭后机器人不再使用 Telegram 引用模式",
  "uiWidget": "switch",
  "uiOptions": null,
  "uiProps": null,
  "sensitive": 0,
  "sortOrder": 100
}
```

### 默认平台级配置（schema 自带 9 条）

| 分组 | configKey | 类型 | 默认值 | 说明 |
|---|---|---|---|---|
| feature  | `feature.telegram_bot_enabled` | boolean | `true`  | Telegram 机器人总开关 |
| feature  | `feature.auto_cancel_enabled`  | boolean | `true`  | 代付自动撤单总开关 |
| feature  | `feature.google_2fa_required`  | boolean | `false` | 总台登录是否强制 Google 2FA |
| feature  | `platform.maintenance.enabled` | boolean | `false` | **平台维护模式开关**：开启后除超管外所有入口（租户后台/商户后台/代理后台/商户 API）均被拒绝，返回 503 |
| feature  | `platform.maintenance.message` | string  | `null`  | 平台维护提示文案（留空使用默认文案「平台正在维护中，暂停服务，请稍后再试」） |
| security | `security.login_max_failures` | int | `5` | 登录失败 N 次后锁 IP |
| security | `security.login_lock_minutes` | int | `30` | IP 锁定时长（分钟） |
| security | `security.api_rate_limit_per_minute` | int | `60` | 单 IP 每分钟请求上限 |
| notify   | `notify.callback_max_retries` | int | `5` | 商户回调最大重试次数 |
| notify   | `notify.callback_retry_intervals` | json | `[60,180,600,1800,3600]` | 重试间隔秒数 |
| notify   | `notify.supplier_callback_timeout_minutes` | int | `60` | 三方回调超时分钟 |

### 租户默认配置（新建租户自动预置，5 条）

> **前端说明**：调用 `GET /api/system/config/tenant?group=feature` 或 `?group=finance` 即可拿到，无需额外处理。

| 分组 | configKey | uiWidget | 默认值 | 说明 |
|---|---|---|---|---|
| feature | `pay.order.auto_forward_enabled`              | switch   | `true`  | 代收订单自动转发三方 |
| feature | `withdraw.order.auto_forward_enabled`         | switch   | `true`  | 代付订单自动转发三方 |
| feature | `withdraw.order.auto_forward_max_amount`      | number   | 空（不限） | **代付自动转发金额上限（元）**：填入金额后，超过该金额的代付订单不再自动转发通道，改为等待运营手动选路处理；留空或填 `0` 表示不限制。与 `withdraw.order.auto_forward_enabled` 叠加生效（总开关关闭时本字段无效）。 |
| feature | `order.auto_fail_on_upstream_failure`         | switch   | `false` | **上游失败自动标记失败**：开启后，上游（同步下单 / 手动转发 / 回调）返回失败时，系统自动将订单终态为 failed 并通知商户（代付同时退款），无需运营手动点击"标记失败"按钮；关闭时订单停留在 forward_failed，由运营手动处置。 |
| feature | `tenant.maintenance.enabled`            | switch   | `false` | **租户维护模式开关**：开启后商户 API（`/open/**`）及手动收银台下单接口（`/api/pay/cashier`、`/api/withdraw/cashier/**`）均被拒绝，返回 503；不影响租户后台本身操作 |
| feature | `tenant.maintenance.message`            | textarea | `null`  | 租户维护提示文案（留空使用默认文案「系统正在维护中，暂停服务，请稍后再试」） |
| finance | `usdt_wallet_address`                   | textarea | `null` | USDT 收款钱包地址（TRC20，须为 `T` 开头 34 位 Base58 地址，保存时后端校验） |
| finance | `usdt_recharge_notify_template`         | textarea | `null` | U充值通知机器人消息模板，支持占位符（见下表） |
| finance | `usdt_bot_reply_template`               | textarea | `null` | 机器人 `/usdt` 命令回复模板，支持占位符（见下表） |

**`usdt_recharge_notify_template` 占位符说明**：

| 占位符 | 替换内容 |
|---|---|
| `{orderNo}` | 平台订单号 |
| `{usdtAmount}` | USDT 金额 |
| `{effectiveRate}` | 实际汇率（含上浮） |
| `{cnyAmount}` | 到账 CNY 金额 |
| `{walletAddress}` | 自动填入 `usdt_wallet_address` 配置值 |

> 未配置模板时使用系统内置默认格式（单号 / USDT 金额 / 汇率 / 到账 CNY / 收款地址）。

**`usdt_bot_reply_template` 占位符说明**（用于 Telegram 机器人 `/usdt` 命令）：

| 占位符 | 替换内容 |
|---|---|
| `{walletAddress}` | 自动填入 `usdt_wallet_address` 配置值（Telegram 中下划线 + 等宽展示，右侧附带「(点击复制)」提示） |
| `{walletPrefix}` | 收款地址前 8 位（用于提示用户核对） |
| `{walletSuffix}` | 收款地址后 8 位（用于提示用户核对） |

> 未配置模板时使用系统内置默认格式（固定充值地址 / TRC / 地址 / 安全提示）。租户可在模板中自由编写标题、注意事项等文案。

---

## 12. 机器人配置

> **权限**：`system.robot.manage`（租户管理员可用，各租户仅能管理本租户的机器人配置）

### 12.0 群内 TRC20 地址自动统计（无需配置）

机器人在**群聊 / 超级群**中检测到用户发送的 TRC20 USDT 地址（`T` 开头 34 位）时，会自动引用回复统计信息：

```
USDT地址: {地址} (请勿在此复制地址,请勿在此复制地址)
📊 该地址在群里出现: {N} 次
发送者: {用户名}
发送时间: {YYYY-MM-DD HH:mm:ss}
```

- **统计范围**：自功能上线后，按「租户 + 群聊 + 地址」维度累计出现次数（每次消息计 1 次，同条消息内重复地址不重复计数）
- **数据存储**：`telegram_usdt_address_log` 表
- **已有环境**：执行 `db/migration-telegram-usdt-address-log.sql` 建表

### 12.0.1 商户群代付「驳回」自动转交（无需配置）

机器人在**商户群**（已绑定代付商户的群聊）中检测到形如「**单号 驳回**」的消息（下称**消息A**）时，
自动识别订单并转交对应通道群处理，整个流程无需人工在后台操作。

**触发与识别规则**：

1. **关键字过滤**：消息文本须包含「驳回」二字（两级过滤：先 `contains("驳回")` 快速排除闲聊，再正则提取单号）。
2. **单号提取**：正则匹配「驳回」前的连续字母数字下划线串（≥6 位），可在单号与「驳回」间带空格，单号前可有其他文字。
   - 例：`DF20260616123456 驳回`、`DF20260616123456驳回`、`帮忙把 order_001234 驳回` 均可识别。
3. **单号归属（先商户单号、再平台单号）**：
   - 先在**本群绑定商户**范围内按**商户订单号**查 `waiting_callback` 订单；命中唯一即采用，命中多笔则提示改用平台订单号。
   - 未命中则按**平台订单号**（`DF` 开头）查 `waiting_callback` 订单，并校验该订单商户确属本群。
4. **状态限制**：**仅 `waiting_callback`（等待三方回调）状态**的代付订单可发起驳回；其余状态或查无订单，机器人引用回复消息A说明原因。

**转交与回填（两条闭环路径，互斥去重）**：

- 识别成功后，机器人向该订单**通道群**（`withdraw_supplier.airplane_group_id`）发送**消息B**：「`平台订单号 驳回`」，
  并引用回复商户群消息A「已转交通道处理驳回，结果稍后通知」；同时落库工单 `withdraw_reject_relay`（记录消息A/消息B 的 `chatId`、`messageId`）。
- **路径1（通道客服回复）**：通道客服在通道群**引用回复消息B**，机器人将其回复内容引用回填到商户群消息A。
  受 `robot_config.forwardSupplierReplyToMerchant` 开关控制（=1 才转发）。
- **路径2（回调/运营兜底）**：订单最终进入失败类终态（`failed`/`cancelled`/`reversed`）时，
  由代付商户通知出口兜底，引用回复商户群消息A「已驳回 / 已撤单 / 已冲正」。**不依赖商户 notifyUrl**。
- **去重**：两条路径通过工单 `status`（`forwarded` → `merchant_replied` / `callback_closed`）做 CAS 闭环，先到者闭环，后到者跳过，避免重复通知。

**数据存储**：`withdraw_reject_relay` 表（工单状态：`forwarded` 已转交待处理 / `merchant_replied` 客服已回复回填 / `callback_closed` 终态兜底回填）。

**已有环境**：执行 `db/migration-withdraw-reject-relay.sql` 建表。

### 12.1 配置列表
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
  "sendFeeRateChange": 1,
  "enableAdSending": 0,
  "enableRepair": 1,
  "forwardSupplierReplyToMerchant": 0,
  "otherRules": null,
  "createdAt": "2026-03-20T10:00:00",
  "updatedAt": "2026-03-20T10:00:00"
}
```

### 12.2 机器人配置详情（编辑前必调）
`GET /api/system/robots/{id}`（权限 `system.robot.manage`）

> **前端编辑前必须调用此接口**获取最新数据，响应结构与列表单条记录相同（含全部字段）。

### 12.3 新增 / 更新配置
`POST /api/system/robots`

> PUT 时 id 在路径中；POST 新建时 body 中不传 id。

```json
{
  "robotName": "主群机器人",
  "token": "bot:token_xxx",
  "internalGroupId": 12345678,
  "status": "running",
  "dailyCutTime": "00:00:00",
  "reminderIntervalHours": 1,
  "sendFeeRateChange": 1,
  "enableAdSending": 0,
  "enableRepair": 1,
  "forwardSupplierReplyToMerchant": 0,
  "otherRules": null
}
```

### 12.4 删除配置
`DELETE /api/system/robots/{id}`

---

## 13. 系统安全

> 权限：`system.ip_lock.manage`（⚠️ 仅总台超管可用）

### 权限隔离说明

| 角色 | 可封锁范围 | 可解锁范围 | 可查看列表 |
|---|---|---|---|
| **总台超管** | 任意 IP（全局封锁） | 该 IP 下**所有租户**的封锁记录全部清除 | 所有租户的封锁记录 |
| **租户管理员** | 仅对本租户 IP 创建租户级封锁 | 仅能解除**本租户**名下的封锁 | 仅本租户名下的封锁记录 |

> 自动封锁（登录失败过多）的记录会归属到失败用户所在的租户，租户管理员可以在自己的封锁列表中看到并解封。

---

### 13.1 封锁 / 手动拉黑 IP
`POST /api/security/ip-lock`

**请求体**：

| 字段 | 类型 | 说明 |
|---|---|---|
| `ip` | string | ✅ 必填，目标 IP |
| `permanent` | boolean | `true` = 永久拉黑；缺省视为临时 |
| `lockedMinutes` | int | 临时封锁分钟数；缺省使用平台配置默认值（通常 30 分钟） |
| `lockedUntil` | datetime | 临时封锁截止时间（与 `lockedMinutes` 二选一；`permanent=true` 时忽略） |

**示例 — 临时封锁 60 分钟**：
```json
{ "ip": "1.2.3.4", "lockedMinutes": 60 }
```

**示例 — 永久拉黑**：
```json
{ "ip": "1.2.3.4", "permanent": true }
```

**响应**：

| 字段 | 类型 | 说明 |
|---|---|---|
| `ip` | string | 被封锁的 IP |
| `source` | string | `auto`=登录失败自动封锁，`manual`=后台手动拉黑 |
| `permanent` | boolean | `true`=永久封锁 |
| `lockedUntil` | datetime \| null | 临时封锁截止时间；永久时为 `null` |
| `remainingSeconds` | long | 剩余秒数；永久时为 `-1` |
| `operatorUserId` | number | 操作人 ID |
| `createdAt` | datetime | 创建时间 |

**常见错误**：

| HTTP | message |
|---|---|
| 400 | IP 地址不能为空 |
| 403 | 无操作权限 |

---

### 13.2 查询 IP 封锁状态
`GET /api/security/ip-lock?ip=1.2.3.4`

**响应**（未封锁时返回空对象 `{}`）：
```json
{
  "ip": "1.2.3.4",
  "source": "manual",
  "permanent": false,
  "lockedUntil": "2026-11-06T13:00:00",
  "remainingSeconds": 756
}
```

---

### 13.3 解锁 IP
`DELETE /api/security/ip-lock/{ip}`

解封后该 IP 立即恢复可登录状态。

---

## 14. 系统监控

### 14.1 登录日志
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

### 14.2 操作日志
`GET /api/monitor/op-logs`

**查询参数**: pageNumber、pageSize、username（模糊）、ip（模糊）、bizType、opStatus（success/fail）、startAt、endAt

> **bizType 下拉**：可通过 `GET /api/enums?types=op_log_biz_type` 获取所有业务类型的 `{code, name}` 列表，用于筛选条件的下拉渲染。

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "username": "admin",
  "ip": "127.0.0.1",
  "userType": "admin",
  "userTypeName": "管理员",
  "bizType": "withdraw_merchant.create",
  "bizTypeName": "创建代付商户",
  "bizDescription": "创建代付商户",
  "opStatus": "success",
  "businessId": null,
  "requestParams": "{\"account\":\"merchant001\"}",
  "operatedAt": "2026-03-20T15:00:00"
}
```

| 字段 | 说明 |
|---|---|
| `bizType` | 业务操作代码（如 `withdraw.order.mark_failed`），用于精确过滤 |
| `bizTypeName` | `bizType` 对应的中文名（如 `手动标记代付失败`），供列表直接展示 |
| `bizDescription` | 操作描述（中文），与 `bizTypeName` 内容相同；历史记录可能为英文 |
| `businessId` | 关联业务主键（如平台订单号），可用于查某笔订单的完整操作流水 |

### 14.3 IP 封锁列表
`GET /api/monitor/ip-locks`

> 权限：`system.monitor.view`
> 总台超管查全部；租户管理员仅查本租户名下的封锁记录。

**查询参数**: pageNumber、pageSize、ip（模糊匹配）

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "ip": "1.2.3.4",
  "source": "auto",
  "permanent": false,
  "lockedUntil": "2026-11-06T18:00:00",
  "remainingSeconds": 1234,
  "operatorUserId": null,
  "createdAt": "2026-11-06T17:00:00"
}
```

| 字段 | 说明 |
|---|---|
| `source` | `auto`=登录失败次数超限自动触发；`manual`=后台手动拉黑 |
| `permanent` | `true`=永久封锁，`lockedUntil` 为 `null` |
| `remainingSeconds` | 剩余封锁秒数；永久封锁时为 `-1` |
| `operatorUserId` | 执行操作的管理员 ID；自动封锁时为 `null` |

> 💡 **解封操作**：在此列表中找到目标 IP，调用 `DELETE /api/security/ip-lock/{ip}` 即可解封。

---

## 15. 账号黑名单

> 维护代付收款账号黑名单（支付宝账号、银行卡号）。商户提交代付订单时，收款账号在黑名单内则直接拒单（返回 400）。

### 15.1 查询黑名单列表

`GET /api/blacklist/accounts`

> 权限：`blacklist.view`

**查询参数**:

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `pageNumber` | int | 否 | 页码，默认 1 |
| `pageSize` | int | 否 | 每页条数，默认 20 |
| `keyword` | string | 否 | 账号关键词，模糊匹配 |

**响应示例**:
```json
{
  "total": 1,
  "pageNumber": 1,
  "pageSize": 20,
  "records": [
    {
      "id": 1,
      "accountNo": "622848001234567890",
      "accountType": "bank_card",
      "remark": "套现账号",
      "createdBy": "admin",
      "createdAt": "2026-09-24T19:00:00"
    }
  ]
}
```

`accountType` 取值：`alipay`（支付宝）、`bank_card`（银行卡）、`other`（其他）。

### 15.2 新增黑名单条目

`POST /api/blacklist/accounts`

> 权限：`blacklist.manage`

**请求体**:

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `accountNo` | string | **是** | 账号（支付宝账号 / 银行卡号） |
| `accountType` | string | 否 | 类型：`alipay` / `bank_card` / `other`（默认 `other`） |
| `remark` | string | 否 | 拉黑原因 / 备注 |

**常见错误**:

| HTTP | message |
|---|---|
| 400 | `账号不能为空` |
| 400 | `该账号已在黑名单中：622848001234567890` |

### 15.3 删除黑名单条目

`DELETE /api/blacklist/accounts/{id}`

> 权限：`blacklist.manage`

只能删除本租户内的条目；跨租户操作或 id 不存在返回 400。

### 15.4 代付下单黑名单拦截说明

商户通过代付收银台（`POST /api/withdraw/cashier/batch`）提交订单时，如果 `accountNo` 字段与任一黑名单条目精确匹配，接口直接返回：

```json
{ "code": 400, "message": "收款账号已被列入黑名单，无法提交出款，请联系客服" }
```

此时**不创建订单**，商户余额不扣减。
