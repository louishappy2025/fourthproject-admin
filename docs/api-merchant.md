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
    "prepayUsdt": 0.000000,
    "prepayCny": 5000.00,
    "balance": 3200.00,
    "status": 1
  }
]
```

> 前端交互约定（切换代收/代付、远程搜索）见 [frontend_integration.md · 代建弹窗商户选择](../frontend_integration.md#租户后台--页面建议)。

#### 4.A.0 代收商户汇总统计
`GET /api/pay/merchants/stats`

**权限**：`pay.merchant.view`

与列表筛选条件联动，返回符合当前筛选的统计卡片数据。

**查询参数**：account（模糊）、agentId、status（与列表一致，均为可选）

**响应示例**：
```json
{
  "total": 39,
  "totalPrepayCny": 0.00,
  "totalBalance": 17802.53,
  "totalDifference": -17802.53
}
```

| 字段 | 说明 |
|---|---|
| `total` | 符合筛选条件的商户总数 |
| `totalPrepayCny` | 预付余额汇总（prepayCny 合计） |
| `totalBalance` | 余额汇总（balance 合计） |
| `totalDifference` | 差额汇总（totalPrepayCny - totalBalance） |

---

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
  "groupId": 1,
  "groupName": "VIP商户组",
  "orderIpWhitelist": "1.2.3.4,5.6.7.8",
  "airplaneGroupIds": "100,101",
  "notifyPersons": "张三,李四",
  "remindAmount": 1000.00,
  "balance": 3200.00,
  "prepayUsdt": 0.000000,
  "prepayCny": 5000.00,
  "difference": 1800.00,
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

> **前端列映射（重要）**：
> | 前端显示列 | 对应字段 | 备注 |
> |---|---|---|
> | 预付 | `prepayCny` | 可为负，负值=商户欠平台 |
> | 余额 | `balance` | 当日订单累积收益 |
> | 差额 | `difference` | `prepayCny - balance`，后端已算好 |
> | ~~待结算~~ | ~~已删除~~ | 原 `settlementAmount` 字段已移除，前端勿使用 |

**今日统计字段说明**:

| 字段 | 类型 | 含义 |
|---|---|---|
| `balance` | decimal | **余额**：当日订单累积收益（结算后清零） |
| `prepayCny` | decimal(18,2) | **预付**：代收专用；bot `+/-` 命令维护；可为负表示商户欠平台 |
| `difference` | decimal | **差额** = `prepayCny − balance`（即结算后 prepayCny 的目标值，前端直接展示） |
| `prepayUsdt` | decimal(18,6) | USDT 预付款欠款（代付流程专用，代收一般为 0） |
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
  "realtimeEnabled": 1,
  "loginPassword": "Pass@2024",
  "loginUsername": "pm001_user"
}
```

字段分组：
- 必填字段（常见新增场景）：`account`、`merchantName`、`agentId`
- 可选字段：`groupId`、`orderIpWhitelist`、`airplaneGroupIds`、`notifyPersons`、`remindAmount`、`usdtMarkup`、`status`、`orderEnabled`、`realtimeEnabled`、`loginPassword`

> **`groupId`**：商户所属分组 ID，来自 `GET /api/system/merchant-groups/options`（下拉数据）；留空表示不属于任何分组。分组下绑定的代收通道会作为该商户的备用路由通道（优先级低于商户自身绑定，高于产品级通道）。

**新增时同步创建登录账号（可选）**：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `loginPassword` | string | 否 | 开户密码（明文），写入 `pay_merchant.login_password` 供对接信息接口展示 |
| `loginUsername` | string | 否 | 若提供，同步在用户管理中创建一个绑定该商户的 `merchant_user` 账号；**提供 `loginUsername` 时 `loginPassword` 必须同时提供，否则返回 400** |

> ℹ️ `loginUsername` 仅在**新增**时生效；**更新**接口（`PUT /{id}`）中该字段被忽略，不会重复创建账号。
>
> ℹ️ 两者均不传时行为与之前相同，商户创建成功，账号可后续在「用户管理 → 商户账号」单独创建。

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

