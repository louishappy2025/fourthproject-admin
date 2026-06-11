> [← 返回总览](../frontend_integration.md)

# 商户管理（代收商户 + 代付商户）

## 4. 商户管理

> 商户分为**代收商户**（`pay_merchant`）和**代付商户**（`withdraw_merchant`），两类商户完全独立，拥有独立的账号、密钥、费率配置和余额。
>
> - 代收商户管理路径：`/api/pay/merchants`
> - 代付商户管理路径：`/api/withdraw/merchants`

---

### 4.A 代收商户管理（`/api/pay/merchants`）

#### 4.A.0 代收商户选项列表（下拉专用）
`GET /api/pay/merchants/options`

**无需参数**，返回所有 **status=1（启用中）** 的代收商户（含 agentName），不含 today 统计，用于**订单列表、统计页面**的商户筛选下拉。

**响应示例**:
```json
[
  { "id": 1, "account": "pm001", "merchantName": "代收测试商户", "agentName": "代理A", "status": 1 }
]
```

#### 4.A.1 代收商户列表（分页）
`GET /api/pay/merchants`

**查询参数**: pageNumber、pageSize、account（模糊）、agentId、status

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "account": "pm001",
  "merchantName": "代收测试商户",
  "agentId": 2,
  "agentName": "代理A",
  "remindAmount": 1000.00,
  "balance": 5000.00,
  "settlementAmount": 5000.00,
  "status": 1,
  "orderEnabled": 1,
  "realtimeEnabled": 1,
  "notifyUrl": "https://merchant.com/pay-notify",
  "createdAt": "2026-03-20T10:00:00",
  "todaySuccessCount": 12,
  "todaySuccessAmount": 3600.00,
  "todayPlatformIncome": 36.00,
  "last1hSuccessRate": 85.00
}
```

**今日统计字段说明**:

| 字段 | 类型 | 含义 |
|---|---|---|
| `settlementAmount` | decimal | 结算金额（与 balance 同源，待结算余额） |
| `todaySuccessCount` | long | 今日成功单数 |
| `todaySuccessAmount` | decimal | 今日成功金额（商户实收） |
| `todayPlatformIncome` | decimal | 今日平台记账金额（fee − cost − agent_commission） |
| `last1hSuccessRate` | decimal | 近 1 小时成功率（百分比，如 85.00 表示 85%） |

#### 4.A.2 代收商户详情
`GET /api/pay/merchants/{id}`

响应结构同列表单条记录。

#### 4.A.3 新增代收商户
`POST /api/pay/merchants`（权限 `pay.merchant.create`）

**更新代收商户**请使用 `PUT /api/pay/merchants/{id}`（权限 `pay.merchant.update`）。

**请求体** (新增时不传 id；PUT 时 id 在路径中，不要在 body 中传):
```json
{
  "id": null,
  "account": "pm001",
  "merchantName": "代收测试商户",
  "agentId": 1,
  "orderIpWhitelist": "1.2.3.4,5.6.7.8",
  "remindAmount": 1000.00,
  "notifyUrl": "https://merchant.com/pay-notify",
  "status": 1,
  "orderEnabled": 1,
  "realtimeEnabled": 1
}
```

字段分组（按当前接口 DTO）：
- 必填字段（常见新增场景）：`account`、`merchantName`、`agentId`
- 可选字段：`orderIpWhitelist`、`airplaneGroupId`、`notifyPersons`、`remindAmount`、`status`、`orderEnabled`、`realtimeEnabled`、`secretKey`

#### 4.A.4 代收商户启停
`PUT /api/pay/merchants/{id}/status`

```json
{ "status": 1, "orderEnabled": 1, "realtimeEnabled": 0 }
```

#### 4.A.5 删除代收商户
`DELETE /api/pay/merchants/{id}`

#### 4.A.6 代收商户费率列表
`GET /api/pay/merchants/{id}/rates`

**响应**:
```json
[
  {
    "id": 1,
    "payMerchantId": 1,
    "payProductId": 2,
    "productName": "快捷支付",
    "merchantRate": 0.006,
    "protectEnable": 0,
    "createdAt": "2026-03-20T10:00:00"
  }
]
```

> **注**：`agentRate` 已移至代理实体（`agent.payRate`），费率表不再包含该字段。代理佣金在下单时从所属代理快照。

#### 4.A.7 设置代收商户费率
`POST /api/pay/merchants/{id}/rate`

```json
{ "productId": 2, "merchantRate": 0.006, "protectEnable": 0 }
```

> 该接口为 **upsert**：若商户下该产品费率已存在则更新，否则新增。校验规则：`merchantRate > 0` 且 > 产品已绑定通道的最低费率。

#### 4.A.8 删除代收商户费率
`DELETE /api/pay/merchants/{id}/rates/{rateId}`

**路径参数**：
- `id`：代收商户 ID
- `rateId`：费率记录 ID（从费率列表接口获取）

**响应**：`200 OK`，无响应体。

#### 4.A.9 代收商户余额调账
`POST /api/pay/merchants/{id}/adjust-balance`

**请求体**（正数增加余额，负数减少余额）:
```json
{ "amount": 1000.00, "remark": "预付款入账" }
```

---

### 4.B 代付商户管理（`/api/withdraw/merchants`）

#### 4.B.0 代付商户选项列表（下拉专用）
`GET /api/withdraw/merchants/options`

**无需参数**，返回所有 **status=1（启用中）** 的代付商户（含 agentName），不含 today 统计，用于**订单列表、统计页面**的商户筛选下拉。

**响应示例**:
```json
[
  { "id": 1, "account": "wm001", "merchantName": "代付测试商户", "agentName": "代理A", "status": 1 }
]
```

#### 4.B.1 代付商户列表（分页）
`GET /api/withdraw/merchants`

**查询参数**: pageNumber、pageSize、account（模糊）、agentId、status

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "account": "wm001",
  "merchantName": "代付测试商户",
  "agentId": 2,
  "agentName": "代理A",
  "remindAmount": 1000.00,
  "balance": 5000.00,
  "settlementAmount": 5000.00,
  "status": 1,
  "orderEnabled": 1,
  "extendMode": "normal",
  "monitorAmount": -1,
  "cancelTimeoutMinutes": 0,
  "notifyUrl": "https://merchant.com/withdraw-notify",
  "createdAt": "2026-03-20T10:00:00",
  "todaySuccessCount": 5,
  "todaySuccessAmount": 10000.00,
  "todayPlatformIncome": 50.00,
  "last1hSuccessRate": 100.00
}
```

