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

| 参数 | 类型 | 说明 |
|---|---|---|
| `includeDisabled` | boolean | 是否包含已禁用商户，默认 `false`。**订单查询页**传 `true`；代建弹窗不传（只允许选启用中的商户） |

返回代收商户列表（含 `agentName`、`prepayUsdt`、`balance`、`usdtMarkup` 等，不含 today 统计），用于：

- 订单列表、统计页面的商户筛选下拉（传 `includeDisabled=true`）
- **租户代建 U 充值 / 还预付款**、**代建预付借款**弹窗的商户选择（不传，只显示启用中）

**响应示例**:
```json
[
  {
    "id": 1,
    "account": "pm001",
    "merchantName": "代收测试商户",
    "agentName": "代理A",
    "prepayUsdt": 100.000000,
    "balance": 5000.00,
    "status": 1
  }
]
```

> 前端交互约定（切换代收/代付、远程搜索）见 [frontend_integration.md · 代建弹窗商户选择](../frontend_integration.md#租户后台--页面建议)。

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
  "orderIpWhitelist": "1.2.3.4,5.6.7.8",
  "airplaneGroupIds": "100,101",
  "notifyPersons": "张三,李四",
  "remindAmount": 1000.00,
  "balance": 5000.00,
  "prepayUsdt": 100.000000,
  "settlementAmount": 5000.00,
  "status": 1,
  "statusName": "启用",
  "orderEnabled": 1,
  "orderEnabledName": "开启",
  "realtimeEnabled": 1,
  "realtimeEnabledName": "开启",
  "usdtMarkup": 0.20,
  "secretKey": "a1b2c3d4e5f6...",
  "createdAt": "2026-03-20T10:00:00",
  "updatedAt": "2026-03-20T10:00:00",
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
| `prepayUsdt` | decimal(18,6) | USDT 预付款欠款 |
| `todaySuccessCount` | long | 今日成功单数 |
| `todaySuccessAmount` | decimal | 今日成功金额（商户实收） |
| `todayPlatformIncome` | decimal | 今日平台记账金额（fee − cost − agent_commission） |
| `last1hSuccessRate` | decimal | 近 1 小时成功率（百分比，如 85.00 表示 85%） |

#### 4.A.2 代收商户详情（编辑前必调）
`GET /api/pay/merchants/{id}`（权限 `pay.merchant.view`）

> **前端编辑前必须调用此接口**获取最新数据，不要依赖列表缓存。响应字段与列表单条记录相同。

#### 4.A.3 新增代收商户
`POST /api/pay/merchants`（权限 `pay.merchant.create`）

#### 4.A.4 更新代收商户
`PUT /api/pay/merchants/{id}`（权限 `pay.merchant.update`）

> `id` 在路径中，body 中不传 id。`secretKey` 由后端管理，**新增/更新均不可传**。

**新增/更新请求体**：
```json
{
  "account": "pm001",
  "merchantName": "代收测试商户",
  "agentId": 1,
  "orderIpWhitelist": "1.2.3.4,5.6.7.8",
  "airplaneGroupIds": "100,101",
  "notifyPersons": "张三,李四",
  "remindAmount": 1000.00,
  "usdtMarkup": 0.20,
  "status": 1,
  "orderEnabled": 1,
  "realtimeEnabled": 1
}
```

字段分组：
- 必填字段（常见新增场景）：`account`、`merchantName`、`agentId`
- 可选字段：`orderIpWhitelist`、`airplaneGroupIds`、`notifyPersons`、`remindAmount`、`usdtMarkup`、`status`、`orderEnabled`、`realtimeEnabled`

> ⚠️ `secretKey` 新增时由后端自动生成，更新接口不接受此字段。如需重置密钥，请使用专用的重置接口（待定）。

> ⚠️ **`airplaneGroupIds` 字段注意事项**（与供应商易混淆）：
> - 商户（代收/代付）使用 **`airplaneGroupIds`**（**复数**，类型 `string`），值为逗号分隔的群组 ID，如 `"100"` 或 `"-100123456789,-100987654321"`
> - 供应商（代收/代付）使用 **`airplaneGroupId`**（**单数**，类型 `number`），值为单个整数
> - 两者字段名不同、类型不同，**前端发请求时必须确认字段名带/不带 `s`**

#### 4.A.5 代收商户启停
`PUT /api/pay/merchants/{id}/status`

```json
{ "status": 1, "orderEnabled": 1, "realtimeEnabled": 0 }
```

#### 4.A.6 删除代收商户
`DELETE /api/pay/merchants/{id}`

#### 4.A.7 代收商户产品费率列表
`GET /api/pay/merchants/{id}/rates`

**权限**：`pay.merchant.view`

**响应**:
```json
[
  {
    "id": 1,
    "payMerchantId": 1,
    "payProductId": 2,
    "productName": "快捷支付",
    "merchantRate": 0.0100,
    "singleFee": 0.00,
    "createdAt": "2026-03-20T10:00:00"
  }
]
```

| 字段 | 类型 | 说明 |
|---|---|---|
| `merchantRate` | number | 商户该产品费率，如 `0.0100` = 1% |
| `singleFee` | number | 单笔固定费用（元），0 表示无固定费 |

#### 4.A.8 新增/更新代收商户产品费率
`POST /api/pay/merchants/{id}/rate`

**权限**：`pay.merchant.set_rate`

```json
{
  "productId": 2,
  "merchantRate": 0.0100,
  "singleFee": 0.00
}
```

| 字段 | 必填 | 说明 |
|---|---|---|
| `productId` | ✅ | 产品 ID |
| `merchantRate` | ✅ | 商户费率（小数，`0.0100` = 1%） |
| `singleFee` | 否 | 单笔固定费用（元），不传时新增默认 0 |

> - 若商户与该产品已有绑定则更新费率，否则新建绑定（**upsert**）
> - 手续费计算公式：`fee = amount × merchantRate + singleFee`

#### 4.A.9 删除代收商户产品费率
`DELETE /api/pay/merchants/{id}/rates/{rateId}`

**权限**：`pay.merchant.set_rate`

**路径参数**：
- `id`：代收商户 ID
- `rateId`：费率记录 ID（从列表接口获取）

**响应**：`200 OK`，无响应体。

#### 4.A.10 查看代收商户产品通道绑定
`GET /api/pay/merchants/{id}/products/{productId}/channels`

**权限**：`pay.merchant.view`

**路径参数**：
- `id`：代收商户 ID
- `productId`：代收产品 ID（`pay_product.id`）

**响应示例**：
```json
[
  { "id": 1, "merchantId": 10, "productId": 5, "channelId": 3, "channelName": "AbPay支付宝", "weight": 80 },
  { "id": 2, "merchantId": 10, "productId": 5, "channelId": 4, "channelName": "CloudPay支付宝", "weight": 20 }
]
```

> 权重仅在选路时使用，不影响通道自身的 `weight` 字段。

#### 4.A.11 绑定/更新代收商户产品通道
`POST /api/pay/merchants/{id}/products/{productId}/channels`

**权限**：`pay.merchant.set_channel`

**请求体**：
| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `channelId` | Long | 是 | 代收通道 ID |
| `weight` | int | 是 | 权重，范围 1~10000 |

> 已绑定则更新权重（upsert）。

#### 4.A.12 解绑代收商户产品通道
`DELETE /api/pay/merchants/{id}/products/{productId}/channels/{channelId}`

**权限**：`pay.merchant.set_channel`

**响应**：`200 OK`，无响应体。

#### 4.A.13 查看代收商户-通道绑定列表（商户视角）
`GET /api/pay/merchants/{id}/channels`

**权限**：`pay.merchant.channel.view`

返回该租户下**所有**代收通道（含已绑定与未绑定），每条含：

| 字段 | 说明 |
|---|---|
| `channelId` | 通道 ID |
| `channelName` | 通道名称 |
| `supplierName` | 供应商名称 |
| `channelStatus` | 通道状态 1=启用 |
| `channelRate` | 通道自身成本费率 |
| `channelSingleFee` | 通道单笔固定成本 |
| `bound` | 是否已绑定到该商户 |
| `bindingId` | 绑定记录 ID（bound=true 时有值） |
| `bindingStatus` | 绑定状态（bound=true 时有值） |
| `merchantRate` | 通道级费率覆盖（null=回退到产品级） |
| `singleFee` | 通道级单笔固定费覆盖（null=回退到产品级） |

#### 4.A.14 绑定商户-通道
`POST /api/pay/merchants/{id}/channels/bind`

**权限**：`pay.merchant.channel.edit`

**请求体**：
```json
{ "channelId": 1, "merchantRate": 0.0200, "singleFee": 1.00 }
```

> `merchantRate`/`singleFee` 为通道级费率覆盖，传 `null` 则回退到产品级；已绑定则 upsert（更新费率覆盖）。

**响应**：绑定后的 `PayMerchantChannelResp`。

#### 4.A.15 解绑商户-通道
`POST /api/pay/merchants/{id}/channels/unbind`

**权限**：`pay.merchant.channel.edit`

**请求体**：`{ "channelId": 1 }`

**响应**：`200 OK`，无响应体。

#### 4.A.16 全部绑定（商户视角）
`POST /api/pay/merchants/{id}/channels/bind-all`

**权限**：`pay.merchant.channel.edit`

将该租户下所有**启用**通道绑定到该商户（已绑定不重复插入）。**响应**：`200 OK`。

#### 4.A.17 全部解绑（商户视角）
`POST /api/pay/merchants/{id}/channels/unbind-all`

**权限**：`pay.merchant.channel.edit`

解绑该商户的所有通道绑定。**响应**：`200 OK`。

#### 4.A.18 更新通道级费率覆盖
`PUT /api/pay/merchants/{id}/channels/{channelId}/rate`

**权限**：`pay.merchant.channel.edit`

**请求体**：
```json
{ "merchantRate": 0.0200, "singleFee": 1.00 }
```

> 传 `null` 字段表示清除覆盖，恢复到产品级费率。绑定不存在时返回 404。

**响应**：`200 OK`，无响应体。

#### 4.A.19 代收商户余额调账
`POST /api/pay/merchants/{id}/adjust-balance`

**请求体**（正数增加余额，负数减少余额）:
```json
{ "amount": 1000.00, "remark": "预付款入账" }
```

---

### 4.B 代付商户管理（`/api/withdraw/merchants`）

#### 4.B.0 代付商户选项列表（下拉专用）
`GET /api/withdraw/merchants/options`

| 参数 | 类型 | 说明 |
|---|---|---|
| `includeDisabled` | boolean | 是否包含已禁用商户，默认 `false`。**订单查询页**传 `true`；代建弹窗不传 |

返回代付商户列表（含 `agentName`、`prepayUsdt`、`balance`、`usdtMarkup` 等，不含 today 统计），用于：

- 订单列表、统计页面的商户筛选下拉（传 `includeDisabled=true`）
- **租户代建 U 充值 / 还预付款**、**代建预付借款**弹窗的商户选择（不传）

**响应示例**:
```json
[
  {
    "id": 1,
    "account": "wm001",
    "merchantName": "代付测试商户",
    "agentName": "代理A",
    "prepayUsdt": 0.000000,
    "balance": 10000.00,
    "status": 1
  }
]
```

> 前端交互约定见 [frontend_integration.md · 代建弹窗商户选择](../frontend_integration.md#租户后台--页面建议)。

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
  "orderIpWhitelist": "1.2.3.4",
  "airplaneGroupIds": "100",
  "notifyPersons": "张三",
  "remindAmount": 1000.00,
  "balance": 5000.00,
  "prepayUsdt": 0.000000,
  "settlementAmount": 5000.00,
  "status": 1,
  "statusName": "启用",
  "orderEnabled": 1,
  "orderEnabledName": "开启",
  "realtimeEnabled": 1,
  "realtimeEnabledName": "开启",
  "manualSubmitEnabled": 1,
  "manualSubmitEnabledName": "开启",
  "extendMode": "normal",
  "monitorAmount": -1,
  "cancelTimeoutMinutes": 0,
  "usdtMarkup": 0.10,
  "secretKey": "a1b2c3d4e5f6...",
  "remark": "VIP客户",
  "createdAt": "2026-03-20T10:00:00",
  "updatedAt": "2026-03-20T10:00:00",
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
| `prepayUsdt` | decimal(18,6) | USDT 预付款欠款 |
| `todaySuccessCount` | long | 今日成功单数 |
| `todaySuccessAmount` | decimal | 今日成功金额（商户实付） |
| `todayPlatformIncome` | decimal | 今日平台记账金额（fee − cost − agent_commission） |
| `last1hSuccessRate` | decimal | 近 1 小时成功率（百分比，如 100.00 表示 100%） |

#### 4.B.2 代付商户详情（编辑前必调）
`GET /api/withdraw/merchants/{id}`（权限 `withdraw.merchant.view`）

> **前端编辑前必须调用此接口**获取最新数据，不要依赖列表缓存。响应字段与列表单条记录相同。

#### 4.B.3 新增代付商户
`POST /api/withdraw/merchants`（权限 `withdraw.merchant.create`）

**更新代付商户**请使用 `PUT /api/withdraw/merchants/{id}`（权限 `withdraw.merchant.update`）。

> PUT 时 id 在路径中，body 中不传 id。`secretKey` 由后端管理，**新增/更新均不可传**。

**请求体**:
```json
{
  "account": "wm001",
  "merchantName": "代付测试商户",
  "agentId": 1,
  "orderIpWhitelist": "1.2.3.4",
  "airplaneGroupIds": "100",
  "notifyPersons": "张三",
  "remindAmount": 1000.00,
  "usdtMarkup": 0.10,
  "extendMode": "normal",
  "monitorAmount": -1,
  "cancelTimeoutMinutes": 0,
  "status": 1,
  "orderEnabled": 1,
  "realtimeEnabled": 1,
  "manualSubmitEnabled": 1,
  "remark": "备注（可选）"
}
```

字段分组（按当前接口 DTO）：
- 必填字段（常见新增场景）：`account`、`merchantName`、`agentId`
- 可选字段：`orderIpWhitelist`、`airplaneGroupIds`、`notifyPersons`、`remindAmount`、`usdtMarkup`、`status`、`orderEnabled`、`realtimeEnabled`、`manualSubmitEnabled`、`extendMode`、`monitorAmount`、`cancelTimeoutMinutes`、`remark`

> ⚠️ `secretKey` 新增时由后端自动生成，更新接口不接受此字段。如需重置密钥，请使用专用的重置接口（待定）。

> ⚠️ **`airplaneGroupIds` 字段注意事项**（与供应商易混淆）：
> - 商户（代收/代付）使用 **`airplaneGroupIds`**（**复数**，类型 `string`），值为逗号分隔的群组 ID，如 `"100"` 或 `"-100123456789"`
> - 供应商（代收/代付）使用 **`airplaneGroupId`**（**单数**，类型 `number`），值为单个整数
> - 两者字段名不同、类型不同，**前端发请求时必须确认字段名带/不带 `s`**

> **`cancelTimeoutMinutes`**：自动撤单超时（分钟），`0` 表示不启用。设置后，代付订单在指定时间内未处理完成时平台自动撤单并通知商户群。

#### 4.B.4 更新代付商户备注
`PUT /api/withdraw/merchants/{id}/remark`（权限 `withdraw.merchant.update`）

**请求体**:
```json
{ "remark": "VIP客户" }
```

> `remark` 传 `null` 或空字符串时清空备注。此接口为列表页独立"备注"按钮专用，不走完整编辑表单。

#### 4.B.5 更新代付商户（完整编辑）
`PUT /api/withdraw/merchants/{id}`（权限 `withdraw.merchant.update`）

> `id` 在路径中，body 中不传 id。未传的字段（如 `secretKey`）数据库保持原值不变。
>
> 请求体字段与 4.B.3 新增接口相同，不再重复列出。

#### 4.B.6 代付商户启停
`PUT /api/withdraw/merchants/{id}/status`

**权限**：`withdraw.merchant.toggle_status`

```json
{ "status": 1, "orderEnabled": 1, "realtimeEnabled": 1, "manualSubmitEnabled": 1 }
```

| 字段 | 类型 | 说明 |
|---|---|---|
| `status` | int | 商户总状态：1=启用 0=禁用 |
| `orderEnabled` | int | 下单开关（API 及所有渠道）：1=开 0=关 |
| `realtimeEnabled` | int | 实时模式开关：1=开 0=关 |
| `manualSubmitEnabled` | int | **手动提交代付开关**：1=允许 0=禁止。关闭后租户后台无法对该商户手动提交代付订单；商户开放 API 不受影响 |

> 以上字段均为可选，只传需要变更的字段，其余保持原值不变。

#### 4.B.7 删除代付商户
`DELETE /api/withdraw/merchants/{id}`

#### 4.B.8 代付商户产品费率列表
`GET /api/withdraw/merchants/{id}/rates`

**权限**：`withdraw.merchant.view`

**响应**:
```json
[
  {
    "id": 1,
    "withdrawMerchantId": 1,
    "withdrawProductId": 2,
    "productName": "银行卡代付",
    "merchantRate": 0.0100,
    "singleFee": 2.00,
    "createdAt": "2026-03-20T10:00:00"
  }
]
```

| 字段 | 类型 | 说明 |
|---|---|---|
| `merchantRate` | number | 商户该产品费率，如 `0.0100` = 1% |
| `singleFee` | number | 单笔固定费用（元），0 表示无固定费 |

#### 4.B.9 新增/更新代付商户产品费率
`POST /api/withdraw/merchants/{id}/rate`

**权限**：`withdraw.merchant.set_rate`

```json
{
  "productId": 2,
  "merchantRate": 0.0100,
  "singleFee": 2.00
}
```

| 字段 | 必填 | 说明 |
|---|---|---|
| `productId` | ✅ | 产品 ID |
| `merchantRate` | ✅ | 商户费率（小数，`0.0100` = 1%） |
| `singleFee` | 否 | 单笔固定费用（元），不传时新增默认 0 |

> - 若商户与该产品已有绑定则更新费率，否则新建绑定（**upsert**）
> - 手续费计算公式：`fee = amount × merchantRate + singleFee`

#### 4.B.10 删除代付商户产品费率
`DELETE /api/withdraw/merchants/{id}/rates/{rateId}`

**权限**：`withdraw.merchant.set_rate`

**路径参数**：
- `id`：代付商户 ID
- `rateId`：费率记录 ID（从列表接口获取）

**响应**：`200 OK`，无响应体。

#### 4.B.11 查看代付商户产品通道绑定
`GET /api/withdraw/merchants/{id}/products/{productId}/channels`

**权限**：`withdraw.merchant.view`

**路径参数**：
- `id`：代付商户 ID
- `productId`：代付产品 ID（`withdraw_product.id`）

**响应示例**：
```json
[
  { "id": 1, "merchantId": 20, "productId": 7, "channelId": 6, "channelName": "AbPay银行卡", "weight": 100 }
]
```

#### 4.B.12 绑定/更新代付商户产品通道
`POST /api/withdraw/merchants/{id}/products/{productId}/channels`

**权限**：`withdraw.merchant.set_channel`

**请求体**：
| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `channelId` | Long | 是 | 代付通道 ID |
| `weight` | int | 是 | 权重，范围 1~10000 |

> 已绑定则更新权重（upsert）。

#### 4.B.13 解绑代付商户产品通道
`DELETE /api/withdraw/merchants/{id}/products/{productId}/channels/{channelId}`

**权限**：`withdraw.merchant.set_channel`

**响应**：`200 OK`，无响应体。

#### 4.B.14 代付商户余额调账
`POST /api/withdraw/merchants/{id}/adjust-balance`

**请求体**（正数增加余额，负数减少余额）:
```json
{ "amount": 1000.00, "remark": "预付款入账" }
```

> 调账成功后会在账本流水（`ledger_transaction`）中写入一条 `bizType=manual_adjust` 的记录，可通过 `/api/ledger/transactions` 查询。

#### 4.B.15 查看代付商户对接信息
`GET /api/withdraw/merchants/{id}/api-info`

**权限**：`withdraw.merchant.view_api_info`（涉及密钥，需独立授权）

**响应**：

```json
{
  "merchantId": 6,
  "account": "xinhadf",
  "merchantName": "信合代付",
  "secretKey": "u0ImAZoT5nz70p5rh4iFlSAXeFpC8Vvx...",
  "withdrawApiGateway": "https://api.huixinpay.com",
  "serverIp": "45.58.177.108"
}
```

| 字段 | 说明 |
|---|---|
| `account` | 商户号，商户用于对接平台 API 的唯一标识 |
| `secretKey` | API 密钥，商户用于 MD5 签名 |
| `withdrawApiGateway` | 代付网关基地址，商户提交代付订单的目标 URL |
| `serverIp` | 平台服务器公网 IP，商户需将此 IP 加入回调/下发 IP 白名单 |

> 网关地址和服务器 IP 由部署侧在 `application.yml` 中的 `app.platform.withdraw-api-gateway` / `app.platform.server-ip` 统一维护。

