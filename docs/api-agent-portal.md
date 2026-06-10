# 代理控制台 API 文档

> 本文档描述代理门户（Agent Portal）专用接口，所有路径以 `/api/agent-portal/` 为前缀。
> 代理账号与管理员账号（`admin_user`）完全独立，使用独立的 JWT（payload 含 `type=agent` 标记），
> 不可混用于管理员接口或商户接口。

---

## 认证机制

| 项 | 说明 |
|---|---|
| 登录接口 | `POST /api/agent-portal/auth/login` |
| Token 类型 | Bearer JWT（含 `type=agent` claim，后端会区分代理与管理员 token） |
| 携带方式 | `Authorization: Bearer <token>` |
| 续期策略 | 与管理员 token 相同：剩余有效期低于阈值时响应头返回新 token，前端检测并替换 |
| `userType` | 固定为 `agent_user`，可用于前端路由决策 |

---

## §1 认证

### §1.1 登录

`POST /api/agent-portal/auth/login`

无需携带 Token。

**请求体**:
```json
{
  "account": "agent001",
  "password": "明文密码"
}
```

**响应**:
```json
{
  "token": "eyJhbGci...",
  "userType": "agent_user",
  "agentId": 1,
  "tenantId": 1
}
```

**错误**:

| HTTP | message | 说明 |
|---|---|---|
| 400 | 账号或密码错误 | account/password 为空 |
| 401 | 账号或密码错误 | 账号不存在或密码不匹配 |
| 401 | 代理账号已禁用 | status=0 |

---

### §1.2 获取个人信息

`GET /api/agent-portal/auth/me`

需要携带 Token。

**响应**:
```json
{
  "agentId": 1,
  "account": "agent001",
  "userType": "agent_user",
  "tenantId": 1,
  "balance": 10000.00,
  "status": 1
}
```

---

## §2 名下商户

### §2.1 代收商户列表

`GET /api/agent-portal/merchants/pay`

**查询参数**:

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| pageNumber | long | 否 | 默认 1 |
| pageSize | long | 否 | 默认 20 |
| account | string | 否 | 商户账号模糊搜索 |
| status | int | 否 | 1=启用 0=禁用 |

**响应（分页）**:
```json
{
  "pageNumber": 1,
  "pageSize": 20,
  "totalRow": 5,
  "records": [
    { "id": 1, "account": "m001", "balance": 5000.00, "status": 1 }
  ]
}
```

---

### §2.2 代付商户列表

`GET /api/agent-portal/merchants/withdraw`

参数与响应结构同 §2.1。

---

## §3 账本明细

`GET /api/agent-portal/ledger`

仅返回当前代理的佣金收支流水（`owner_type=agent`）。

**查询参数**:

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| pageNumber | long | 否 | 默认 1 |
| pageSize | long | 否 | 默认 20 |
| flowType | string | 否 | `credit`=入账 / `debit`=出账 |
| bizType | string | 否 | 业务类型（如 `agent_commission`） |
| bizRef | string | 否 | 关联业务单号 |
| startAt | ISO datetime | 否 | 操作时间起始 |
| endAt | ISO datetime | 否 | 操作时间截止 |

**响应（分页）**:
```json
{
  "pageNumber": 1,
  "pageSize": 20,
  "totalRow": 100,
  "records": [
    {
      "id": 1,
      "flowType": "credit",
      "amountBefore": "9000.00",
      "amountChange": "100.00",
      "amountAfter": "9100.00",
      "bizType": "agent_commission",
      "bizRef": "DS2026060600000001",
      "operatedAt": "2026-06-06T10:00:00"
    }
  ]
}
```

---

## §4 统计汇总

`GET /api/agent-portal/stats`

**响应**:
```json
{
  "balance": 10000.00,
  "payMerchantCount": 5,
  "withdrawMerchantCount": 3,
  "totalCreditAmount": 50000.00
}
```

| 字段 | 说明 |
|---|---|
| `balance` | 当前余额 |
| `payMerchantCount` | 名下代收商户总数 |
| `withdrawMerchantCount` | 名下代付商户总数 |
| `totalCreditAmount` | 累计佣金入账总额（全部历史 credit 流水汇总） |

---

## 代理账号管理（租户管理员接口）

代理的创建/修改/启停由租户管理员通过 `/api/system/agents` 接口完成，
需要对应 RBAC 权限（`system.agent.create` / `system.agent.toggle_status` 等）。

创建代理时 **必须传 `password` 字段**（明文，后端存 SHA-256 哈希）；
更新时传 `password` 则修改密码，不传则保留原密码。

```json
// POST /api/system/agents
{
  "account": "agent001",
  "password": "初始密码",
  "balance": 0,
  "status": 1
}
```
