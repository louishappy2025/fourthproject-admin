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
| `flowType` | string | 精确匹配，`credit`（入账）/ `debit`（出账）/ `neutral`（余额不变），枚举见 `ledger_flow_type` |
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
  "changeScope": "balance",
  "changeScopeName": "余额",
  "prepayFlowType": "none",
  "prepayFlowTypeName": "欠款不变",
  "amountBefore": 0,
  "amountChange": 100.00,
  "amountAfter": 100.00,
  "prepayUsdtBefore": null,
  "prepayUsdtChange": null,
  "prepayUsdtAfter": null,
  "displayAmountBefore": 0,
  "displayAmountChange": 100.00,
  "displayAmountAfter": 100.00,
  "displayAmountUnit": "CNY",
  "bizType": "pay",
  "bizTypeName": "代收平台收益",
  "bizRef": "P2026-...",
  "operatorUsername": null,
  "operatedAt": "2026-03-20T15:31:00"
}
```

> **流向说明**：`flowType` 为 `credit`（入账）/ `debit`（出账）/ `neutral`（余额不变，如还预付款·还 U）。  
> **变动维度**：`changeScope` 标明本条流水主要变动的是 CNY 余额还是 USDT 欠款（`balance` / `prepay_usdt` / `both`）。  
> **列表金额三列**：勿固定用 `amount*`。`prepay_usdt` 时必须展示 `prepayUsdt*`（还 U 还款时 `amountChange=0` 属正常）。推荐直接绑定 `displayAmountBefore` / `displayAmountChange` / `displayAmountAfter`，按 `displayAmountUnit`（`CNY` 或 `USDT`）格式化。完整规则见 [frontend_integration.md §账本流水列表](frontend_integration.md#账本流水列表--变动金额三列展示必读)。  
> 枚举见 `GET /api/enums?types=ledger_flow_type,ledger_change_scope,ledger_prepay_flow_type`。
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

**还 U 预付还款单条示例**（`GET /api/ledger/transactions` 或 `/api/ledger/prepay`）：

```json
{
  "flowType": "neutral",
  "flowTypeName": "余额不变",
  "changeScope": "prepay_usdt",
  "changeScopeName": "USDT欠款",
  "prepayFlowType": "decrease",
  "prepayFlowTypeName": "欠款减少",
  "amountBefore": 109766.87,
  "amountChange": 0.00,
  "amountAfter": 109766.87,
  "prepayUsdtBefore": 1284.000000,
  "prepayUsdtChange": -284.000000,
  "prepayUsdtAfter": 1000.000000,
  "displayAmountBefore": 1284.000000,
  "displayAmountChange": -284.000000,
  "displayAmountAfter": 1000.000000,
  "displayAmountUnit": "USDT",
  "bizType": "prepay_repay",
  "bizTypeName": "预付还款"
}
```

| 字段 | 说明 |
|---|---|
| `displayAmountBefore/Change/After` | 列表三列推荐字段，已按 `changeScope` 选好 CNY 或 USDT 来源 |
| `displayAmountUnit` | `CNY`（前缀 ¥）或 `USDT`（后缀 USDT，勿加 ¥） |
| `amount*` | 原始 CNY 余额快照；还 U 时 `amountChange` 恒为 0 |
| `prepayUsdt*` | 原始 USDT 欠款快照；还 U 还款时看这里 |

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

> `bizType` 固定为 `prepay_borrow` / `prepay_repay`（兼容历史 `prepay`），不作为查询参数透出。

**响应 `records` 单条**（在通用流水字段基础上，预付类额外带 USDT 欠款快照）：

```json
{
  "id": 9001,
  "ownerType": "pay_merchant",
  "ownerTypeName": "代收商户",
  "ownerId": 1,
  "flowType": "credit",
  "flowTypeName": "入账",
  "changeScope": "both",
  "changeScopeName": "余额与USDT欠款",
  "prepayFlowType": "increase",
  "prepayFlowTypeName": "欠款增加",
  "amountBefore": 1000.00,
  "amountChange": 710.00,
  "amountAfter": 1710.00,
  "prepayUsdtBefore": 0.000000,
  "prepayUsdtChange": 100.000000,
  "prepayUsdtAfter": 100.000000,
  "displayAmountBefore": 1000.00,
  "displayAmountChange": 710.00,
  "displayAmountAfter": 1710.00,
  "displayAmountUnit": "CNY",
  "bizType": "prepay_borrow",
  "bizTypeName": "预付借款",
  "bizRef": "PP2026061300000001",
  "operatedAt": "2026-06-13T10:00:00"
}
```

| 字段 | 说明 |
|---|---|
| `amountBefore/Change/After` | **CNY 余额**变动（还 U 时为 0，`flowType=neutral`） |
| `prepayUsdtBefore/Change/After` | **USDT 预付款欠款**变动；借款为正、还款为负 |
| `changeScope` | 本条流水变动维度：`balance` / `prepay_usdt` / `both` |
| `prepayFlowType` | USDT 欠款方向：`increase` / `decrease` / `none` |
| `bizType` | `prepay_borrow`=借款入账；`prepay_repay`=还款扣减欠款 |

> **前端「预付记录」页建议双 Tab**：① **借款申请** `GET /api/prepay/orders`；② **流水明细** `GET /api/ledger/prepay`（本接口）。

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

**充值上分（`purpose=recharge`，默认）**：

```
pending_rate → pending_transfer → pending_confirm → completed
（待设置汇率）  （待商户转账）      （待租户确认）      （已完成上分）
```

**还预付款 · 还 U（`purpose=repay_prepay` + `repayMethod=usdt`）**：

```
pending_transfer → pending_confirm → completed
（待商户转账）      （待租户确认）      （已完成还款）
```

商户提交或租户代建后**直接进入 `pending_transfer`**，**无需设置汇率**（欠款本为 USDT，不涉及 CNY 换算）。须商户向平台 USDT 地址转账；确认后**只减 `prepay_usdt`，不加 CNY 余额**。

**还预付款 · 还人民币（`purpose=repay_prepay` + `repayMethod=cny`）**：

```
pending_rate → pending_confirm → completed
（待设置汇率）  （待租户确认）    （已完成还款）
```

设汇率后**跳过 `pending_transfer`**；确认时从商户 **CNY 余额扣款**并扣减等额 USDT 欠款。

**取消**：除 `cancelled` 外均可取消；`completed` 的充值订单取消会冲回上分（还预付款订单已完成暂不支持冲回，前端勿展示取消按钮）。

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
| purpose | string | 否 | `recharge` / `repay_prepay` |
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

### 10.2 租户主动创建 U 充值 / 还预付款订单

`POST /api/usdt-recharge`  **权限**：`finance.usdt_recharge.manage`

**前置状态**：无（新建）。

**成功后状态**：

| `purpose` | `repayMethod` | 下一状态 |
|---|---|---|
| `recharge`（默认） | — | `pending_transfer` |
| `repay_prepay` | `usdt` | `pending_transfer` |
| `repay_prepay` | `cny` | `pending_confirm` |

**请求体**：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `merchantAccount` | string | 是 | 本租户下商户账号；**须从** [商户选项列表](docs/api-merchant.md#4a0-代收商户选项列表下拉专用) **选择**（`account` 字段），勿手填 |
| `merchantType` | string | 是 | `pay`（上分到代收余额）或 `withdraw`（上分到代付余额） |
| `usdtAmount` | decimal | 是 | USDT 数量，须 **> 0** |
| `usdtBaseRate` | decimal | 条件 | 基础汇率（不含上浮），须 **> 0**；**还 U 还预付款时可省略** |
| `purpose` | string | 否 | `recharge`（默认）或 `repay_prepay` |
| `repayMethod` | string | 条件 | `purpose=repay_prepay` 时**必填**：`usdt` 或 `cny` |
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

**还预付款 · 还 U 示例**：

```json
{
  "merchantAccount": "m001",
  "merchantType": "pay",
  "usdtAmount": "50",
  "purpose": "repay_prepay",
  "repayMethod": "usdt",
  "note": "代商户还预付"
}
```

**还预付款 · 还 CNY 示例**：

```json
{
  "merchantAccount": "m001",
  "merchantType": "pay",
  "usdtAmount": "50",
  "usdtBaseRate": "7.10",
  "purpose": "repay_prepay",
  "repayMethod": "cny"
}
```

**说明**：
- 跳过 `pending_rate`。`recharge` / 还 CNY 创建时已算好 `effectiveRate`、`cnyAmount`；**还 U 还预付款不涉及汇率**，响应中 `effectiveRate`/`cnyAmount` 为 null。
- `merchantAccount` 获取方式见 [前端对接指南 · 代建弹窗商户选择](../frontend_integration.md#租户后台--页面建议)。
- `recharge` / 还 U：须配置 `usdt_wallet_address`，并发 Telegram 通知；**还预付款时 `agentProfit=0`**。
- 还 CNY：不要求收款地址，不发转账通知，可直接 `confirm`。

**常见错误**：

| HTTP | message 示例 |
|---|---|
| 400 | `USDT金额必须大于0` / `汇率必须大于0` / `merchantType 必须为 pay 或 withdraw` |
| 400 | `代收商户不存在：xxx` / `代付商户不存在：xxx` |
| 400 | `租户尚未配置 USDT 收款地址，请先在系统配置中添加` |

### 10.3 设置汇率

`PUT /api/usdt-recharge/{platformOrderNo}/set-rate`  **权限**：`finance.usdt_recharge.manage`

**路径参数**：`platformOrderNo` — 平台单号（必填）。

**前置状态**：`pending_rate`（其他状态返回 `400`）。**还 U 还预付款订单不会出现此状态**，调用返回 `400`：`还U还预付款无需设置汇率`。

**请求体**：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `usdtBaseRate` | decimal | 是 | 基础汇率，须 **> 0** |

```json
{ "usdtBaseRate": "7.10" }
```

**成功后状态**（仅 `recharge` 或还 CNY 还预付款会进入 `pending_rate`）：

| `purpose` | `repayMethod` | 下一状态 |
|---|---|---|
| `recharge`（默认） | — | `pending_transfer` |
| `repay_prepay` | `cny` | `pending_confirm` |

**说明**：
- 写入 `effectiveRate`。**商户提交时已带 `cnyAmount` 的订单**（充值期望上分 CNY / 还 CNY 还款）：`cnyAmount` **保持不变**，仅反算 `usdtAmount = cnyAmount ÷ effectiveRate`；仅填 `usdtAmount` 的订单则 `cnyAmount = effectiveRate × usdtAmount`。
- **还 CNY 还预付款在 `pending_rate` 阶段不预填/不返回 `usdtAmount`**（设汇率后才写入）；**还 U 还预付款无汇率时不返回 `cnyAmount`**。
- **还预付款时 `agentProfit` 固定为 0**（无代理参与）。
- `recharge` / 还 U：写入 `usdt_wallet_address` 并 Telegram 通知商户群。
- 还 CNY：**不要求**配置收款地址，不发转账通知。

**常见错误**：

| HTTP | message 示例 |
|---|---|
| 404 | `U充值订单不存在` |
| 400 | `订单当前状态为 pending_transfer，不允许该操作` |
| 400 | `还U还预付款无需设置汇率` |
| 400 | `汇率必须大于0` / 收款地址相关错误（充值/还 U 时） |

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

**说明**（按 `purpose` 分支）：

| `purpose` | `repayMethod` | 确认后账务 |
|---|---|---|
| `recharge` | — | `balance += cnyAmount`；代理利润入账；流水 `usdt_recharge` |
| `repay_prepay` | `usdt` | **仅** `prepay_usdt -= usdtAmount`；余额不变；流水 `prepay_repay` |
| `repay_prepay` | `cny` | `balance -= cnyAmount` 且 `prepay_usdt -= usdtAmount`；流水 `prepay_repay` |

**常见错误**：

| HTTP | message 示例 |
|---|---|
| 404 | `U充值订单不存在` |
| 400 | `订单当前状态为 xxx，不允许该操作` |
| 400 | `上分金额异常，请检查汇率配置` |
| 400 | `预付款欠款不足，无法完成还款` |
| 400 | `余额不足`（还 CNY 时） |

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

**说明**：调用欧易 P2P 公开 API，实时返回 USDT/CNY 买入前 N 档报价，按单价**升序**排列（与 Telegram `/okxs` 一致），供租户参考设置汇率。无需认证，网络不可达时返回空数组。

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

## 10.A 预付借款申请

> 所需权限：`finance.prepay.view`（查询）、`finance.prepay.manage`（审核确认）  
> 单号前缀 **`PP`**。商户向平台「借 U」：确认后 **CNY 余额增加** + **`prepay_usdt` 欠款增加**（代收/代付各自独立）。

### 状态流转

```
pending_rate → pending_confirm → completed
（待设汇率）    （待确认放款）    （已完成）
     ↓              ↓
  cancelled      cancelled