#### 4.A.6A 重置代收商户登录密码
`PUT /api/pay/merchants/{id}/login-account/password`（权限 `pay.merchant.update`）

**请求体**：
```json
{ "newPassword": "NewPass@2024" }
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `newPassword` | string | ✅ | 新明文密码，后端 SHA-256 存储；同时同步写入 `pay_merchant.login_password` 供对接信息展示 |

**常见错误**：
- `400 该商户尚未创建登录账号，请先在用户管理中创建`：商户还没有绑定 merchant_user 账号

#### 4.A.6B 重置代收商户谷歌验证
`DELETE /api/pay/merchants/{id}/login-account/google`（权限 `pay.merchant.update`）

无请求体。调用后清空该商户登录账号的 `google_key` 和 `google_qrcode`，商户下次登录后可重新绑定。

**常见错误**：
- `400 该商户尚未创建登录账号，请先在用户管理中创建`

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
| `productDefaultRate` | number \| null | 产品配置的默认建议费率，**批量绑定时可用此值预填**；null 表示产品未设置建议值 |
| `productDefaultSingleFee` | number \| null | 产品配置的默认建议单笔手续费；null 表示无建议值 |
| `agentPayRate` | number \| null | 该商户所属代理的代收佣金费率；**前端展示费率 = merchantRate + agentPayRate**；运营输入时应填写并提交该累加值（后端直接存储，账单按此费率收取）；无代理时为 null |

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

#### 4.A.9A 绑定/解绑弹窗数据
`GET /api/pay/merchants/{id}/products-for-bind`

**权限**：`pay.merchant.view`

返回该商户下所有产品的绑定状态及建议费率，供「批量绑定/解绑」弹窗使用。

**响应示例**：
```json
[
  {
    "productId": 1,
    "productName": "支付宝小额uid",
    "status": 1,
    "statusName": "启用",
    "defaultMerchantRate": 0.1000,
    "defaultSingleFee": 0.00,
    "agentPayRate": 0.0200,
    "suggestedRate": 0.1200,
    "alreadyBound": true,
    "currentRateId": 5,
    "currentMerchantRate": 0.1200,
    "currentSingleFee": 0.00
  }
]
```

| 字段 | 说明 |
|---|---|
| `suggestedRate` | 建议费率 = `defaultMerchantRate + agentPayRate`；弹窗中各行费率的预填值 |
| `agentPayRate` | 代理佣金费率（null = 无代理）；`merchantRate` 提交值须含此费率 |
| `alreadyBound` | 是否已绑定；控制行内「绑定/解绑」按钮显示 |
| `currentRateId` | 已绑定时的绑定记录 ID（用于单行解绑，null = 未绑定） |
| `currentMerchantRate` | 已绑定时的当前费率 |
| `currentSingleFee` | 已绑定时的当前单笔费 |

**前端按钮接口映射**：

| 按钮 | 显示条件 | 调用接口 |
|---|---|---|
| 单行「绑定」| `alreadyBound == false` | `POST /api/pay/merchants/{id}/rate`（4.A.8） |
| 单行「解绑」| `alreadyBound == true` | `DELETE /api/pay/merchants/{id}/rates/{currentRateId}`（4.A.9） |
| 批量「确认保存」| 勾选多行 | `POST /api/pay/merchants/{id}/rates/bind`（4.A.9B） |
| 批量解绑「确认解绑」| 勾选多行 | `POST /api/pay/merchants/{id}/rates/unbind`（4.A.9C） |

#### 4.A.9B 批量绑定产品（upsert）
`POST /api/pay/merchants/{id}/rates/bind`

**权限**：`pay.merchant.set_rate`

勾选多个产品批量绑定并设置费率。已绑定产品更新费率（upsert），未绑定产品新建绑定。`merchantRate` 为含代理费率的最终值，由前端直接提交。

**请求体**：

```json
{
  "items": [
    { "productId": 1, "merchantRate": 0.1200, "singleFee": 0.00 },
    { "productId": 2, "merchantRate": 0.1500, "singleFee": 1.00 }
  ]
}
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `items[].productId` | Long | 是 | 产品 ID |
| `items[].merchantRate` | number | 是 | 最终商户费率（含代理费率） |
| `items[].singleFee` | number | 否 | 单笔固定费用（元），不传默认 0 |