**今日统计字段说明**:

| 字段 | 类型 | 含义 |
|---|---|---|
| `settlementAmount` | decimal | 结算金额（与 balance 同源，待结算余额） |
| `todaySuccessCount` | long | 今日成功单数 |
| `todaySuccessAmount` | decimal | 今日成功金额（商户实付） |
| `todayPlatformIncome` | decimal | 今日平台记账金额（fee − cost − agent_commission） |
| `last1hSuccessRate` | decimal | 近 1 小时成功率（百分比，如 100.00 表示 100%） |

#### 4.B.2 代付商户详情
`GET /api/withdraw/merchants/{id}`

响应结构同列表单条记录。

#### 4.B.3 新增代付商户
`POST /api/withdraw/merchants`（权限 `withdraw.merchant.create`）

**更新代付商户**请使用 `PUT /api/withdraw/merchants/{id}`（权限 `withdraw.merchant.update`）。

**请求体** (新增时不传 id；PUT 时 id 在路径中，不要在 body 中传):
```json
{
  "id": null,
  "account": "wm001",
  "merchantName": "代付测试商户",
  "agentId": 1,
  "remindAmount": 1000.00,
  "notifyUrl": "https://merchant.com/withdraw-notify",
  "extendMode": "normal",
  "monitorAmount": -1,
  "cancelTimeoutMinutes": 0,
  "status": 1,
  "orderEnabled": 1
}
```

字段分组（按当前接口 DTO）：
- 必填字段（常见新增场景）：`account`、`merchantName`、`agentId`
- 可选字段：`orderIpWhitelist`、`airplaneGroupId`、`notifyPersons`、`remindAmount`、`status`、`orderEnabled`、`realtimeEnabled`、`secretKey`、`extendMode`、`monitorAmount`、`cancelTimeoutMinutes`

> **`cancelTimeoutMinutes`**：自动撤单超时（分钟），`0` 表示不启用。设置后，代付订单在指定时间内未处理完成时平台自动撤单并通知商户群。

#### 4.B.4 代付商户启停
`PUT /api/withdraw/merchants/{id}/status`

```json
{ "status": 1, "orderEnabled": 1, "realtimeEnabled": 1 }
```

#### 4.B.5 删除代付商户
`DELETE /api/withdraw/merchants/{id}`

#### 4.B.6 代付商户费率列表
`GET /api/withdraw/merchants/{id}/rates`

**响应**:
```json
[
  {
    "id": 1,
    "withdrawMerchantId": 1,
    "withdrawProductId": 2,
    "productName": "银行卡代付",
    "merchantRate": 0.006,
    "protectEnable": 0,
    "createdAt": "2026-03-20T10:00:00"
  }
]
```

> **注**：`agentRate` 已移至代理实体（`agent.withdrawRate`），费率表不再包含该字段。

#### 4.B.7 设置代付商户费率
`POST /api/withdraw/merchants/{id}/rate`

```json
{ "productId": 2, "merchantRate": 0.006, "protectEnable": 0 }
```

> 该接口为 **upsert**：若商户下该产品费率已存在则更新，否则新增。校验规则：`merchantRate > 0` 且 > 产品已绑定通道的最低费率。

#### 4.B.8 删除代付商户费率
`DELETE /api/withdraw/merchants/{id}/rates/{rateId}`

**路径参数**：
- `id`：代付商户 ID
- `rateId`：费率记录 ID（从费率列表接口获取）

**响应**：`200 OK`，无响应体。

#### 4.B.9 代付商户余额调账
`POST /api/withdraw/merchants/{id}/adjust-balance`

**请求体**（正数增加余额，负数减少余额）:
```json
{ "amount": 1000.00, "remark": "预付款入账" }
```

> 调账成功后会在账本流水（`ledger_transaction`）中写入一条 `bizType=manual_adjust` 的记录，可通过 `/api/ledger/transactions` 查询。