```

> 借款**无需商户转 U**，无 `pending_transfer` 状态。

### 前端状态控制（租户后台）

| 当前 `status` | 可展示操作 | 接口 | 成功后 `status` |
|---|---|---|---|
| `pending_rate` | 设置汇率、取消 | `PUT .../set-rate`、`PUT .../cancel` | `pending_confirm` / `cancelled` |
| `pending_confirm` | 确认放款、取消 | `PUT .../confirm`、`PUT .../cancel` | `completed` / `cancelled` |
| `completed` / `cancelled` | 无 | — | — |

### 10.A.1 查询借款申请列表

`GET /api/prepay/orders`  **权限**：`finance.prepay.view`

| 参数 | 类型 | 说明 |
|---|---|---|
| pageNumber / pageSize | int | 分页 |
| platformOrderNo | string | 单号模糊 |
| merchantAccount | string | 商户账号模糊 |
| merchantType | string | `pay` / `withdraw` |
| status | string | `pending_rate` / `pending_confirm` / `completed` / `cancelled` |
| startAt / endAt | ISO 8601 | 创建时间 |

### 10.A.1A 租户主动创建预付借款

`POST /api/prepay/orders`  **权限**：`finance.prepay.manage`

**前置状态**：无（新建）。

**成功后状态**：`pending_confirm`（跳过 `pending_rate`，创建时已设汇率）。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `merchantAccount` | string | 是 | 本租户下商户账号；**须从** [商户选项列表](docs/api-merchant.md#4a0-代收商户选项列表下拉专用) **选择**（`account` 字段），勿手填 |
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
  "usdtBaseRate": "7.10",
  "note": "代商户发起借款"
}
```