**响应**：`200 OK`，无响应体。

#### 4.A.9C 批量解绑产品
`POST /api/pay/merchants/{id}/rates/unbind`

**权限**：`pay.merchant.set_rate`

批量解绑多个产品。未绑定的产品静默跳过，接口幂等。

**请求体**：

```json
{ "productIds": [1, 2, 3] }
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `productIds` | Long[] | 是 | 要解绑的产品 ID 列表 |

**响应**：`200 OK`，无响应体。

#### 4.A.10 查看代收商户-通道绑定列表
`GET /api/pay/merchants/{id}/channels`

**权限**：`pay.merchant.view`

**响应示例**：
```json
[
  {
    "id": 1,
    "merchantId": 10,
    "channelId": 3,
    "channelName": "AbPay支付宝",
    "weight": 80,
    "channelRate": 0.0150,
    "channelSingleFee": 0.00,
    "channelStatus": 1,
    "status": 1
  }
]
```

| 字段 | 说明 |
|---|---|
| `weight` | 选路权重（1-10000），加权随机时使用 |
| `channelId` | 通道 ID（用于单行解绑） |
| `channelRate` | 通道当前费率（来自 `pay_channel.rate`，只读展示，在「支付通道」统一维护） |
| `channelSingleFee` | 通道当前单笔手续费（只读展示） |
| `channelStatus` | 通道启用状态（只读） |
| `status` | 商户-通道绑定启用状态（1=启用，0=禁用） |

> 商户的产品费率（`merchantRate`）通过 **4.A.7** 单独获取，前端可并行请求后对比展示。

**通道绑定弹窗前端按钮接口映射**：

| 按钮 | 显示条件 | 调用接口 |
|---|---|---|
| 单行「绑定」| 未绑定 | `POST /api/pay/merchants/{id}/channels/batch`（items 传单项）（4.A.11） |
| 单行「解绑」| 已绑定 | `DELETE /api/pay/merchants/{id}/channels/{channelId}`（4.A.12） |
| 批量「确认绑定」| 勾选多行 | `POST /api/pay/merchants/{id}/channels/batch`（4.A.11） |
| 批量「确认解绑」| 勾选多行 | `POST /api/pay/merchants/{id}/channels/unbind`（4.A.11A） |

#### 4.A.11 批量绑定商户-通道
`POST /api/pay/merchants/{id}/channels/batch`

**权限**：`pay.merchant.set_channel`

> 选路说明：若商户存在启用状态的通道绑定，则**仅**在这些通道中按权重加权选路；若所有绑定通道均不可用，订单直接失败（不降级到产品-通道路由）。若商户无任何通道绑定，则回退到产品-通道路由逻辑。通道费率在「支付通道」统一维护，绑定时**不传费率**。

**请求体**：
```json
{
  "items": [
    { "channelId": 3, "weight": 80 },
    { "channelId": 4, "weight": 20 }
  ]
}
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `items[].channelId` | Long | 是 | 代收通道 ID |
| `items[].weight` | int | 否 | 选路权重（1-10000），不传默认 1 |

**响应**：`200 OK`，无响应体。

#### 4.A.11A 批量解绑商户-通道
`POST /api/pay/merchants/{id}/channels/unbind`

**权限**：`pay.merchant.set_channel`

未绑定的通道静默跳过，接口幂等。

