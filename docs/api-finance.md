> [← 返回总览](../frontend_integration.md)

# 财务与统计

## 目录

- [7. 账单模块](#7-账单模块)
- [8. 账本流水](#8-账本流水)
- [8.A 代收每日统计（日报）](#8a-代收每日统计日报)
    - [8.A.1 平台统计](#8a1-平台统计)
    - [8.A.2 商户统计](#8a2-商户统计)
    - [8.A.3 通道统计](#8a3-通道统计)
    - [8.A.4 产品统计](#8a4-产品统计)
    - [8.A.5 代理统计](#8a5-代理统计)
    - [8.A.6 商户-产品统计](#8a6-商户-产品统计)
- [9A. 实时监控](#9a-实时监控)
- [10. U 充值模块](#10-u-充值模块)
- [11. 报表模块](#11-报表模块)

## 7. 账单模块

### 7.1 系统账单
`GET /api/bills/system`

**查询参数**: billDate（YYYY-MM-DD）

### 7.2 商户账单
`GET /api/bills/customer`

**查询参数**: billDate（YYYY-MM-DD）、customerType（可选，默认 `merchant`）

### 7.2A 生成系统账单
`POST /api/bills/system/generate`

**请求体**:
```json
{ "billDate": "2026-03-20" }
```

**说明**：
- 生成后返回该日期的系统账单对象（同 `GET /api/bills/system`）。
- `billDate` 为 `LocalDate`（格式 `YYYY-MM-DD`）。

### 7.2B 生成客户账单
`POST /api/bills/customer/generate`

**请求体**:
```json
{ "billDate": "2026-03-20", "customerType": "merchant" }
```

**说明**：
- `customerType` 可选，默认 `merchant`。
- 生成后返回该日期客户账单列表（同 `GET /api/bills/customer`）。

### 7.3 账本流水
`GET /api/ledger/transactions`

**查询参数**:

| 参数 | 类型 | 说明 |
|---|---|---|
| `pageNumber` | int | 页码，默认 1 |
| `pageSize` | int | 每页条数，默认 20 |
| `ownerType` | string | 精确匹配，枚举值见 `GET /api/enums?types=ledger_owner_type` |
| `ownerId` | bigint | 精确匹配所有者 ID；**推荐通过 owner-options 搜索接口选择，见下文** |
| `flowType` | string | 精确匹配，`credit`（入账）/ `debit`（出账）/ `neutral`（余额不变），枚举见 `ledger_flow_type` |
| `bizTypes` | string[] | **多选**，可传多个值（逗号分隔或重复参数名），IN 查询；枚举值见 `GET /api/enums?types=ledger_biz_type` |
| `bizRef` | string | 平台单号模糊搜索 |
| `merchantOrderNo` | string | 商户单号模糊搜索（仅订单类流水有值，非订单类如调账为 null） |
| `operatorUsername` | string | 操作人用户名模糊搜索（如 `admin`、`system`） |
| `startAt` | ISO DateTime | 操作时间起始（含） |
| `endAt` | ISO DateTime | 操作时间截止（含，建议传 `.999` 以覆盖毫秒精度记录） |

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1536,
  "ownerType": "withdraw_merchant",
  "ownerTypeName": "代付商户",
  "ownerId": 7,
  "ownerName": "智付商户",
  "flowType": "debit",
  "flowTypeName": "出账",
  "amountBefore": 800.00,
  "amountChange": 700.00,
  "amountAfter": 100.00,
  "bizType": "withdraw_deduct",
  "bizTypeName": "代付扣款",
  "bizRef": "DF2026072300000001",
  "merchantOrderNo": "MCHT-ORDER-001",
  "bizPayload": null,
  "displayAmountBefore": 800.00,
  "displayAmountChange": -700.00,
  "displayAmountAfter": 100.00,
  "displayAmountUnit": "CNY",
  "operatorUserId": null,
  "operatorUsername": "system",
  "operatedAt": "2026-07-23T13:00:00"
}
```

> **人工调账流水示例（`bizType=manual_adjust`）**：
> ```json
> {
>   "bizType": "manual_adjust",
>   "bizTypeName": "人工调账",
>   "flowType": "credit",
>   "flowTypeName": "入账",
>   "amountChange": 300.00,
>   "bizPayload": "补分",
>   "operatorUsername": "admin01",
>   "operatedAt": "2026-09-27T10:00:00"
> }
> ```

字段说明：

| 字段 | 说明 |
|---|---|
| `ownerName` | 所有者名称（商户名 / 供应商名 / 代理账号 / "平台"），由后端批量填充，前端可直接展示在账户ID旁 |
| `bizPayload` | 业务附加信息。**人工调账**（`manual_adjust`）时为操作人填写的备注（如 `"补分"`）；其他流水类型通常为 `null` |
| `operatorUsername` | 操作人用户名。系统自动触发的流水为 `"system"`；人工操作为登录管理员的用户名 |

---

### 7.3.1 所有者搜索（owner-options）

`GET /api/ledger/owner-options`  
**权限**：`ledger.view`（复用）

用于"所有者 ID"输入框的搜索联想，前端先让用户选择账户类型，再通过关键词搜索对应实体列表，选中后把 `id` 填入查询条件。

| 参数 | 类型 | 说明 |
|---|---|---|
| `ownerType` | string（必填）| 账户类型，枚举值同 `ledger_owner_type` |
| `keyword` | string（可选）| 名称关键词（模糊），为空时返回前 20 条 |

**响应示例**：
```json
[
  { "id": 7,   "name": "智付商户" },
  { "id": 12,  "name": "快捷商户" }
]
```

`platform` 类型时固定返回 `[{"id": null, "name": "平台"}]`，查询时 `ownerId` 不传即可。

**前端交互建议**：
1. 用户选择账户类型 → 触发 `GET /api/ledger/owner-options?ownerType=xxx`（不传 keyword）
2. 用户输入关键词 → `GET /api/ledger/owner-options?ownerType=xxx&keyword=关键词`（防抖 300ms）
3. 用户选中某一项 → 把 `id` 填入 `ownerId`，把 `name` 显示在输入框

---

> `merchantOrderNo`：仅订单类流水（`pay_credit`、`withdraw_deduct`、`withdraw_refund`、`withdraw_reverse` 等）写入；人工调账、U充值、预付等非订单场景为 `null`。

> ⚠️ **前端展示变动金额必须使用 `displayAmountChange`，不能使用 `amountChange`。**
>
> | 字段 | 说明 |
> |---|---|
> | `amountChange` | **数据库存储值，永远为正数（绝对值）**，不含方向信息，禁止直接展示给用户 |
> | `displayAmountChange` | **前端展示专用**：入账为正（`+700.00`），出账为负（`-700.00`），直接渲染即可 |
> | `displayAmountBefore` / `displayAmountAfter` | 变动前后余额快照，可直接展示 |
> | `displayAmountUnit` | 货币单位，当前固定为 `"CNY"` |
> | `flowType` | `credit`=入账 / `debit`=出账 / `neutral`=余额不变；可作为行颜色的判断依据（绿/红/灰） |

> **流向说明**：`flowType` 为 `credit`（入账）/ `debit`（出账）/ `neutral`（余额不变）。  
> 账本流水**只记录 CNY 余额变动**；还预付·还 U（仅扣减 USDT 欠款，余额不变）不产生流水记录，相关前后值在预付记录接口查询。  
> 枚举见 `GET /api/enums?types=ledger_flow_type,ledger_biz_type`。
>
> **`bizType` 与 `ownerType` 对应关系**：
>
> | bizType | ownerType | 说明 |
> |---|---|---|
> | `pay` | `platform` | 代收回调（成功→credit，失败→debit） |
> | `withdraw` | `platform` | 代付回调（成功→credit，失败→debit） |
> | `agent_commission` | `agent` | 代理佣金入账 |
> | `pay_credit` | `pay_merchant` | 代收成功，商户余额入账（本金－手续费） |
> | `withdraw_deduct` | `withdraw_merchant` | 代付下单，商户余额扣款（本金＋手续费） |
> | `withdraw_refund` | `withdraw_merchant` | 代付失败/超时，余额退回商户 |
> | `manual_adjust` | `pay_merchant` / `withdraw_merchant` | 人工调账（加款→credit，扣款→debit） |
> | `pay_collection` | `pay_supplier` | 代收成功，供应商余额增加（`+= order.amount`） |
> | `withdraw_payout` | `withdraw_supplier` | 代付成功，供应商余额减少（`-= order.amount`） |
> | `prepay_borrow` | `pay_merchant` / `withdraw_merchant` | 预付借款上分，余额入账 |
> | `prepay_repay` | `pay_merchant` / `withdraw_merchant` | 还预付·还CNY，余额扣款（还U不产生此记录） |
>
 > **展示建议**：
> - **变动金额列**：使用 `displayAmountChange`，出账自动为负，结合 `flowType` 加颜色（`credit`=绿，`debit`=红）
> - **流向/业务类型列**：直接使用 `flowTypeName` / `bizTypeName`（已本地化）
> - **账户列**：展示 `ownerTypeName` + `ownerName`（如"代付商户 / 智付商户"），不再需要手动查名称
> - **下拉筛选**：通过 `GET /api/enums?types=ledger_owner_type,ledger_flow_type,ledger_biz_type` 动态获取选项
>
> **`amountBefore` / `amountAfter`**：余额快照，`pay_merchant`、`withdraw_merchant`、`agent`、`pay_supplier`、`withdraw_supplier` 均有准确前后值；
> `platform` 类型仅记录 `amountChange`，前后值为 0（平台不维护单一余额账户）。

### 7.4 导出账本流水 Excel

**权限**：`ledger.export`（3 个导出端点共用此权限）

| 端点 | 说明 | 文件名 |
|---|---|---|
| `GET /api/ledger/transactions/export` | 导出全量流水（最多 50000 条） | 账本流水.xlsx |
| `GET /api/ledger/adjustments/export` | 导出调账流水（最多 50000 条） | 调账流水.xlsx |
| `GET /api/ledger/prepay/export` | 导出预付流水（最多 50000 条） | 预付流水.xlsx |

查询参数与对应列表接口完全相同，**不需要** `pageNumber` / `pageSize`（忽略）。

**导出列**：流水 ID、账户类型、账户 ID、流向、变动前余额（元）、变动金额（元）、变动后余额（元）、业务类型、平台单号、商户单号、操作人、操作时间。

查询参数同 `/api/ledger/transactions`，含 `merchantOrderNo` 参数。

**按钮显示条件**：有 `ledger.export` 权限时在各流水列表顶部显示「导出 Excel」按钮。

---

### 7.5 调账记录
`GET /api/ledger/adjustments`

**查询参数**:

| 参数 | 类型 | 说明 |
|---|---|---|
| `pageNumber` / `pageSize` | int | 分页 |
| `ownerType` | string | 精确匹配，枚举值见 `GET /api/enums?types=ledger_owner_type` |
| `ownerId` | bigint | 精确匹配所有者 ID |
| `bizRef` | string | 业务单号模糊搜索 |
| `operatorUsername` | string | 操作人用户名模糊搜索 |
| `startAt` / `endAt` | ISO DateTime | 时间范围 |

> `bizType` 固定为 `manual_adjust`，不作为查询参数透出。

### 7.6 预付记录（账本视角）
`GET /api/ledger/prepay`

**查询参数**:

| 参数 | 类型 | 说明 |
|---|---|---|
| `pageNumber` / `pageSize` | int | 分页 |
| `ownerType` | string | 精确匹配，枚举值见 `GET /api/enums?types=ledger_owner_type` |
| `ownerId` | bigint | 精确匹配所有者 ID |
| `bizRef` | string | 业务单号模糊搜索 |
| `startAt` / `endAt` | ISO DateTime | 时间范围 |

> `bizType` 固定为 `prepay_borrow`（借款入账）/ `prepay_repay`（还CNY扣款），不作为查询参数透出。  
> **还预付·还U 不产生账本记录**（仅扣 USDT 欠款，CNY 余额不变），请在预付记录订单接口查询。

**响应 `records` 单条**：

```json
{
  "id": 9001,
  "ownerType": "pay_merchant",
  "ownerId": 1,
  "flowType": "credit",
  "flowTypeName": "入账",
  "amountBefore": 1000.00,
  "amountChange": 710.00,
  "amountAfter": 1710.00,
  "bizType": "prepay_borrow",
  "bizTypeName": "预付借款",
  "bizRef": "PP2026061300000001",
  "operatedAt": "2026-06-13T10:00:00"
}
```

| 字段 | 说明 |
|---|---|
| `amountBefore/Change/After` | **CNY 余额**变动快照 |
| `bizType` | `prepay_borrow`=借款上分（credit，`displayAmountChange` 为正）；`prepay_repay`=还CNY（debit，`displayAmountChange` 为负） |

> **前端「预付记录」页建议**：预付订单详情（含借款和还预付，以及 USDT 欠款前后变动）用 `GET /api/prepay/orders`；账本流水（仅 CNY 变动）用本接口。

---

## 8. 数据分析

> 各统计接口的响应均为数组，每条记录对应一个维度（产品/商户/供应商/通道），字段说明见下文。

### 8.1 按产品统计
`GET /api/analytics/pay/products`

**查询参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| startAt | datetime | 否 | 开始时间（ISO 8601），默认今日 00:00 |
| endAt | datetime | 否 | 结束时间（ISO 8601），默认明日 00:00 |
| isTest | int | 否 | 是否测试单（0/1） |

**响应示例**（数组，每条代表一个产品）：
```json
[
  {
    "name": "快捷支付",
    "totalCount": 100,
    "totalAmount": 50000.00,
    "successCount": 85,
    "successAmount": 42500.00,
    "successRate": 85.000000,
    "fee": 255.00,
    "channelCost": 127.50,
    "agentIncome": 63.75,
    "platformIncome": 63.75,
    "merchantIncome": 42245.00
  }
]
```

**响应字段说明**（统计口径均为成功订单，除 `totalCount`/`totalAmount` 外）：

| 字段 | 说明 | 计算公式 |
|------|------|----------|
| `totalCount` | 全部订单数（含失败/过期） | — |
| `totalAmount` | 全部订单金额合计 | — |
| `successCount` | 成功订单数 | — |
| `successAmount` | 成功订单金额合计 | — |
| `successRate` | 成功率（百分比） | `successCount / totalCount × 100` |
| `fee` | 商户手续费合计 | `Σ(amount × merchant_rate)` |
| `channelCost` | 通道成本合计 | `Σ(amount × channel_rate + single_fee)` |
| `agentIncome` | 代理佣金合计 | `Σ(amount × agent_rate)` |
| `platformIncome` | **平台净收益** | `fee − channelCost − agentIncome` |
| `merchantIncome` | 商户实收合计 | `successAmount − fee` |

### 8.2 按商户统计
`GET /api/analytics/pay/merchants`

查询参数同 8.1，响应结构同 8.1（`name` 为商户名称）。

### 8.3 按供应商统计
`GET /api/analytics/pay/suppliers`

查询参数同 8.1，响应结构同 8.1（`name` 为供应商名称）。

### 8.4 按通道统计
`GET /api/analytics/pay/channels`

查询参数同 8.1，响应结构同 8.1（`name` 为通道名称）。

### 8.5 代付按产品统计
`GET /api/analytics/withdraw/products`

查询参数同 8.1，响应结构同 8.1。

### 8.6 代付按商户统计
`GET /api/analytics/withdraw/merchants`

查询参数同 8.1，响应结构同 8.1。

### 8.7 代付按供应商统计
`GET /api/analytics/withdraw/suppliers`

查询参数同 8.1，响应结构同 8.1。

### 8.8 代付按通道统计
`GET /api/analytics/withdraw/channels`

查询参数同 8.1，响应结构同 8.1。

---

## 8.A 代收每日统计（日报）

> **权限**：`analytics.view`（所有查询 + 导出接口共用）  
> **默认时间范围**：平台统计默认近 **30 天**；其余维度默认**今日**。  
> **响应结构统一**：`{ "summary": { … 汇总卡片 … }, "rows": [ … 每行数据 … ] }`  
> **导出**：所有查询接口均有对应的 `/export` 端点，返回 `.xlsx` 文件（`Content-Disposition: attachment`）。

---

### 8.A.1 平台统计

`GET /api/analytics/pay/platform-daily`  `GET /api/analytics/pay/platform-daily/export`

显示整个平台每日的代收汇总数据，无商户/产品拆分。

**查询参数**：

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `startAt` | ISO-8601 datetime | 否 | 开始时间，默认近 30 天第 1 天 00:00 |
| `endAt` | ISO-8601 datetime | 否 | 结束时间，默认明日 00:00 |

**响应示例**：

```json
{
  "summary": {
    "totalCount": 3000,
    "successCount": 2500,
    "totalAmount": 1500000.00,
    "successAmount": 1250000.00,
    "fee": 7500.00,
    "platformIncome": 3750.00,
    "successRate": 83.333333
  },
  "rows": [
    {
      "date": "2026-09-14",
      "totalCount": 120,
      "successCount": 100,
      "totalAmount": 60000.00,
      "successAmount": 50000.00,
      "fee": 300.00,
      "platformIncome": 150.00,
      "successRate": 83.333333
    }
  ]
}
```

| 字段 | 说明 |
|---|---|
| `fee` | 成功订单商户手续费合计 |
| `platformIncome` | 成功订单平台净收益（fee − 通道成本 − 代理佣金） |
| `successRate` | 成功率（百分比，6 位小数） |

---

### 8.A.2 商户统计

`GET /api/analytics/pay/merchant-daily`  `GET /api/analytics/pay/merchant-daily/export`

按 **日期 × 商户** 聚合，查看每个商户每日的代收数据。

**查询参数**：

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `startAt` | ISO-8601 datetime | 否 | 默认今日 00:00 |
| `endAt` | ISO-8601 datetime | 否 | 默认明日 00:00 |
| `merchantId` | long | 否 | 精确匹配商户 ID |
| `merchantAccount` | string | 否 | 模糊匹配商户账号或商户名称 |

**响应示例**：

```json
{
  "summary": {
    "totalCount": 500,
    "successCount": 420,
    "successAmount": 210000.00,
    "fee": 1260.00,
    "platformIncome": 630.00,
    "successRate": 84.000000
  },
  "rows": [
    {
      "date": "2026-09-14",
      "merchantId": 3,
      "merchantName": "xile168",
      "totalCount": 57,
      "successCount": 48,
      "successAmount": 24000.00,
      "fee": 144.00,
      "platformIncome": 72.00,
      "successRate": 84.210526
    }
  ]
}
```

---

### 8.A.3 通道统计

`GET /api/analytics/pay/channel-daily`  `GET /api/analytics/pay/channel-daily/export`

按 **日期 × 通道** 聚合，查看每个通道每日的代收数据。

**查询参数**：

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `startAt` | ISO-8601 datetime | 否 | 默认今日 00:00 |
| `endAt` | ISO-8601 datetime | 否 | 默认明日 00:00 |
| `channelId` | long | 否 | 精确匹配通道 ID |
| `productId` | long | 否 | 精确匹配产品 ID（过滤属于该产品的通道） |
| `supplierId` | long | 否 | 精确匹配供应商 ID |
| `channelName` | string | 否 | 模糊匹配通道名称 |

**响应示例**：

```json
{
  "summary": {
    "totalCount": 200,
    "successCount": 160,
    "successAmount": 80000.00,
    "channelCost": 480.00,
    "successRate": 80.000000
  },
  "rows": [
    {
      "date": "2026-09-14",
      "channelId": 12,
      "channelName": "快捷支付A",
      "productId": 1003,
      "productName": "支付宝小额UID",
      "totalCount": 50,
      "successCount": 42,
      "successAmount": 21000.00,
      "channelCost": 126.00,
      "successRate": 84.000000
    }
  ]
}
```

| 字段 | 说明 |
|---|---|
| `channelCost` | 成功订单通道成本合计（比例费 + 单笔固定费） |

---

### 8.A.4 产品统计

`GET /api/analytics/pay/product-daily`  `GET /api/analytics/pay/product-daily/export`

按 **日期 × 产品** 聚合，查看每个产品每日的代收数据。

**查询参数**：

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `startAt` | ISO-8601 datetime | 否 | 默认今日 00:00 |
| `endAt` | ISO-8601 datetime | 否 | 默认明日 00:00 |
| `productId` | long | 否 | 精确匹配产品 ID |

**响应示例**：

```json
{
  "summary": {
    "totalCount": 300,
    "successCount": 240,
    "totalAmount": 120000.00,
    "successAmount": 96000.00,
    "platformIncome": 576.00,
    "successRate": 80.000000
  },
  "rows": [
    {
      "date": "2026-09-14",
      "productId": 1003,
      "productName": "支付宝小额UID",
      "totalCount": 80,
      "totalAmount": 32000.00,
      "successCount": 65,
      "successAmount": 26000.00,
      "platformIncome": 156.00,
      "successRate": 81.250000
    }
  ]
}
```

| 字段 | 说明 |
|---|---|
| `totalAmount` | 全部订单金额合计（不限状态） |
| `platformIncome` | 成功订单平台净收益（fee − 通道成本 − 代理佣金） |

---

### 8.A.5 代理统计

`GET /api/analytics/pay/agent-daily`  `GET /api/analytics/pay/agent-daily/export`

按 **日期 × 代理** 聚合，查看代理名下商户的代收数据及代理佣金。

**查询参数**：

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `startAt` | ISO-8601 datetime | 否 | 默认今日 00:00 |
| `endAt` | ISO-8601 datetime | 否 | 默认明日 00:00 |
| `agentId` | long | 否 | 精确匹配代理 ID |
| `agentAccount` | string | 否 | 模糊匹配代理账号 |

**响应示例**：

```json
{
  "summary": {
    "totalCount": 400,
    "successCount": 320,
    "totalAmount": 160000.00,
    "successAmount": 128000.00,
    "agentCommission": 768.00,
    "successRate": 80.000000
  },
  "rows": [
    {
      "date": "2026-09-14",
      "agentId": 5,
      "agentAccount": "agent001",
      "totalCount": 100,
      "totalAmount": 40000.00,
      "successCount": 80,
      "successAmount": 32000.00,
      "agentCommission": 192.00,
      "successRate": 80.000000
    }
  ]
}
```

| 字段 | 说明 |
|---|---|
| `totalAmount` | 全部订单金额合计（不限状态） |
| `agentCommission` | 成功订单代理佣金合计 |

---

### 8.A.6 商户-产品统计

`GET /api/analytics/pay/merchant-product-daily`  `GET /api/analytics/pay/merchant-product-daily/export`

按 **日期 × 商户 × 产品** 三维聚合，灵活支持两种查询场景：

- **选商户**：传 `merchantId` 或 `merchantAccount` → 查看该商户跑了哪些产品、各产品成功情况
- **选产品**：传 `productId` 或 `productName` → 查看该产品有哪些商户在跑、各自成功率

**查询参数**：

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `startAt` | ISO-8601 datetime | 否 | 默认今日 00:00 |
| `endAt` | ISO-8601 datetime | 否 | 默认明日 00:00 |
| `merchantId` | long | 否 | 精确匹配商户 ID |
| `merchantAccount` | string | 否 | 模糊匹配商户账号或商户名称 |
| `productId` | long | 否 | 精确匹配产品 ID |
| `productName` | string | 否 | 模糊匹配产品名称 |

> 四个过滤参数可任意组合，均不传时返回全量商户×产品日报。结果按日期降序、成交金额降序排列。

**响应示例**：

```json
{
  "summary": {
    "totalCount": 1228,
    "successCount": 980,
    "successAmount": 212545.00,
    "fee": 14318.52,
    "platformIncome": 1895.66,
    "merchantIncome": 198226.48,
    "successRate": 79.804559
  },
  "rows": [
    {
      "date": "2026-09-04",
      "merchantId": 1782560326,
      "merchantName": "sdx888",
      "productId": 1003,
      "productName": "支付宝小额UID",
      "totalCount": 9,
      "successCount": 3,
      "successAmount": 1202.00,
      "fee": 73.92,
      "platformIncome": 14.14,
      "merchantIncome": 1128.08,
      "successRate": 33.333333
    }
  ]
}
```

| 字段 | 说明 |
|---|---|
| `fee` | 成功订单商户手续费合计（元） |
| `platformIncome` | 成功订单平台净收益（元） |
| `merchantIncome` | 商户实收 = `successAmount − fee`（元） |
| `successRate` | 支付成功率（百分比，6 位小数） |

**前端操作列**：行内可提供「费率明细」跳转链接，指向该商户的产品费率配置页（`merchantId` + `productId` 参数）。

---

## 9A. 实时监控

> 实时监控提供以商户和供应商为维度的当前业务状态快照，默认统计今日数据与近 1 小时成功率，无需传参。

### 9A.1 支付监控（商户维度）
`GET /api/realtime/merchants`

**响应示例**（数组，每条代表一个商户）:
```json
[
  {
    "merchantId": 1,
    "merchantName": "测试商户",
    "account": "merchant001",
    "balance": 5000.00,
    "status": 1,
    "orderEnabled": 1,
    "todaySuccessCount": 120,
    "todaySuccessAmount": 60000.00,
    "todayPlatformIncome": 360.00,
    "last1hSuccessCount": 15,
    "last1hTotalCount": 18,
    "last1hSuccessRate": 83.333333
  }
]
```

| 字段 | 说明 |
|------|------|
| `balance` | 商户当前余额 |
| `todaySuccessCount` | 今日成功订单数 |
| `todaySuccessAmount` | 今日成功订单总金额 |
| `todayPlatformIncome` | 今日平台收益 |
| `last1hSuccessCount` | 近 1 小时成功单数 |
| `last1hTotalCount` | 近 1 小时总单数 |
| `last1hSuccessRate` | 近 1 小时成功率（百分比） |

### 9A.2 代付监控（供应商维度）
`GET /api/realtime/suppliers`

**响应示例**（数组，每条代表一个供应商）:
```json
[
  {
    "supplierId": 2,
    "supplierName": "汇盈代付",
    "balance": 200000.00,
    "status": 1,
    "todaySuccessCount": 45,
    "todaySuccessAmount": 90000.00,
    "todayPlatformIncome": 270.00,
    "last1hSuccessCount": 8,
    "last1hTotalCount": 10,
    "last1hSuccessRate": 80.000000
  }
]
```

字段说明同 9A.1（代付监控不含 `orderType` 字段，代收/代付各用独立接口区分）。

---

## 10. U 充值模块

> 所需权限：`finance.usdt_recharge.view`（查询）、`finance.usdt_recharge.manage`（管理）

### 订单状态流转

**充值上分（唯一用途）**：

```
pending_rate → pending_transfer → pending_confirm → completed
（待设置汇率）  （待商户转账）      （待租户确认）      （已完成上分）
```

**取消**：除 `cancelled` 外均可取消；`completed` 的充值订单取消会冲回上分。

**状态码一览**（列表/筛选用 `status` 字段，与库中值一致）：

| status | 中文展示 | 终态 | 说明 |
|---|---|---|---|
| `pending_rate` | 待设置汇率 | 否 | 商户提交申请后的初始状态 |
| `pending_transfer` | 待商户转账 | 否 | 租户已设汇率并下发收款地址；商户或租户可确认已转账 |
| `pending_confirm` | 待确认上分 | 否 | 已确认转账，等待租户核实并上分 |
| `completed` | 已完成 | 否* | 已上分；租户仍可取消并冲回余额 |
| `cancelled` | 已取消 | 是 | 不可再操作 |

> \*`completed` 业务上视为成功终态，但租户后台仍允许「取消」冲回。

**前端状态控制（租户后台）**：按当前行 `status` 控制按钮显隐，勿对所有订单展示全部操作；后端仍会校验状态，错状态返回 `400`。

| 当前 `status` | 可展示操作 | 对应接口 | 成功后 `status` |
|---|---|---|---|
| `pending_rate` | 设置汇率、取消 | `PUT .../set-rate`、`PUT .../cancel` | `pending_transfer` / `pending_confirm` / `cancelled` |
| `pending_transfer` | 完成转账、取消 | `PUT .../submit-transfer`、`PUT .../cancel` | `pending_confirm` / `cancelled` |
| `pending_confirm` | 确认上分/确认还款、取消 | `PUT .../confirm`、`PUT .../cancel` | `completed` / `cancelled` |
| `completed` | 取消（仅 `purpose=recharge`） | `PUT .../cancel` | `cancelled` |
| `cancelled` | （无写操作） | — | — |

> **还 U 还预付款**（商户提交或租户代建）直接进入 `pending_transfer`，列表行勿展示「设置汇率」。

租户创建订单（`POST /api/usdt-recharge`）跳过 `pending_rate`，直接进入 `pending_transfer`（还 CNY 为 `pending_confirm`）。

### 汇率计算公式

| 字段 | 说明 |
|---|---|
| `usdtBaseRate` | 租户设置的基础汇率（如欧易第一档），不含上浮 |
| `usdtMarkup` | 商户上浮（在商户配置页设置），商户实际享受的加成 |
| `agentUsdtMarkup` | 代理上浮快照（来源：`agent.usdtMarkup`），下单时从所属代理读取并快照到订单 |
| `effectiveRate` | 实际汇率 = usdtBaseRate + usdtMarkup |
| `cnyAmount` | 上分 CNY = effectiveRate × usdtAmount |
| `agentProfit` | 代理利润 = (agentUsdtMarkup − usdtMarkup) × usdtAmount |

> **说明**：代理 U 充值上浮统一在**代理编辑页**（`agent.usdtMarkup`）配置，不再在商户配置页设置。

### 10.1 查询 U 充值订单列表

`GET /api/usdt-recharge`  **权限**：`finance.usdt_recharge.view`

**查询参数**：

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| pageNumber | int | 否 | 默认 1 |
| pageSize | int | 否 | 默认 20 |
| platformOrderNo | string | 否 | 平台单号（模糊） |
| merchantAccount | string | 否 | 商户账号（模糊） |
| merchantType | string | 否 | `pay` / `withdraw` |
| status | string | 否 | 状态过滤，取值见上文「状态码一览」 |
| createdBy | string | 否 | `merchant` / `tenant` |
| startAt / endAt | ISO 8601 | 否 | 创建时间范围 |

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
      "usdtBaseRate": 7.10,
      "usdtMarkup": 0.00,
      "agentUsdtMarkup": 0.10,
      "effectiveRate": 7.10,
      "cnyAmount": 710.00,
      "agentProfit": 0.00,
      "usdtWalletAddress": "TRC20xxxxx",
      "receiptUrl": null,
      "status": "completed",
      "purpose": "recharge",
      "repayMethod": null,
      "createdBy": "merchant",
      "note": null,
      "confirmedAt": "2026-06-07T10:30:00",
      "createdAt": "2026-06-07T10:00:00",
      "updatedAt": "2026-06-07T10:30:00"
    }
  ]
}
```

### 10.1A U 充值汇总统计

`GET /api/usdt-recharge/stats`  **权限**：`finance.usdt_recharge.view`

与列表筛选条件**完全联动**：传入与 `10.1` 相同的查询参数，返回当前筛选范围内的聚合数据。

> **取消订单处理规则**：未传 `status` 筛选时，统计**默认排除** `cancelled`（已取消）订单，USDT 总额和上分人民币仅计入有效订单。如需查看已取消订单的金额合计，请显式传 `status=cancelled`。
>
> 如需仅统计**实际已上分**的数据，请在筛选条件中传 `status=completed`。

**查询参数**：与 `10.1` 列表接口相同（pageNumber / pageSize 被忽略，全量统计）。

**响应示例**：
```json
{
  "total": 8,
  "totalUsdtAmount": 2500.000000,
  "totalCnyAmount": 17750.00
}
```

| 字段 | 类型 | 说明 |
|---|---|---|
| `total` | long | 符合筛选条件的订单总数 |
| `totalUsdtAmount` | decimal(18,6) | USDT 总额 |
| `totalCnyAmount` | decimal(18,2) | 上分人民币总额（元） |

---

### 10.2 租户主动创建 U 充值 / 还预付款订单

`POST /api/usdt-recharge`  **权限**：`finance.usdt_recharge.manage`

**前置状态**：无（新建）。**成功后状态**：`pending_transfer`。

**请求体**：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `merchantAccount` | string | 是 | 本租户下商户账号；**须从** [商户选项列表](docs/api-merchant.md#4a0-代收商户选项列表下拉专用) **选择**（`account` 字段），勿手填 |
| `merchantType` | string | 是 | `pay`（上分到代收余额）或 `withdraw`（上分到代付余额） |
| `usdtAmount` | decimal | 是 | USDT 数量，须 **> 0** |
| `usdtBaseRate` | decimal | 是 | 基础汇率（不含上浮），须 **> 0** |
| `note` | string | 否 | 备注 |

**充值示例**：

```json
{
  "merchantAccount": "m001",
  "merchantType": "pay",
  "usdtAmount": "100",
  "usdtBaseRate": "7.10",
  "note": "补充充值"
}
```

**说明**：
- 跳过 `pending_rate`，创建时已算好 `effectiveRate`、`cnyAmount`。
- 须配置 `usdt_wallet_address`，并发 Telegram 通知。
- `merchantAccount` 获取方式见 [前端对接指南 · 代建弹窗商户选择](../frontend_integration.md#租户后台--页面建议)。

**常见错误**：

| HTTP | message 示例 |
|---|---|
| 400 | `USDT金额必须大于0` / `汇率必须大于0` / `merchantType 必须为 pay 或 withdraw` |
| 400 | `代收商户不存在：xxx` / `代付商户不存在：xxx` |
| 400 | `租户尚未配置 USDT 收款地址，请先在系统配置中添加` |

### 10.3 设置汇率

`PUT /api/usdt-recharge/{platformOrderNo}/set-rate`  **权限**：`finance.usdt_recharge.manage`

**路径参数**：`platformOrderNo` — 平台单号（必填）。

**前置状态**：`pending_rate`（U充值订单才有此状态）。

**请求体**：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `usdtBaseRate` | decimal | 是 | 基础汇率，须 **> 0** |

```json
{ "usdtBaseRate": "7.10" }
```

**成功后状态**：`pending_transfer`。

**说明**：
- 写入 `effectiveRate = usdtBaseRate + 商户 usdtMarkup`；写入 `cnyAmount = effectiveRate × usdtAmount`。
- 写入 `usdt_wallet_address` 并 Telegram 通知商户群。

**常见错误**：

| HTTP | message 示例 |
|---|---|
| 404 | `U充值订单不存在` |
| 400 | `订单当前状态为 pending_transfer，不允许该操作` |
| 400 | `汇率必须大于0` |

### 10.4 租户代商户确认已转账

`PUT /api/usdt-recharge/{platformOrderNo}/submit-transfer`  **权限**：`finance.usdt_recharge.manage`

**路径参数**：`platformOrderNo` — 平台单号（必填）。

**前置状态**：`pending_transfer`（其他状态返回 `400`）。

**成功后状态**：`pending_confirm`。

**请求体**（整个 body 可省略）：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `receiptUrl` | string | 否 | 转账回单 URL；可不传或传空 |

```json
{ "receiptUrl": "https://example.com/receipt.png" }
```

**说明**：
- 与商户门户 `PUT /api/merchant/usdt-recharge/{platformOrderNo}/submit-transfer` 效果相同。
- 前端仅在 `pending_transfer` 行展示「完成转账」按钮。

**常见错误**：

| HTTP | message 示例 |
|---|---|
| 404 | `U充值订单不存在` |
| 400 | `订单当前状态为 xxx，不允许该操作` |

### 10.5 确认上分

`PUT /api/usdt-recharge/{platformOrderNo}/confirm`  **权限**：`finance.usdt_recharge.manage`

**路径参数**：`platformOrderNo` — 平台单号（必填）。

**请求体**：无。

**前置状态**：`pending_confirm`（其他状态返回 `400`）。

**成功后状态**：`completed`（响应含 `confirmedAt`）。

**说明**（确认后账务）：
- `balance += cnyAmount`；代理利润入账；写入 `ledger_transaction`（`bizType=usdt_recharge`）

**常见错误**：

| HTTP | message 示例 |
|---|---|
| 404 | `U充值订单不存在` |
| 400 | `订单当前状态为 xxx，不允许该操作` |
| 400 | `上分金额异常，请检查汇率配置` |

### 10.6 取消订单

`PUT /api/usdt-recharge/{platformOrderNo}/cancel`  **权限**：`finance.usdt_recharge.manage`

**路径参数**：`platformOrderNo` — 平台单号（必填）。

**前置状态**：`pending_rate` / `pending_transfer` / `pending_confirm` / `completed`（`cancelled` 不可再取消）。

**成功后状态**：`cancelled`。

**请求体**（整个 body 可省略）：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `note` | string | 否 | 取消原因，写入订单 `note` |

```json
{ "note": "取消原因" }
```

**说明**：
- `pending_rate` / `pending_transfer` / `pending_confirm`：仅改状态，不涉及余额。
- `completed`：冲回商户 `cnyAmount` 及代理利润（若有），写冲回账本；**建议前端二次确认**。
- `cancelled`：返回 `400` `订单已取消`。

**常见错误**：

| HTTP | message 示例 |
|---|---|
| 404 | `U充值订单不存在` |
| 400 | `订单已取消` |
| 400 | `余额不足`（已完成订单冲回时商户余额不足） |
| 400 | `上分金额异常，无法取消` |

### 10.7 查询欧易实时汇率

`GET /api/usdt-recharge/okx-rates`  **权限**：`finance.usdt_recharge.view`

**查询参数**：

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `limit` | int | 否 | 返回档位数，默认 5，最大 10 |

**响应示例**：

```json
[
  {
    "nickname": "张三",
    "price": "7.1300",
    "availableAmount": "50000.00",
    "minLimit": "300.00",
    "maxLimit": "50000.00"
  }
]
```

**说明**：调用欧易 C2C P2P 订单簿接口（`tradingOrders/books`，`side=sell`，`userType=all`），查询商家**出售 USDT** 的报价（即购买 1 USDT 需支付的 CNY），单次获取约 200 条，从中取**最高价前 N 档**，返回结果按单价**升序**排列（从低到高，与 Telegram `/okxs` 一致），供租户参考设置汇率。无需认证，网络不可达时返回空数组。

### 10.8 商户上浮配置

在 `POST /api/pay/merchants`（新建）或 `PUT /api/pay/merchants/{id}`（编辑）代收商户时，可传入商户上浮：

```json
{
  "usdtMarkup": "0.10"
}
```

代付商户（`/api/withdraw/merchants`）同理。

> **代理上浮**（原 `agentUsdtMarkup`）已统一移至**代理配置**（`PUT /api/system/agents/{id}`，字段 `usdtMarkup`），不再在商户页面设置。

### USDT 收款地址配置

> `usdt_wallet_address` 在新建租户时已自动预置到 `system_config`（`group=finance`，`uiWidget=textarea`）。
> 前端无需手动创建配置项，直接按 Schema 驱动渲染即可。

**读取**（前端渲染配置表单）：

```
GET /api/system/config/tenant?group=finance
→ 返回含 uiWidget/uiProps/configName/configValue 等元数据的列表
```

**保存**（租户运营填入地址后提交）：

```
POST /api/system/config/tenant
{ "configKey": "usdt_wallet_address", "configValue": "TTrRWTYLgkGwsnxWuDnzSc9iE2BCs4ihRY" }
```

> 地址须为合法 TRC20 格式（`T` 开头、34 位 Base58），非法值返回 `400`：`TRC20 钱包地址格式不正确，须为 T 开头的 34 位 Base58 地址`。

**机器人 `/usdt` 命令回复模板**（`usdt_bot_reply_template`，同 `group=finance`）：

- 租户在系统配置中编辑模板文案，`{walletAddress}` 自动填入上方 `usdt_wallet_address`
- 另支持 `{walletPrefix}`（地址前 8 位）、`{walletSuffix}`（地址后 8 位）用于核对提示
- 未配置模板时使用系统内置默认格式

---

## 10.A 预付记录（借款 + 还预付）

> 所需权限：`finance.prepay.view`（查询）、`finance.prepay.manage`（管理）  
> 单号前缀 **`PP`**。涵盖两类操作：  
> - **发起预付（borrow）**：商户向平台「借 U」，确认后 CNY 余额 +，`prepay_usdt` 欠款 +  
> - **还预付（repay）**：商户归还欠款，分两种方式：  
>   - 还 U（`repay_method=usdt`）：只减 `prepay_usdt` 欠款，CNY 余额不变，**不产生账本流水**  
>   - 还 CNY（`repay_method=cny`）：CNY 余额 −，`prepay_usdt` 欠款 −，产生 `prepay_repay` 流水

### 状态流转

**发起预付（`order_type=borrow`）**：

```
pending_rate → pending_confirm → completed
（待设汇率）    （待确认放款）    （已完成）
     ↓              ↓
  cancelled      cancelled
```

**还预付·还 U（`order_type=repay, repay_method=usdt`）**：

```
pending_transfer → pending_confirm → completed
（待商户转账）      （待租户确认）      （已完成）
      ↓                  ↓
  cancelled           cancelled
```

商户提交后直接进入 `pending_transfer`，无需设置汇率。

**还预付·还 CNY（`order_type=repay, repay_method=cny`）**：

```
pending_rate → pending_confirm → completed
（待设汇率）    （待确认扣款）    （已完成）
     ↓              ↓
  cancelled      cancelled
```

### 前端状态控制（租户后台，按 `order_type` + `status` 控制按钮）

| `order_type` | 当前 `status` | 可展示操作 | 接口 | 成功后 `status` |
|---|---|---|---|---|
| `borrow` | `pending_rate` | 设置汇率、取消 | `PUT .../set-rate`、`PUT .../cancel` | `pending_confirm` / `cancelled` |
| `borrow` | `pending_confirm` | 确认放款、取消 | `PUT .../confirm`、`PUT .../cancel` | `completed` / `cancelled` |
| `repay` | `pending_transfer` | 完成转账、取消 | `PUT .../submit-transfer`、`PUT .../cancel` | `pending_confirm` / `cancelled` |
| `repay` | `pending_confirm` | 确认还款、取消 | `PUT .../confirm`、`PUT .../cancel` | `completed` / `cancelled` |
| `borrow`/`repay` | `completed` / `cancelled` | 无 | — | — |

### 10.A.1 查询预付记录列表

`GET /api/prepay/orders`  **权限**：`finance.prepay.view`

| 参数 | 类型 | 说明 |
|---|---|---|
| pageNumber / pageSize | int | 分页 |
| platformOrderNo | string | 单号模糊 |
| merchantAccount | string | 商户账号模糊 |
| merchantType | string | `pay` / `withdraw` |
| orderType | string | `borrow` / `repay`（不传=全部） |
| repayMethod | string | `usdt` / `cny`（仅 `orderType=repay` 时有意义） |
| status | string | `pending_rate` / `pending_transfer` / `pending_confirm` / `completed` / `cancelled` |
| startAt / endAt | ISO 8601 | 创建时间 |

**响应 `records` 单条**：

```json
{
  "platformOrderNo": "PP2026061300000001",
  "orderType": "borrow",
  "repayMethod": null,
  "merchantType": "pay",
  "merchantAccount": "m001",
  "usdtAmount": 100.000000,
  "usdtBaseRate": 7.00,
  "usdtMarkup": 0.10,
  "effectiveRate": 7.10,
  "cnyAmount": 710.00,
  "prepayUsdtBefore": 0.000000,
  "prepayUsdtAfter": 100.000000,
  "status": "completed",
  "createdBy": "merchant",
  "note": "借款",
  "confirmedAt": "2026-06-13T10:01:00",
  "createdAt": "2026-06-13T10:00:00"
}
```

| 字段 | 说明 |
|---|---|
| `orderType` | `borrow`=发起预付；`repay`=还预付 |
| `repayMethod` | `borrow` 时为 null；`repay` 时为 `usdt` 或 `cny` |
| `cnyAmount` | **人民币变动金额**：借款=到账 CNY；还 CNY=扣款 CNY；还 U=null（无 CNY 变动） |
| `prepayUsdtBefore` | 操作前商户 `prepay_usdt` 欠款快照（completed 后填入） |
| `prepayUsdtAfter` | 操作后商户 `prepay_usdt` 欠款快照（completed 后填入） |
| `usdtAmount` | 借款=借款USDT；还U=还款USDT；还CNY=折算USDT（pending_rate 阶段为 null） |

### 10.A.1A 租户主动创建预付借款

`POST /api/prepay/orders`  **权限**：`finance.prepay.manage`

**成功后状态**：`pending_confirm`（创建时已设汇率，跳过 `pending_rate`）。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `merchantAccount` | string | 是 | 商户账号 |
| `merchantType` | string | 是 | `pay` / `withdraw` |
| `usdtAmount` | decimal | 二选一 | 借款 USDT 数量 |
| `cnyAmount` | decimal | 二选一 | 期望到账 CNY（按汇率重算 USDT） |
| `usdtBaseRate` | decimal | 是 | 基础汇率（不含上浮） |
| `note` | string | 否 | 备注 |

```json
{
  "merchantAccount": "m001",
  "merchantType": "pay",
  "usdtAmount": "100",
  "usdtBaseRate": "7.10"
}
```

### 10.A.1B 租户主动创建还预付

`POST /api/prepay/orders/repay`  **权限**：`finance.prepay.manage`

**成功后状态**：`pending_transfer`（还U）或 `pending_confirm`（还CNY 设汇率后跳过转账）等待租户确认。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `merchantAccount` | string | 是 | 商户账号 |
| `merchantType` | string | 是 | `pay` / `withdraw` |
| `repayMethod` | string | 是 | `usdt`（还U）或 `cny`（还CNY） |
| `usdtAmount` | decimal | 条件 | 还 U 时**必填**，须 > 0 |
| `cnyAmount` | decimal | 条件 | 还 CNY 时**必填**，须 > 0 |
| `usdtBaseRate` | decimal | 条件 | 还 CNY 时**必填**，基础汇率 |
| `note` | string | 否 | 备注 |

**还 U 示例**：
```json
{
  "merchantAccount": "m001",
  "merchantType": "pay",
  "repayMethod": "usdt",
  "usdtAmount": "50",
  "note": "代商户还U"
}
```

**还 CNY 示例**：
```json
{
  "merchantAccount": "m001",
  "merchantType": "pay",
  "repayMethod": "cny",
  "cnyAmount": "355.00",
  "usdtBaseRate": "7.10",
  "note": "代商户还CNY"
}
```

### 10.A.2 设置汇率

`PUT /api/prepay/orders/{platformOrderNo}/set-rate`  **权限**：`finance.prepay.manage`

**前置状态**：`pending_rate` → **成功后** `pending_confirm`

```json
{ "usdtBaseRate": "7.10" }
```

- `effectiveRate = usdtBaseRate + 订单 usdtMarkup`
- 借款：`cnyAmount = effectiveRate × usdtAmount`
- 还 CNY：`usdtAmount = cnyAmount ÷ effectiveRate`

### 10.A.3 还预付·提交转账（还U专用）

`PUT /api/prepay/orders/{platformOrderNo}/submit-transfer`  **权限**：`finance.prepay.manage`

**前置状态**：`pending_transfer` → **成功后** `pending_confirm`

**说明**：仅还 U 订单会出现 `pending_transfer` 状态，商户已完成 USDT 链上转账后调用。

### 10.A.4 确认（放款/还款）

`PUT /api/prepay/orders/{platformOrderNo}/confirm`  **权限**：`finance.prepay.manage`

**前置状态**：`pending_confirm` → **成功后** `completed`

| `order_type` | `repay_method` | 确认后账务 |
|---|---|---|
| `borrow` | — | `balance += cnyAmount`；`prepay_usdt += usdtAmount`；流水 `prepay_borrow` |
| `repay` | `usdt` | **仅** `prepay_usdt -= usdtAmount`；CNY 余额不变；**无账本流水** |
| `repay` | `cny` | `balance -= cnyAmount`；`prepay_usdt -= usdtAmount`；流水 `prepay_repay` |

### 10.A.5 取消

`PUT /api/prepay/orders/{platformOrderNo}/cancel`  **权限**：`finance.prepay.manage`

```json
{ "note": "取消原因" }
```

- 仅 `pending_rate` / `pending_transfer` / `pending_confirm` 可取消；`completed` 返回 `400`。

### 10.A.6 导出预付记录

`GET /api/prepay/orders/export`  **权限**：`finance.prepay.export`

查询参数与列表接口（10.A.1）完全相同，最多导出 50000 条。

响应为 `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` 二进制文件流，文件名 `预付记录.xlsx`。

**Excel 列说明：**

| 列名 | 字段 | 说明 |
|---|---|---|
| 平台单号 | `platformOrderNo` | — |
| 订单类型 | `orderType` | `borrow`=借款；`repay`=还预付 |
| 还款方式 | `repayMethod` | `usdt`/`cny`（仅 repay 有值） |
| 商户类型 | `merchantType` | `pay`/`withdraw` |
| 商户账号 | `merchantAccount` | — |
| USDT 金额 | `usdtAmount` | — |
| USDT 基准汇率 | `usdtBaseRate` | — |
| 汇率加成 | `usdtMarkup` | — |
| 生效汇率 | `effectiveRate` | — |
| 人民币金额（元） | `cnyAmount` | repay-usdt 时为 null |
| 操作前预付欠款（USDT） | `prepayUsdtBefore` | 完成后填写 |
| 操作后预付欠款（USDT） | `prepayUsdtAfter` | 完成后填写 |
| 状态 | `status` | 见状态码一览表 |
| 操作人 | `createdBy` | — |
| 备注 | `note` | — |
| 确认时间 | `confirmedAt` | — |
| 创建时间 | `createdAt` | — |

### 商户详情中的欠款字段

代收/代付商户列表与详情（`GET /api/pay/merchants`、`GET /api/withdraw/merchants`）响应新增：

| 字段 | 类型 | 说明 |
|---|---|---|
| `prepayUsdt` | decimal(18,6) | 当前 USDT 预付款欠款；**代收与代付各自独立** |

---

## 10.B 供应商预付记录

> **权限**：`finance.supplier_prepay.view`（查询）、`finance.supplier_prepay.manage`（管理）

记录平台向代收/代付供应商的**预付款**（借预付）和**还款**（还预付）。  
Bot 群操作（`+xxx`/`-xxx` 命令）会自动向此表写入 `created_by=bot` 的已完成记录；后台也可手动录入。  

> ⚠️ Bot 写入的正式预付记录**仅做审计追踪，不自动改动供应商余额**；余额变动须通过结算流程处理。

### 10.B.1 状态说明

| status | 含义 |
|---|---|
| `completed` | 已完成（Bot 直接写入 / 后台手动录入均为此状态） |
| `cancelled` | 已取消 |

### 10.B.2 列表查询

`GET /api/prepay/supplier-orders`  **权限**：`finance.supplier_prepay.view`

| 参数 | 类型 | 说明 |
|---|---|---|
| `pageNumber` | int | 默认 1 |
| `pageSize` | int | 默认 20 |
| `platformOrderNo` | string | 模糊匹配 |
| `supplierName` | string | 模糊匹配 |
| `supplierType` | string | `pay` / `withdraw` |
| `orderType` | string | `borrow` / `repay` |
| `status` | string | `completed` / `cancelled` |
| `startAt` | ISO datetime | 创建时间起 |
| `endAt` | ISO datetime | 创建时间止 |

响应示例：
```json
{
  "total": 5,
  "pageNumber": 1,
  "pageSize": 20,
  "list": [
    {
      "platformOrderNo": "SP20260908xxxxxx",
      "orderType": "borrow",
      "supplierType": "pay",
      "supplierName": "盛联支付",
      "usdtAmount": 1500.000000,
      "effectiveRate": 6.7700,
      "cnyAmount": 10155.00,
      "prepayCnyBefore": null,
      "prepayCnyAfter": null,
      "status": "completed",
      "createdBy": "bot",
      "note": "1500*6.77=10155.00",
      "operatorUsername": "xiaoying",
      "confirmedAt": "2026-09-08T14:26:36",
      "createdAt": "2026-09-08T14:26:36"
    }
  ]
}
```

| 字段 | 说明 |
|---|---|
| `orderType` | `borrow`=借预付（下发）；`repay`=还预付（回款） |
| `supplierType` | `pay`=代收供应商；`withdraw`=代付供应商 |
| `usdtAmount` | Bot 乘法表达式（如 `+1500*6.77`）时填写，纯 CNY 命令为 null |
| `effectiveRate` | 汇率，同上 |
| `cnyAmount` | 变动的人民币金额（正数） |
| `createdBy` | `bot`=Bot群直接记录；`tenant`=后台手动录入 |
| `operatorUsername` | Bot 操作人 Telegram 用户名（后台录入时为 null） |

### 10.B.3 后台手动创建

`POST /api/prepay/supplier-orders`  **权限**：`finance.supplier_prepay.manage`

```json
{
  "supplierType": "pay",
  "supplierName": "盛联支付",
  "orderType": "borrow",
  "cnyAmount": 10000.00,
  "usdtAmount": 1500.000000,
  "effectiveRate": 6.67,
  "note": "手动录入"
}
```

| 字段 | 必填 | 说明 |
|---|---|---|
| `supplierType` | ✓ | `pay` / `withdraw` |
| `supplierName` | ✓ | 必须与数据库中供应商名称完全匹配 |
| `orderType` | ✓ | `borrow` / `repay` |
| `cnyAmount` | ✓ | 人民币金额，必须 > 0 |
| `usdtAmount` | — | USDT 数量（可选） |
| `effectiveRate` | — | 汇率（可选） |
| `note` | — | 备注 |

返回同列表单条结构。

### 10.B.4 取消

`PUT /api/prepay/supplier-orders/{platformOrderNo}/cancel`  **权限**：`finance.supplier_prepay.manage`

```json
{ "note": "取消原因" }
```

- 仅 `completed` 状态可取消（`cancelled` 返回 `400`）。

## 11. 报表模块

> **权限要求**：通道报表 `finance.channel_report.view`，商户报表 `finance.merchant_report.view`，代理报表 `finance.agent_report.view`；对应导出权限分别为 `finance.channel_report.export`、`finance.merchant_report.export`、`finance.agent_report.export`。

所有报表均以**成功订单**（`status=success`）统计，默认时间区间为**当日**。

### 通用响应字段（每行）

| 字段 | 类型 | 说明 |
|---|---|---|
| `name` | String | 维度名称（通道名 / 商户名 / 代理账号） |
| `orderType` | String | 「代收」/「代付」/「合计」 |
| `totalCount` | long | 总笔数 |
| `totalAmount` | BigDecimal | 总金额（元） |
| `totalFee` | BigDecimal | 费用合计（含义见各报表说明） |
| `avgFee` | BigDecimal | **平均**单笔费用 = totalFee / totalCount，精度 4 位；各报表语义见下 |
| `creditAmount` | BigDecimal | 入款金额（代收成功金额，元）；**通道报表不返回（null）** |
| `debitAmount` | BigDecimal | 出款金额（代付成功金额，元）；**通道报表不返回（null）** |
| `totalChannelSingleFee` | BigDecimal | 通道单笔固定费合计（元），**仅通道报表**填充，其余报表为 null |

---

### 11.1 通道报表

`GET /api/finance/reports/channels`

**查询参数**

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `startAt` | ISO-8601 datetime | 否 | 开始时间，默认今日 00:00 |
| `endAt` | ISO-8601 datetime | 否 | 结束时间，默认明日 00:00 |

**字段说明（通道报表特有语义）**

- `totalFee` = 成功订单 `cost` 之和（**通道总花费** = 比例费 + 单笔固定费）
- `avgFee` = **平均单笔通道成本**（totalFee / totalCount）
- `totalChannelSingleFee` = 成功订单 `channel_single_fee` 之和（固定费用分量，嵌入在 `totalFee` 内）
- `creditAmount` / `debitAmount`：**不返回（null）**，方向已由 `orderType` 区分，`totalAmount` 即交易总额

**响应示例**

```json
[
  {
    "name": "快捷支付通道A",
    "orderType": "代收",
    "totalCount": 120,
    "totalAmount": 60000.00,
    "totalFee": 720.00,
    "avgFee": 6.0000,
    "totalChannelSingleFee": 120.00,
    "creditAmount": null,
    "debitAmount": null
  },
  {
    "name": "银行卡代付通道B",
    "orderType": "代付",
    "totalCount": 30,
    "totalAmount": 15000.00,
    "totalFee": 195.00,
    "avgFee": 6.5000,
    "totalChannelSingleFee": 45.00,
    "creditAmount": null,
    "debitAmount": null
  }
]
```

### 11.2 通道报表导出

`GET /api/finance/reports/channels/export`

查询参数同 11.1，返回 Excel 文件（`Content-Disposition: attachment`）。

---

### 11.3 商户报表

`GET /api/finance/reports/merchants`

**查询参数**同 11.1。

**说明**：代收商户与代付商户各出一行（因系统中代收商户与代付商户为独立实体），`orderType` 分别为「代收」/「代付」。
- `totalFee` = 成功订单 `merchant_fee`（`amount × merchant_rate + single_fee`）之和
- `avgFee` = **平均单笔商户手续费**（totalFee / totalCount）
- `creditAmount` = 代收成功订单金额合计；`debitAmount` = 代付成功订单金额合计

**响应示例**

```json
[
  {
    "name": "测试商户",
    "orderType": "代收",
    "totalCount": 120,
    "totalAmount": 60000.00,
    "totalFee": 600.00,
    "avgFee": 5.0000,
    "totalChannelSingleFee": null,
    "creditAmount": 60000.00,
    "debitAmount": 0.00
  }
]
```

### 11.4 商户报表导出

`GET /api/finance/reports/merchants/export`

查询参数同 11.1，返回 Excel 文件。

---

### 11.5 代理报表

`GET /api/finance/reports/agents`

**查询参数**同 11.1。

**说明**：按代理合并代收 + 代付数据，每个代理一行，`orderType` = 「合计」。
- `creditAmount` = 该代理名下所有商户的代收成功金额
- `debitAmount` = 该代理名下所有商户的代付成功金额
- `totalFee` = 代理佣金合计（`agentCommission` 之和），**不是**商户手续费
- `avgFee` = **平均单笔代理佣金**（totalFee / totalCount）

**响应示例**

```json
[
  {
    "name": "agent001",
    "orderType": "合计",
    "totalCount": 150,
    "totalAmount": 75000.00,
    "totalFee": 750.00,
    "avgFee": 5.0000,
    "creditAmount": 60000.00,
    "debitAmount": 15000.00
  }
]
```

### 11.6 代理报表导出

`GET /api/finance/reports/agents/export`

查询参数同 11.1，返回 Excel 文件。