- `effectiveRate = usdtBaseRate + 商户 usdtMarkup`（下单快照）
- `merchantAccount` 获取方式见 [前端对接指南 · 代建弹窗商户选择](../frontend_integration.md#租户后台--页面建议)。
- 后续租户 `PUT .../confirm` 放款即可

**响应 `records` 单条**（列表接口）：

```json
{
  "platformOrderNo": "PP2026061300000001",
  "merchantType": "pay",
  "merchantAccount": "m001",
  "usdtAmount": 100.000000,
  "usdtBaseRate": 7.00,
  "usdtMarkup": 0.10,
  "effectiveRate": 7.10,
  "cnyAmount": 710.00,
  "status": "pending_confirm",
  "createdBy": "merchant",
  "note": "借款",
  "confirmedAt": null,
  "createdAt": "2026-06-13T10:00:00"
}
```

### 10.A.2 设置汇率

`PUT /api/prepay/orders/{platformOrderNo}/set-rate`  **权限**：`finance.prepay.manage`

**前置状态**：`pending_rate` → **成功后** `pending_confirm`

```json
{ "usdtBaseRate": "7.10" }
```

- `effectiveRate = usdtBaseRate + 订单 usdtMarkup`（下单时从商户配置快照，与 U 充值一致）
- `cnyAmount = effectiveRate × usdtAmount`

### 10.A.3 确认放款

`PUT /api/prepay/orders/{platformOrderNo}/confirm`  **权限**：`finance.prepay.manage`

**前置状态**：`pending_confirm` → **成功后** `completed`

- `balance += cnyAmount`
- `prepay_usdt += usdtAmount`
- 写入 `ledger_transaction`（`bizType=prepay_borrow`）

### 10.A.4 取消

`PUT /api/prepay/orders/{platformOrderNo}/cancel`  **权限**：`finance.prepay.manage`

```json
{ "note": "取消原因" }
```

- 仅 `pending_rate` / `pending_confirm` 可取消；`completed` 返回 `400`。

### 商户详情中的欠款字段

代收/代付商户列表与详情（`GET /api/pay/merchants`、`GET /api/withdraw/merchants`）响应新增：

| 字段 | 类型 | 说明 |
|---|---|---|
| `prepayUsdt` | decimal(18,6) | 当前 USDT 预付款欠款；**代收与代付各自独立** |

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