**请求体**：
```json
{ "channelIds": [3, 4] }
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `channelIds` | Long[] | 是 | 要解绑的通道 ID 列表 |

**响应**：`200 OK`，无响应体。

#### 4.A.12 单独解绑代收商户-通道
`DELETE /api/pay/merchants/{id}/channels/{channelId}`

**权限**：`pay.merchant.set_channel`

**响应**：`200 OK`，无响应体。

#### 4.A.12b 从商户分组批量导入代收通道
`POST /api/pay/merchants/{id}/channels/import-from-group`

**权限**：`pay.merchant.set_channel`

**请求体**（支持多选分组，已存在的通道跳过，多分组同一通道自动去重）：
```json
{ "groupIds": [1, 2, 3] }
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `groupIds` | Long[] | 与 `groupId` 二选一 | 商户分组 ID 列表（推荐） |
| `groupId` | Long | 与 `groupIds` 二选一 | 兼容单分组写法，会合并到 `groupIds` 处理 |

**响应**：
```json
{ "added": 2 }
```
`added` 表示本次实际新增的通道绑定条数；若分组下的通道商户已全部绑定则返回 `0`（幂等安全）。

**常见错误**：
| 状态码 | message |
|---|---|
| 400 | 请至少选择一个商户分组 |

---

#### 4.A.13 代收商户余额调账（`balance` 字段）
`POST /api/pay/merchants/{id}/adjust-balance`

**请求体**（正数增加余额，负数减少余额）:
```json
{ "amount": 1000.00, "remark": "对账校正" }
```

#### 4.A.14 代收商户余额调额（`prepayCny` 字段）
`POST /api/pay/merchants/{id}/adjust-prepay`（权限 `pay.merchant.adjust_balance`）

手动增减商户的 `prepayCny`（余额），正数为增加，负数为减少。

**请求体**：
```json
{ "amount": 5000.00, "remark": "补充预付款" }
```

**响应**：返回调整后的商户完整信息。

#### 4.A.14A 代收商户结算

##### 结算行为说明

每次结算（无论手动还是自动触发）会执行以下操作：

1. **账务**（三层并发防护）：`prepayCny -= balance`，`balance = 0`，写 `ledger_transaction`
2. **Telegram 通知**：向商户绑定的全部群发送结算报告

> 结算本质是"把今天赚的余额并入预付差额，余额清零，开始新的一天"。

结算报告格式：
```
商户[测试商户]
今日: 2026-09-10 结算信息
跑量汇总: 50,000
入账汇总: 49,250
总手续费: 750
预付：-755.4
余额：366.6
差额：-1122
————
结算后余额: 0
```

> - **预付**：结算前 `prepayCny` 快照
> - **余额**：结算前 `balance` 快照
> - **差额**：结算后 `prepayCny`（= 预付 - 余额）
> - **结算后余额**：始终为 0

##### 手动触发单个商户结算
`POST /api/pay/merchants/{id}/settle`（权限 `pay.merchant.settle`）

执行结算并返回结算后的商户最新快照（`PayMerchantResp`），前端可直接用返回值刷新 `prepayCny`/`balance`/`difference` 展示，无需额外 GET 请求。

> 未绑定 Telegram 群（`airplane_group_ids` 为空）的商户账务仍会执行，仅跳过发送通知。

**常见错误**：

| HTTP 状态 | message | 原因 |
|---|---|---|
| 404 | 代收商户不存在 | id 不存在 |
| 403 | 无操作权限 | 缺少 `pay.merchant.settle` 权限 |

##### 全部结算（当前租户）
`POST /api/pay/merchants/settle-all`（权限 `pay.merchant.settle`）

批量对当前租户下所有**启用中**的代收商户各自执行结算，返回实际完成数量。

**响应示例**：`5`

> 单个商户失败不影响其他商户继续结算，失败详情见服务端日志。

##### 查询单个商户自动结算时间
`GET /api/pay/merchants/{id}/settle-config`（权限 `pay.merchant.view`）

返回该商户配置的每日自动结算时间，未配置时返回 `null`。

**响应示例**：`"22:00"` 或 `null`

##### 设置/清除单个商户自动结算时间
`PUT /api/pay/merchants/{id}/settle-config`（权限 `pay.merchant.set_settle_time`）

