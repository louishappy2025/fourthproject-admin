> [← 返回总览](../frontend_integration.md)

# 财务与统计

## 目录

- [7. 账单模块](#7-账单模块)
- [8. 账本流水](#8-账本流水)
- [9. 实时监控](#9-实时监控)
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
| `ownerId` | bigint | 精确匹配所有者 ID（商户/供应商/代理 ID） |
| `flowType` | string | 精确匹配，`credit`（入账）/ `debit`（出账），枚举值见 `GET /api/enums?types=ledger_flow_type` |
| `bizType` | string | 精确匹配，枚举值见 `GET /api/enums?types=ledger_biz_type` |
| `bizRef` | string | 业务单号模糊搜索 |
| `operatorUsername` | string | 操作人用户名模糊搜索（如 `admin`、`system`） |
| `startAt` | ISO DateTime | 操作时间起始（含） |
| `endAt` | ISO DateTime | 操作时间截止（含，建议传 `.999` 以覆盖毫秒精度记录） |

> ⚠️ **注意**：旧版文档中的 `ownerName` 参数已移除（原实现错误地映射到操作人字段）。  
> 按所有者搜索请用 `ownerId`（精确）；按操作人搜索请用 `operatorUsername`（模糊）。

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "ownerType": "platform",
  "ownerTypeName": "平台",
  "ownerId": null,
  "flowType": "credit",
  "flowTypeName": "入账",
  "amountBefore": 0,
  "amountChange": 100.00,
  "amountAfter": 100.00,
  "bizType": "pay",
  "bizTypeName": "代收平台收益",
  "bizRef": "P2026-...",
  "operatorUsername": null,
  "operatedAt": "2026-03-20T15:31:00"
}
```

> **流向说明**：所有账本记录的 `flowType` 统一使用 `credit`（入账）/ `debit`（出账），前端根据此字段决定正负号展示。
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
>
> **展示建议**：前端直接使用响应中的 `ownerTypeName` / `bizTypeName` / `flowTypeName` 渲染，无需自行映射。
> 下拉筛选框的可选项通过 `GET /api/enums?types=ledger_owner_type,ledger_flow_type,ledger_biz_type` 动态获取。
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

**导出列**：流水 ID、账户类型、账户 ID、流向、变动前余额（元）、变动金额（元）、变动后余额（元）、业务类型、关联单号、操作人、操作时间。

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

### 7.6 预付记录
`GET /api/ledger/prepay`

**查询参数**:

| 参数 | 类型 | 说明 |
|---|---|---|
| `pageNumber` / `pageSize` | int | 分页 |
| `ownerType` | string | 精确匹配，枚举值见 `GET /api/enums?types=ledger_owner_type` |
| `ownerId` | bigint | 精确匹配所有者 ID |
| `bizRef` | string | 业务单号模糊搜索 |
| `startAt` / `endAt` | ISO DateTime | 时间范围 |

> `bizType` 固定为 `prepay`，不作为查询参数透出。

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

```
pending_rate → pending_transfer → pending_confirm → completed
（待设置汇率）  （待商户转账）      （待租户确认）      （已完成上分）
     ↓               ↓                   ↓
                 cancelled（任意非终态均可取消）
```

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

| 参数 | 类型 | 说明 |
|---|---|---|
| pageNumber | int | 默认 1 |
| pageSize | int | 默认 20 |
| platformOrderNo | string | 平台单号（模糊） |
| merchantAccount | string | 商户账号（模糊） |
| merchantType | string | `pay` / `withdraw` |
| status | string | 状态过滤 |
| createdBy | string | `merchant` / `tenant` |
| startAt / endAt | ISO 8601 | 创建时间范围 |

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
      "createdBy": "merchant",
      "note": null,
      "confirmedAt": "2026-06-07T10:30:00",
      "createdAt": "2026-06-07T10:00:00",
      "updatedAt": "2026-06-07T10:30:00"
    }
  ]
}
```

### 10.2 租户主动创建 U 充值订单

`POST /api/usdt-recharge`  **权限**：`finance.usdt_recharge.manage`

**请求体**：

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
- 直接进入 `pending_transfer` 状态（跳过 pending_rate）。
- 系统自动从 `system_config` 读取 USDT 收款地址并返回。
- 同时发 Telegram 消息到商户对应群。

### 10.3 设置汇率

`PUT /api/usdt-recharge/{platformOrderNo}/set-rate`  **权限**：`finance.usdt_recharge.manage`

**请求体**：

```json
{ "usdtBaseRate": "7.10" }
```

**说明**：
- 仅适用于 `pending_rate` 状态的订单。
- 设置汇率后，计算 `effectiveRate`、`cnyAmount`、`agentProfit`，从 `system_config` 读取 USDT 地址，状态转为 `pending_transfer`。
- 自动发 Telegram 通知给商户群（通知内容：单号、USDT金额、汇率、到账CNY、收款地址）。

### 10.4 确认上分

`PUT /api/usdt-recharge/{platformOrderNo}/confirm`  **权限**：`finance.usdt_recharge.manage`

**说明**：
- 仅适用于 `pending_confirm` 状态。
- 按三层防护（Redis 锁 + DB 事务 + SELECT FOR UPDATE）向对应商户账户增加 `cnyAmount` 余额。
- 写入 `ledger_transaction`（bizType = `usdt_recharge`，flowType = `credit`）。
- 状态变为 `completed`，记录 `confirmedAt`。

### 10.5 取消订单

`PUT /api/usdt-recharge/{platformOrderNo}/cancel`  **权限**：`finance.usdt_recharge.manage`

**请求体**（可选）：

```json
{ "note": "取消原因" }
```

### 10.6 查询欧易实时汇率

`GET /api/usdt-recharge/okx-rates`  **权限**：`finance.usdt_recharge.view`

**查询参数**：`limit`（默认 5，最大 10）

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

**说明**：调用欧易 P2P 公开 API，实时返回 USDT/CNY 买入前 N 档报价，供租户参考设置汇率。无需认证，网络不可达时返回空数组。

### 10.7 商户上浮配置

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
{ "configKey": "usdt_wallet_address", "configValue": "TRC20xxxxxx" }
```

---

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
| `totalFee` | BigDecimal | 总手续费（元） |
| `avgFee` | BigDecimal | 总单笔手续费 = totalFee/totalCount，精度 4 位 |
| `creditAmount` | BigDecimal | 后台入款金额（代收成功金额，元） |
| `debitAmount` | BigDecimal | 后台扣款金额（代付成功金额，元） |

---

### 11.1 通道报表

`GET /api/finance/reports/channels`

**查询参数**

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `startAt` | ISO-8601 datetime | 否 | 开始时间，默认今日 00:00 |
| `endAt` | ISO-8601 datetime | 否 | 结束时间，默认明日 00:00 |

**说明**：代收通道与代付通道各出一行，`orderType` 分别为 「代收」/ 「代付」。代收通道的 `creditAmount` = 成功订单金额，`debitAmount` = 0；代付通道反之。

**响应示例**

```json
[
  {
    "name": "快捷支付通道A",
    "orderType": "代收",
    "totalCount": 120,
    "totalAmount": 60000.00,
    "totalFee": 600.00,
    "avgFee": 5.0000,
    "creditAmount": 60000.00,
    "debitAmount": 0.00
  },
  {
    "name": "银行卡代付通道B",
    "orderType": "代付",
    "totalCount": 30,
    "totalAmount": 15000.00,
    "totalFee": 150.00,
    "avgFee": 5.0000,
    "creditAmount": 0.00,
    "debitAmount": 15000.00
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