```json
{ "time": "22:00" }
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `time` | string | 是 | 格式 `HH:mm`（24 小时制）；传 `null` 或空串取消自动结算 |

**常见错误**：

| HTTP 状态 | message | 原因 |
|---|---|---|
| 400 | 结算时间格式不正确，请使用 HH:mm 格式，例如 22:00 | 格式非法 |
| 404 | 代收商户不存在 | id 不存在 |

##### 查询租户全局自动结算时间
`GET /api/pay/merchants/auto-settle-config`（权限 `pay.merchant.view`）

查询当前租户下**所有商户统一生效**的全局自动结算时间，未配置返回 `null`。

**响应示例**：`"22:00"` 或 `null`

##### 设置/清除租户全局自动结算时间
`PUT /api/pay/merchants/auto-settle-config`（权限 `pay.merchant.set_settle_time`）

```json
{ "time": "22:00" }
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `time` | string | 是 | 格式 `HH:mm`（24 小时制）；传 `null` 或空串取消全局自动结算 |

**常见错误**：

| HTTP 状态 | message | 原因 |
|---|---|---|
| 400 | 结算时间格式不正确，请使用 HH:mm 格式，例如 22:00 | 格式非法 |

> **全局与单实体配置互相独立**，调度器同时检查两套：全局配置触发时对整租户所有启用商户执行结算；单实体 `settle_time` 仍独立生效，两者不互斥。

#### 4.A.15 代收商户对接信息
`GET /api/pay/merchants/{id}/api-info`（权限 `pay.merchant.view_api_info`）

查询运营需提供给商户的全套对接参数，供一键复制给商户。

**响应示例**：
```json
{
  "merchantId": 1,
  "account": "M20240001",
  "merchantName": "测试商户",
  "secretKey": "abc123...",
  "loginPassword": "Pass@2024",
  "payApiGateway": "https://api.huixinpay.com",
  "orderUrl": "https://api.huixinpay.com/open/pay/createOrder",
  "queryUrl": "https://api.huixinpay.com/open/pay/query",
  "serverIp": "192.229.87.152",
  "callbackIp": "192.229.87.152",
  "channelCodes": ["alipay_h5", "bank_card"]
}
```

| 字段 | 说明 |
|------|------|
| `account` | 商户号（商户调用 API 时的 merchantId） |
| `secretKey` | MD5 签名密钥（商户需妥善保管） |
| `loginPassword` | 开户密码（明文，运营在商户详情页维护，首次由新建商户账号时自动写入；为 `null` 表示尚未设置） |
| `payApiGateway` | 代收网关基地址 |
| `orderUrl` | 下单地址（商户提交代收订单的完整路径） |
| `queryUrl` | 查询地址（商户主动查询订单状态的完整路径） |
| `serverIp` | 平台服务器公网 IP（商户需加入回调 IP 白名单） |
| `callbackIp` | 回调 IP，与 `serverIp` 相同，商户侧白名单使用 |
| `channelCodes` | 商户已绑定的通道编码列表，商户下单时 `productId` 字段传对应值 |

#### 4.A.16 导出代收商户列表
`GET /api/pay/merchants/export`（权限 `pay.merchant.export`）

将当前筛选结果导出为 xlsx 文件，筛选参数与列表接口完全一致。
**不含 secretKey 等敏感字段**；文件名格式：`代收商户_yyyyMMdd.xlsx`。

| 参数 | 类型 | 是否必填 | 说明 |
|---|---|---|---|
| `account` | string | 否 | 商户号模糊搜索 |
| `agentId` | number | 否 | 代理 ID 精确筛选 |
| `status` | number | 否 | 状态：1 启用 / 0 停用 |

**响应**：`Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`，`Content-Disposition: attachment; filename*=UTF-8''代收商户_yyyyMMdd.xlsx`

**导出列**：商户号、商户名称、代理账号、余额(元)、预付(元)、差额(元)、状态、接单状态、实时到账、今日成功笔数、今日成功金额(元)、今日平台收益(元)、创建时间

**常见错误**：

| HTTP 状态 | message | 原因 |
|---|---|---|
| 403 | 无操作权限 | 账号未授予 `pay.merchant.export` 权限 |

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

> **代理筛选下拉**：前端页面渲染代理筛选器时，先调用 `GET /api/system/agents/options`（无需传参）获取代理列表，用 `id` 作为选项值、`account` 作为显示文字，渲染为可搜索下拉（Select with search）。用户选择后将 `id` 作为 `agentId` 传入本接口，**禁止让运营手动输入代理 ID**。

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "account": "wm001",
  "merchantName": "代付测试商户",
  "agentId": 2,
  "agentName": "代理A",
  "groupId": 1,
  "groupName": "VIP商户组",
  "orderIpWhitelist": "1.2.3.4",
  "airplaneGroupIds": "100",
  "notifyPersons": "张三",
  "remindAmount": 1000.00,
  "balance": 5000.00,
  "prepayUsdt": 0.000000,
  "difference": 0.00,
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

> **前端列映射（重要）**：
> | 前端显示列 | 对应字段 | 备注 |
> |---|---|---|
> | 预付 | `prepayCny` | 可为负，负值=商户欠平台 |
> | 余额 | `balance` | 当日订单累积收益 |
> | 差额 | `difference` | `prepayCny - balance`，后端已算好 |
> | ~~待结算~~ | ~~已删除~~ | 原 `settlementAmount` 字段已移除，前端勿使用 |

**今日统计字段说明**:

| 字段 | 类型 | 含义 |
|---|---|---|
| `balance` | decimal | **余额**：当日订单累积收益（结算后清零） |
| `prepayCny` | decimal(18,2) | **预付**：代收专用；bot `+/-` 命令维护；可为负表示商户欠平台 |
| `difference` | decimal | **差额** = `prepayCny − balance`（结算后 prepayCny 的目标值） |
| `prepayUsdt` | decimal(18,6) | USDT 预付款欠款 |
| `todaySuccessCount` | long | 今日成功单数 |
| `todaySuccessAmount` | decimal | 今日成功金额（商户实付） |
| `todayPlatformIncome` | decimal | 今日平台记账金额（fee − cost − agent_commission） |
| `last1hSuccessRate` | decimal | 近 1 小时成功率（百分比，如 100.00 表示 100%） |

#### 4.B.1A 代付商户汇总统计
`GET /api/withdraw/merchants/stats`（权限 `withdraw.merchant.view`）

与列表筛选条件**完全联动**：传入与 `GET /api/withdraw/merchants` 相同的查询参数，返回当前筛选范围内的聚合数据。前端可在列表页顶部展示汇总卡片，无需额外请求。

**查询参数**：与 `4.B.1` 列表接口相同（pageNumber / pageSize 被忽略，全量统计）。

**响应示例**：
```json
{
  "total": 12,
  "totalBalance": 58320.00,
  "totalPrepayUsdt": 1234.500000
}
```

| 字段 | 类型 | 说明 |
|---|---|---|
| `total` | long | 符合筛选条件的代付商户总数 |
| `totalBalance` | decimal(18,2) | 余额汇总（CNY，元） |
| `totalPrepayUsdt` | decimal(18,6) | U 欠款汇总（USDT） |

---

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
  "remark": "备注（可选）",
  "loginPassword": "Pass@2024",
  "loginUsername": "wm001_user"
}
```

字段分组（按当前接口 DTO）：
- 必填字段（常见新增场景）：`account`、`merchantName`、`agentId`
- 可选字段：`groupId`、`orderIpWhitelist`、`airplaneGroupIds`、`notifyPersons`、`remindAmount`、`usdtMarkup`、`status`、`orderEnabled`、`realtimeEnabled`、`manualSubmitEnabled`、`extendMode`、`monitorAmount`、`cancelTimeoutMinutes`、`remark`、`loginPassword`

> **`groupId`**：商户所属分组 ID，来自 `GET /api/system/merchant-groups/options`（下拉数据）；留空表示不属于任何分组。分组下绑定的代付通道会作为该商户的备用路由通道（优先级低于商户自身的 `withdraw_merchant_product_channel`，高于产品级通道兜底）。

**新增时同步创建登录账号（可选）**：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `loginPassword` | string | 否 | 开户密码（明文），写入 `withdraw_merchant.login_password` 供对接信息接口展示 |
| `loginUsername` | string | 否 | 若提供，同步在用户管理中创建一个绑定该商户的 `merchant_user` 账号；**提供 `loginUsername` 时 `loginPassword` 必须同时提供，否则返回 400** |

> ℹ️ `loginUsername` 仅在**新增**时生效；**更新**接口（`PUT /{id}`）中该字段被忽略，不会重复创建账号。
>
> ℹ️ 两者均不传时行为与之前相同，商户创建成功，账号可后续在「用户管理 → 商户账号」单独创建。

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

#### 4.B.7A 重置代付商户登录密码
`PUT /api/withdraw/merchants/{id}/login-account/password`（权限 `withdraw.merchant.update`）

**请求体**：
```json
{ "newPassword": "NewPass@2024" }
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `newPassword` | string | ✅ | 新明文密码，后端 SHA-256 存储；同时同步写入 `withdraw_merchant.login_password` 供对接信息展示 |

**常见错误**：
- `400 该商户尚未创建登录账号，请先在用户管理中创建`

#### 4.B.7B 重置代付商户谷歌验证
`DELETE /api/withdraw/merchants/{id}/login-account/google`（权限 `withdraw.merchant.update`）

无请求体。调用后清空该商户登录账号的 `google_key` 和 `google_qrcode`，商户下次登录后可重新绑定。

**常见错误**：
- `400 该商户尚未创建登录账号，请先在用户管理中创建`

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

#### 4.B.12b 从商户分组批量导入代付通道
`POST /api/withdraw/merchants/{id}/products/{productId}/channels/import-from-group`

**权限**：`withdraw.merchant.set_channel`

**请求体**：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `groupIds` | Long[] | 二选一 | 商户分组 ID 列表，来源：`GET /api/system/merchant-groups/options`。一次可传多个，通道取并集 |
| `groupId` | Long | 二选一 | 单个分组 ID（兼容单选）。与 `groupIds` 同时传入时会合并去重 |

```json
{ "groupIds": [1, 2, 3] }
```

**响应**：

```json
{ "added": 3 }
```

> `added`：本次新增的通道数。多个分组中的相同通道只导入一次；商户已有该通道时跳过，不覆盖已有权重。

**常见错误**：

| HTTP | message |
|---|---|
| 400 | `请至少选择一个商户分组` |

---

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
  "loginPassword": "Pass@2024",
  "withdrawApiGateway": "https://api.huixinpay.com",
  "orderUrl": "https://api.huixinpay.com/open/withdraw/createOrder",
  "queryUrl": "https://api.huixinpay.com/open/withdraw/query",
  "serverIp": "45.58.177.108",
  "callbackIp": "45.58.177.108",
  "channelCodes": ["BANK_TRANSFER", "ALIPAY"]
}
```

| 字段 | 说明 |
|---|---|
| `account` | 商户号，商户用于对接平台 API 的唯一标识 |
| `secretKey` | API 密钥，商户用于 MD5 签名 |
| `loginPassword` | 开户密码（明文，运营在商户详情页维护，首次由新建商户账号时自动写入；为 `null` 表示尚未设置） |
| `withdrawApiGateway` | 代付网关基地址 |
| `orderUrl` | 下单地址（商户提交代付订单的完整路径） |
| `queryUrl` | 查询地址（商户主动查询订单状态的完整路径） |
| `serverIp` | 平台服务器公网 IP，商户需将此 IP 加入回调/下发 IP 白名单 |
| `callbackIp` | 回调 IP，与 `serverIp` 相同，商户侧白名单使用 |
| `channelCodes` | 商户已绑定的通道编码列表，商户下单时 `productId` 字段传对应值 |

> 网关地址和服务器 IP 由部署侧在 `application.yml` 中的 `app.platform.withdraw-api-gateway` / `app.platform.server-ip` 统一维护。

