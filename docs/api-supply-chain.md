> [← 返回总览](../frontend_integration.md)

# 供应链管理（代收 + 代付）

---

## 附录：模拟代收通道（测试用）

### 什么是模拟通道？

`mock_pay` 是内置的测试用代收适配器，**不发起任何外部请求**，下单后自动延迟触发回调，用于验证：

- 下单→收款链接→回调→订单状态变更的**完整链路**
- 商户回调通知是否正常到达
- 不同结果（成功/失败）下订单状态、账单、操作日志是否正确

### 配置步骤

**第一步：新建模拟代收供应商**

| 字段 | 填写值 | 说明 |
|---|---|---|
| `callback_type` | `mock_pay` | 固定，选模拟代收 |
| `secret_key` | 见下方 | 控制回调结果和延迟 |
| `callback_url` | 留空 | 系统自动生成 `/api/thirdparty/pay/mock_pay/callback` |
| `callback_ip_whitelist` | 留空 | **必须为空**，否则本机回调被拦截 |
| 其他字段 | 随意填或留空 | 模拟适配器不使用 |

**`secret_key` 配置格式**

| 填写内容 | 效果 |
|---|---|
| `success`（或空） | 5 秒后回调成功 |
| `success:10` | 10 秒后回调成功 |
| `fail` | 5 秒后回调失败 |
| `fail:3` | 3 秒后回调失败 |
| `none` | 不自动回调（测试超时/手动处理场景） |

**第二步：新建代收通道，绑定上述供应商**

**第三步：将代收通道关联到对应产品，再将测试商户绑定到该产品**

**第四步：测试商户通过 API 下单，观察**

1. 响应里 `payUrl` 是否返回（形如 `/mock/pay?orderNo=xxx&amount=xx`）
2. 等待 `secret_key` 配置的延迟秒数后，订单状态是否变为 `success`/`failed`
3. 商户回调通知日志是否正常

---

## 5. 支付管理（供应商 / 通道 / 产品）

> **租户归属说明**：供应商、通道、产品均归属于**当前登录租户**，由各租户独立维护，租户间不共享。超级管理员账号无法创建或修改（服务端返回 **403**），请使用对应租户的管理员账号操作。
>
> **路径规则**：支付管理的资源以 `/api/pay/` 为前缀，代付管理以 `/api/withdraw/` 为前缀，两套路径完全独立，无需传 `orderType` 参数。

### 5.1 代收供应商选项列表（下拉专用）
`GET /api/pay/suppliers/options`

| 参数 | 类型 | 说明 |
|---|---|---|
| `includeDisabled` | boolean | 是否包含已禁用供应商，默认 `false`。**订单查询页**传 `true`，管理配置表单不传或传 `false` |

返回代收供应商列表（secretKey 脱敏）。

**响应示例**:
```json
[
  { "id": 1, "supplierName": "AB支付", "serviceName": "快捷收款", "status": 1 }
]
```

### 5.1A 代收供应商 callbackType 可用值列表
`GET /api/pay/suppliers/callback-types`

**无需参数**，动态返回后端已注册的所有代收 `callbackType` 选项。前端新增/编辑供应商时用此接口动态渲染 `callbackType` 下拉，无需在前端硬编码。

**响应示例**:
```json
[
  {"code": "abpay",         "label": "AB代收"},
  {"code": "huangchao_pay", "label": "皇朝代收"},
  {"code": "jinbo_pay",     "label": "金博代收"},
  {"code": "mock_pay",      "label": "模拟代收(测试)"},
  {"code": "pn_pay",        "label": "PN代收"},
  {"code": "shenlong_pay",  "label": "圣龙代收"},
  {"code": "tianze_pay",    "label": "天泽代收"},
  {"code": "xinghe_pay",    "label": "星河代收"}
]
```

| 字段 | 说明 |
|---|---|
| `code` | 数据库存储值（保存供应商时填入 `callbackType` 字段） |
| `label` | 中文名称，可直接用于前端下拉显示 |

### 5.1B 代收供应商汇总统计
`GET /api/pay/suppliers/stats`

**权限**：`pay.supplier.view`

与列表筛选条件联动，返回符合当前筛选的统计卡片数据。

**查询参数**：supplierName（模糊）、status（与列表一致，均为可选）

**响应示例**：
```json
{
  "total": 8,
  "totalPrepayCny": 50000.00,
  "totalBalance": 12500.00,
  "totalDifference": 37500.00
}
```

| 字段 | 说明 |
|---|---|
| `total` | 符合筛选条件的供应商总数 |
| `totalPrepayCny` | 预付余额汇总（prepayCny 合计，即平台向供应商的预付款池） |
| `totalBalance` | 余额汇总（balance 合计，即供应商代收到的资金） |
| `totalDifference` | 差额汇总（totalPrepayCny - totalBalance） |

---

### 5.2 代收供应商列表（分页）
`GET /api/pay/suppliers`

**查询参数**: pageNumber、pageSize、supplierName（模糊）、status

> **注意**: 列表接口中 `secretKey` 字段脱敏为 `"***"`，详情接口返回完整值。

**响应字段** (`records` 每条记录):

| 字段 | 说明 |
|------|------|
| `id` | 供应商 ID |
| `supplierName` | 供应商名称 |
| `serviceName` | 服务名 |
| `balanceQueryUrl` | 余额查询地址（代收专有） |
| `callbackMonitor` | 回调监控配置 JSON（代收专有） |
| `prepayCny` | **预付**（元）。平台累计下发给供应商的预付总额。bot `+xxx` 时增加；结算时减少；代收订单**不**修改此字段。 |
| `balance` | **余额**（元）。累计代收成功净入账：每笔回调成功时自动 `+= (order.amount - order.cost)`。可通过 `sync-balance` 接口用三方实时余额覆盖校正。 |
| `creditLimit` | **授信线**（元）。`0` = 不限制（默认）；正值 = 差额降至此值时禁止拉单并自动关闭供应商；**负值 = 担保模式**（如 `-12000`：差额降至 -12000 时屏蔽）。通过 PUT 接口传 `creditLimit` 字段设置。 |
| `difference` | **差额** = `prepayCny - balance`（只读计算字段，随每笔代收成功自然缩小） |
| `status` | 状态（1=启用，0=停用） |

### 5.2 代收供应商详情（编辑前必调）
`GET /api/pay/suppliers/{id}`（权限 `pay.supplier.view`）

> **前端编辑前必须调用此接口**获取最新数据。与列表不同，**详情返回完整 `secretKey` 明文**（列表为 `"***"`），便于管理员核查配置。

**响应示例**:
```json
{
  "id": 1,
  "supplierName": "AB支付-代收",
  "serviceName": "代收",
  "merchantIdentifier": "M17066050245",
  "secretKey": "your_actual_secret_key",
  "callbackIpWhitelist": "1.2.3.4,5.6.7.8",
  "orderSubmitUrl": "http://mch-api.ab-pay.net/api/pay/unifiedOrder",
  "queryStatusUrl": "http://mch-api.ab-pay.net/api/pay/query",
  "balanceQueryUrl": "http://mch-api.ab-pay.net/api/mch/queryBalance",
  "callbackUrl": "https://yourdomain.com/api/thirdparty/pay/abpay/callback",
  "callbackType": "abpay",
  "callbackTypeName": "AB支付（代收）",
  "callbackTimeoutMinutes": 60,
  "callbackMonitor": null,
  "airplaneGroupId": 100,
  "singlePrefix": null,
  "status": 1,
  "statusName": "启用",
  "prepayCny": 29197.44,
  "balance": 12345.67,
  "creditLimit": 0.00,
  "difference": 16847.44,
  "createdAt": "2026-03-20T10:00:00",
  "updatedAt": "2026-03-20T10:00:00"
}
```

### 5.3 新增支付供应商
`POST /api/pay/suppliers`（权限 `pay.supplier.create`）

> 数据写入 `pay_supplier` 独立表，与代付供应商完全隔离。不要在请求体中传 `id`。

### 5.3A 更新支付供应商
`PUT /api/pay/suppliers/{id}`（权限 `pay.supplier.update`）

> `secretKey` 字段在 PUT 时被忽略；如需修改密钥，请单独调用 `PUT /{id}/secret-key`。

```json
{
  "id": null,
  "supplierName": "AB支付-代收",
  "serviceName": "代收",
  "merchantIdentifier": "M17066050245",
  "secretKey": "your_secret_key",
  "orderSubmitUrl": "http://mch-api.ab-pay.net/api/pay/unifiedOrder",
  "queryStatusUrl": "http://mch-api.ab-pay.net/api/pay/query",
  "balanceQueryUrl": "http://mch-api.ab-pay.net/api/mch/queryBalance",
  "callbackMonitor": null,
  "callbackUrl": "https://yourdomain.com/api/thirdparty/abpay/callback",
  "callbackType": "abpay",
  "callbackTimeoutMinutes": 60,
  "status": 1,
  "creditLimit": 0
}
```

> **`secretKey` 说明**：
> - **新建（`id` 为 null）**：必须传入 `secretKey`，将写入数据库。
> - **编辑（`id` 非 null）**：此字段被后端忽略，不会覆盖数据库中的密钥；如需修改密钥，请单独调用 `PUT /{id}/secret-key`。

字段分组（按当前接口 DTO）：
- 必填字段（常见新增场景）：`supplierName`、`serviceName`、`merchantIdentifier`、`secretKey`、`orderSubmitUrl`、`queryStatusUrl`、`callbackUrl`、`callbackType`、`status`
- 可选字段：`callbackIpWhitelist`、`balanceQueryUrl`、`callbackTimeoutMinutes`、`callbackMonitor`、`airplaneGroupId`、`singlePrefix`、`creditLimit`（授信线，默认 0 不限制）

> ⚠️ **`airplaneGroupId` 字段注意事项**（与商户易混淆）：
> - 供应商使用 **`airplaneGroupId`**（**单数**，类型 `number`/Long），值为单个整数，如 `100`
> - 商户（代收/代付）使用 **`airplaneGroupIds`**（**复数**，类型 `string`），值为字符串，如 `"100"`
> - 两者字段名、类型均不同，请务必区分

> **`callbackType` 枚举值说明**（代收）：
>
> | 值 | 对应三方 | 回调端点示例 | 回调方式 | 说明 |
> |----|---------|------------|---------|------|
> | `abpay` | AB 支付（代收） | `/api/thirdparty/pay/abpay/callback` | POST form-urlencoded | state=2/5 为成功 |
> | `huangchao_pay` | 皇朝（代收） | `/api/thirdparty/pay/huangchao_pay/callback` | POST form-urlencoded | status=2/3 为成功，应答小写 `success` |
> | `shenlong_pay` | 圣龙（代收） | `/api/thirdparty/pay/shenlong_pay/callback` | POST JSON | state=1 为成功，应答 `success` |
> | `pn_pay` | PN 代收（Jeepay 协议） | `/api/thirdparty/pay/pn_pay/callback` | POST form-urlencoded | state=2 为成功，应答小写 `success` |
> | `jinbo_pay` | 金博代收 | `/api/thirdparty/pay/jinbo_pay/success-callback` | POST JSON | state=1 为成功，应答大写 `SUCCESS` |
> | `xinghe_pay` | 星河支付（代收） | `/api/thirdparty/pay/xinghe_pay/callback` | POST form-urlencoded | state=2 为成功，应答小写 `success` |
> | `default` | 测试/未配置 | `/api/thirdparty/pay/callback` | POST JSON | 兜底实现，不调用真实三方 API |
>
> **圣龙（`shenlong_pay`）配置**：`merchantIdentifier` 填商户号 `mchId`，`secretKey` 填 MD5 密钥；通道的三方产品编号填 `wayCode`（如 901，咨询圣龙客服获取）。下单地址填 `{siteurl}/Pay_SG.html`，查单填 `{siteurl}/Pay_Query.html`，余额填 `{siteurl}/Pay_Querybalance.html`（余额单位：元）。签名规则：非空且非 "0" 的字段 ASCII 排序后 MD5 小写，后缀 `key=密钥`。
>
> **皇朝（`huangchao_pay`）配置**：`merchantIdentifier` 填三方商户号 `mchId`，`secretKey` 填 MD5 密钥；通道的三方产品编号填 `productId`（如 8000 支付宝、8001 微信，以客服为准）。下单地址、查单地址由运营填写（文档示例分别为 `/api/pay/create_order`、`/api/pay/query_order`）。`callbackUrl` 留空时自动补全为 `/api/thirdparty/pay/huangchao_pay/callback`，不要在回调地址上附加查询参数。金额按分提交。余额接口使用商户后台登录账号和密码，与下单密钥不是同一套凭证，暂不支持同步余额。
>
> **PN 代收（`pn_pay`，Jeepay 协议）配置**：`merchantIdentifier` 按 `mchNo|appId` 格式填写（竖线分隔两段，如 `M1621873433953|60cc09bce4b0f1c0b83761c9`）；`secretKey` 填 Jeepay 商户私钥；通道的三方产品编号填 `wayCode`（如 `ALI_QR`、`WX_NATIVE`、`ALI_WAP`、`WX_H5`，以 Jeepay 后台为准）。下单地址填 `http://8.134.92.170:9003/api/pay/unifiedOrder`，查单填 `http://8.134.92.170:9003/api/pay/query`。签名规则：非空参数 ASCII 排序 + `&key=密钥` → MD5 大写（标准 Jeepay 协议）。
>
> **金博代收（`jinbo_pay`）配置**：`merchantIdentifier` 填金博分配的 `mchId`；`secretKey` 填签名密钥；通道的三方产品编号填 `wayCode`（如 `901`，以金博后台为准）；下单地址填 `https://api.jinbopay.xyz/api/pay/order`，查单填 `https://api.jinbopay.xyz/api/pay/query`，余额填 `https://api.jinbopay.xyz/api/mch/balance`（余额单位：分，系统自动除以 100 转元）。签名规则：非空参数 ASCII 排序 + `&key=密钥` → MD5 **小写**（32位）。回调端点自动生成为 `/api/thirdparty/pay/jinbo_pay/success-callback`，需告知金博配置此地址。
>
> **星河支付代收（`xinghe_pay`）配置**：`merchantIdentifier` 填星河分配的 `mchNo`；`secretKey` 填签名密钥；通道的三方产品编号填 `productId`（星河分配的产品编码）。下单地址填 `https://api.xhzhifu.com/open/pay/createOrder`，查单填 `https://api.xhzhifu.com/open/pay/query`，余额填 `https://api.xhzhifu.com/open/pay/queryBalance`（余额单位：分，系统自动除以 100 转元）。签名规则：非空参数 ASCII 排序 + `&key=密钥` → MD5 **大写**（32位）。回调端点自动生成为 `/api/thirdparty/pay/xinghe_pay/callback`（POST form-urlencoded），需在星河后台配置此公网地址。
>
> **动态获取可用值**：调用 `GET /api/pay/suppliers/callback-types` 获取后端当前已注册的全部 `callbackType`，无需前端硬编码。
>
> **`callbackUrl`** 须填写本平台**公网可访问**的三方回调接收地址；回调端点支持参数化路径，如 `callbackType=abpay` 对应 `/api/thirdparty/pay/abpay/callback`。
>
> **`callbackIpWhitelist`**：回调 IP 白名单，多个 IP 以英文逗号分隔（如 `1.2.3.4,5.6.7.8`），填写后平台校验回调来源 IP，非白名单 IP 直接拒绝；留空则不校验。

### 5.4 更新代收供应商密钥
`PUT /api/pay/suppliers/{id}/secret-key`

> - 需要权限：`pay.supplier.set_secret_key`
> - `secretKey` 为新密钥明文，不能为空
> - `googleCode` 为预留字段（Google Authenticator 二次验证码），**当前后端不校验**，传任意字符串或不传均可；后续开启后在此字段填写 6 位动态码

```json
{
  "secretKey": "your_new_secret_key",
  "googleCode": ""
}
```

响应：204 No Content（无响应体）

### 5.5 同步代收供应商余额
`POST /api/pay/suppliers/{id}/sync-balance`

向三方查询该代收供应商的账户余额，并将结果**覆盖写入** `pay_supplier.balance`，返回最新余额（元，2位小数）。

> **余额来源说明**：`balance` 平时由每笔代收成功回调自动累加（`+= order.amount`）；
> 本接口用于与三方实时余额**对账校正**，会以三方返回值直接覆盖本地记录，建议定期（如每日）调用。

> - 需要权限：`pay.supplier.sync_balance`
> - 供应商未配置 `balanceQueryUrl` 时返回 400；查询失败（网络/三方响应异常）时返回 500。
> - 当前已实现余额查询的适配器：`abpay`（POST JSON，余额单位分）、`xinhe_df`（GET，余额单位元）。`huangchao_pay` 的余额接口凭证是后台登录账号和密码，暂不支持。

**响应示例**:
```json
12345.67
```

### 5.5A 预付余额与授信线说明

代收供应商支持"预付模式"与"担保模式"两种结算方式，通过 `prepayCny` 和 `creditLimit` 字段管理。

#### 字段定义

| 字段 | 单位 | 含义 |
|------|------|------|
| `prepayCny` | 元 | **预付总额**。平台累计下发给供应商的金额；只由运营手动或结算变动，**代收订单成功不修改此字段**。 |
| `balance` | 元 | **余额**。累计代收成功净入账（`+= amount - cost`），随每笔成功订单增加。 |
| `creditLimit` | 元 | **授信线**（差额阈值）。 |
| `difference` | 元 | **差额** = `prepayCny - balance`（只读计算字段，不存库；随每笔代收成功自然缩小）。 |

#### 授信线取值与行为

| `creditLimit` 值 | 模式 | 触发条件 | 行为 |
|---|---|---|---|
| `0`（默认） | 不限制 | 无 | 不做预付限制，兼容存量供应商 |
| 正值（如 `1000`） | 纯预付模式 | `差额 ≤ creditLimit` | 商户无法通过该供应商拉单；同时自动将供应商状态设为停用 |
| 负值（如 `-12000`） | 担保模式 | `差额 ≤ creditLimit` | 同上，供应商以 USDT 担保，达到负值阈值时屏蔽 |

> **设置方式**：通过 `PUT /api/pay/suppliers/{id}` 传 `creditLimit` 字段即可更新授信线。

#### 预付（prepayCny）变动时机

| 操作 | 变动 |
|---|---|
| Bot `+xxx` 命令（供应商群） | `prepayCny += amount` |
| Bot `-xxx` 命令（供应商群） | `prepayCny -= amount` |
| 运营手动调额（`adjust-balance` 接口） | `prepayCny += amount`（正/负） |
| 结算（`settle` 接口） | `prepayCny -= balance`（结算前余额），`balance → 0` |
| **代收订单成功回调** | ❌ **不修改 prepayCny**；只增加 `balance`，差额自然缩小 |

> **授信自动停用**：每笔代收成功后，若 `credit_limit ≠ 0` 且 `差额（prepayCny - balance）≤ credit_limit`，系统自动将该供应商状态设为**停用（status=0）**，需人工介入恢复。

### 5.5B 手动调整供应商余额（调额）
`POST /api/pay/suppliers/{id}/adjust-balance`（权限 `pay.supplier.adjust_balance`）

手动增减供应商的 `prepayCny`（余额），正数为增加，负数为减少。

**请求体**：
```json
{ "amount": 5000.00, "remark": "补充预付款" }
```

**响应**：返回调整后的供应商完整信息（同详情接口格式）。

> 操作会记录操作日志，不写入资金账本（与 bot `+/-` 命令同源）。

### 5.5A 代收供应商结算

#### 结算行为说明

与代收商户完全对称：

1. **账务**（三层并发防护）：`prepayCny -= balance`，`balance = 0`，写 `ledger_transaction`
2. **Telegram 通知**：向供应商绑定的群发送结算报告

结算报告格式：
```
供应商：天域支付
今日: 2026-09-10 结算信息
跑量汇总: 17,597
入账汇总: 16,807.32
总手续费: 789.68
预付：20,262.87
余额：2,300.00
差额：17,962.87
————
结算后余额: 0
```

> **字段说明**：
> - `跑量汇总`：结算区间内成功订单的金额合计（`amount`）
> - `入账汇总`：成功订单净入账 = `amount − cost`（供应商收到的钱）
> - `总手续费`：**上游通道成本**（`cost`，平台付给供应商的手续费），**不是**商户手续费（`fee`）

#### 手动触发单个供应商结算
`POST /api/pay/suppliers/{id}/settle`（权限 `pay.supplier.settle`）

执行结算并返回结算后的供应商最新快照（`PaySupplierResp`），前端可直接用返回值刷新 `prepayCny`/`balance`/`difference` 展示。

> 未绑定 Telegram 群（`airplane_group_id` 为空）的供应商账务仍会执行，仅跳过发送通知。

**常见错误**：

| HTTP 状态 | message | 原因 |
|---|---|---|
| 404 | 代收供应商不存在 | id 不存在 |
| 403 | 无操作权限 | 缺少 `pay.supplier.settle` 权限 |

#### 全部结算（当前租户）
`POST /api/pay/suppliers/settle-all`（权限 `pay.supplier.settle`）

批量对当前租户下所有**启用中**的代收供应商各自发送结算报告，返回实际发出通知数量。

**响应示例**：`3`（表示成功发送了 3 个供应商的通知）

> 未配置群组（`airplane_group_id` 为空）的供应商会静默跳过，不计入返回值。

#### 查询单个供应商自动结算时间
`GET /api/pay/suppliers/{id}/settle-config`（权限 `pay.supplier.view`）

返回该供应商配置的每日自动结算时间，未配置时返回 `null`。

**响应示例**：`"22:00"` 或 `null`

#### 设置/清除单个供应商自动结算时间
`PUT /api/pay/suppliers/{id}/settle-config`（权限 `pay.supplier.set_settle_time`）

**请求体**：
```json
{ "time": "22:00" }
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `time` | string | 是 | 格式 `HH:mm`（24 小时制），如 `"22:00"`；传 `null` 或空串取消自动结算 |

**常见错误**：

| HTTP 状态 | message | 原因 |
|---|---|---|
| 400 | 结算时间格式不正确，请使用 HH:mm 格式，例如 22:00 | 格式非法 |
| 404 | 代收供应商不存在 | id 不存在 |

#### 查询租户全局自动结算时间
`GET /api/pay/suppliers/auto-settle-config`（权限 `pay.supplier.view`）

查询当前租户下**所有供应商统一生效**的全局自动结算时间，未配置返回 `null`。

**响应示例**：`"22:00"` 或 `null`

#### 设置/清除租户全局自动结算时间
`PUT /api/pay/suppliers/auto-settle-config`（权限 `pay.supplier.set_settle_time`）

**请求体**：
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

> **全局与单实体配置互相独立**，调度器同时检查两套：全局配置触发时对整租户所有启用供应商发送结算报告；单实体 `settle_time` 仍独立生效，两者不互斥。

### 5.6 支付供应商启停
`PUT /api/pay/suppliers/{id}/status`

```json
{ "status": 1 }
```

### 5.7 删除支付供应商
`DELETE /api/pay/suppliers/{id}`

### 5.8 导出代收供应商列表
`GET /api/pay/suppliers/export`（权限 `pay.supplier.export`）

将当前筛选结果导出为 xlsx 文件，筛选参数与列表接口完全一致。
**不含 secretKey 等敏感字段**（导出时自动脱敏为 `***`）；文件名格式：`代收供应商_yyyyMMdd.xlsx`。

| 参数 | 类型 | 是否必填 | 说明 |
|---|---|---|---|
| `supplierName` | string | 否 | 供应商名称模糊搜索 |
| `status` | number | 否 | 状态：1 启用 / 0 停用 |
| `callbackType` | string | 否 | 回调类型枚举值精确筛选 |

**响应**：`Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`，`Content-Disposition: attachment; filename*=UTF-8''代收供应商_yyyyMMdd.xlsx`

**导出列**：供应商名称、服务名称、商户标识、回调类型、余额(元)、预付(元)、信用额度(元)、差额(元)、状态、创建时间

**常见错误**：

| HTTP 状态 | message | 原因 |
|---|---|---|
| 403 | 无操作权限 | 账号未授予 `pay.supplier.export` 权限 |

---

### 5.6 代收通道选项列表（下拉专用）
`GET /api/pay/channels/options`

| 参数 | 类型 | 说明 |
|---|---|---|
| `includeDisabled` | boolean | 是否包含已禁用通道，默认 `false`。**订单查询页**传 `true` |

返回代收通道列表（含 supplierName），用于通道-产品关联、统计筛选等下拉场景。

**响应示例**:
```json
[
  { "id": 1, "channelName": "快捷通道A", "supplierName": "AB支付", "rate": 0.005, "status": 1 }
]
```

### 5.7 代收通道列表（分页）
`GET /api/pay/channels`

**查询参数**: pageNumber、pageSize、channelName（模糊）、supplierProductId（模糊）、supplierId、status、priorityStatus

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "supplierId": 2,
  "supplierName": "AB支付",
  "channelName": "快捷通道A",
  "supplierProductId": "QUICK_A",
  "rate": 0.006,
  "weight": 100,
  "priorityStatus": 0,
  "priorityStatusName": "停用",
  "singleFee": 0,
  "limitRules": null,
  "openTimeRules": null,
  "testAmount": null,
  "status": 1,
  "statusName": "启用",
  "createdAt": "2026-03-20T10:00:00",
  "updatedAt": "2026-03-20T10:00:00"
}
```

### 5.7 代收通道详情（编辑前必调）
`GET /api/pay/channels/{id}`（权限 `pay.channel.view`）

> **前端编辑前必须调用此接口**获取最新数据。响应结构同列表单条记录（含 `limitRules`、`openTimeRules`、`testAmount` 等可编辑字段）。

### 5.8 新增支付通道
`POST /api/pay/channels`（权限 `pay.channel.create`）

> 数据写入 `pay_channel` 独立表，`supplierId` 须为 `pay_supplier` 表中的记录，且所选供应商必须 **`status=1`（启用）**，否则返回 **400**（`pay supplier is disabled`）。供应商下拉请使用 `GET /api/pay/suppliers/options`（仅返回启用供应商）。不要在请求体中传 `id`。

### 5.8A 更新支付通道
`PUT /api/pay/channels/{id}`（权限 `pay.channel.update`）

```json
{
  "id": null,
  "supplierId": 1,
  "channelName": "快捷通道A",
  "supplierProductId": "QUICK_A",
  "rate": 0.006,
  "weight": 100,
  "priorityStatus": 0,
  "singleFee": 0,
  "channelType": "third_party",
  "status": 1
}
```

字段分组（按当前接口 DTO）：
- 必填字段（常见新增场景）：`supplierId`、`channelName`、`supplierProductId`、`rate`、`weight`、`priorityStatus`、`singleFee`、`status`
- 可选字段：`minAmount`（单笔最低限额，元，null 不限）、`maxAmount`（单笔最高限额，元，null 不限）、`limitRules`、`openTimeRules`、`testAmount`
- **通道类型**（可选，默认 `third_party`）：`channelType` — 控制收银台转三方后的展示方式：

  | 值 | 说明 |
  |---|---|
  | `third_party` | 三方页面，收银台以 **iframe** 嵌入支付链接（默认） |
  | `native` | 原生支付，收银台展示「立即支付」按钮，点击后**跳转**到支付链接 |

  - **新增**时不传 → 默认 `third_party`；**更新**（`PUT /{id}`）时不传 → **保持原值**，不会被重置为默认。
  - 取值只能是上表两个，其它值返回 `400`：`通道类型不合法，请选择「三方」或「原生」`。
  - 详情 / 列表响应会返回 `channelType`（英文值）和 `channelTypeName`（中文：`三方` / `原生`），编辑页直接回显即可。
  - 修改后对**之后新发起**的收银台订单生效；已经下单、已拿到支付链接的收银台会话按下单时的类型展示。

> **`minAmount` / `maxAmount`**：下单时自动选路会跳过金额不在范围内的通道，若所有通道均不满足金额范围则返回 400。

> **`supplierProductId`**：填写三方供应商（如 AbPay）分配给本通道的产品编号，平台下单时会将此值作为 `productId` 传给三方，与商户侧的 `product_identifier` 无关。

### 5.9 支付通道启停
`PUT /api/pay/channels/{id}/status`

```json
{ "status": 1 }
```

### 5.10 支付通道优先切换
`PUT /api/pay/channels/{id}/priority`

```json
{ "priorityStatus": 1 }
```

### 5.11 删除支付通道
`DELETE /api/pay/channels/{id}`

### 5.11A 代收通道拉单测试
`POST /api/pay/channels/{id}/test-order`

需要 `pay.channel.test` 权限。

**功能**：向「测试商户」发起一笔测试代收订单（`is_test=1`，费率/费用全为 0），向三方下单后**入库**，订单会出现在代收订单列表中，方便运营观察回调是否正常到达。回调处理时不修改商户余额、不写账本、不通知商户。

> **前置条件**：请先在「代收商户」页面创建一个名称为 **`测试商户`**、状态正常的商户。系统会在当前租户内自动查找该名称的商户用于拉单；若未找到，接口将返回明确提示。

**请求体**（全部可选，可不传 body）：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `amount` | number | ❌ | 测试金额（元），不传时取通道 `testAmount` 字段，再不然默认 100.00 |

**响应示例（成功）**：

```json
{
  "platformOrderNo": "DS2026072112340001",
  "channelId": 3,
  "channelName": "测试通道-AbPay",
  "supplierId": 1,
  "supplierName": "AbPay代收",
  "callbackType": "abpay",
  "testAmount": 100.00,
  "success": true,
  "payUrl": "https://pay.example.com/qr?token=abc123",
  "message": "下单成功，订单已入库，等待回调",
  "rawResponse": { ... }
}
```

**响应示例（失败）**：

```json
{
  "platformOrderNo": "DS2026072112340001",
  "channelId": 3,
  "channelName": "测试通道-AbPay",
  ...
  "success": false,
  "payUrl": null,
  "message": "下单失败: AbPay 下单失败: code=500",
  "rawResponse": null
}
```

**常见错误**：

| HTTP 状态 | message | 含义 |
|---|---|---|
| 400 | 未找到「测试商户」，请先在「代收商户」页面创建一个名为「测试商户」的商户（状态正常即可） | 当前租户下不存在名称为「测试商户」且状态正常的代收商户 |
| 400 | 通道不存在 | channelId 不存在或不属于当前租户 |
| 400 | 通道关联供应商不存在 | 数据异常，通道绑定的供应商记录缺失 |

> **提示**：若通道使用 `mock_pay`（模拟代收），`payUrl` 会返回 `/mock/pay?orderNo=xxx&amount=100`，并在 `secret_key` 配置的延迟秒数后自动触发回调，订单状态将变为 `success`。详见 [附录：模拟代收通道](#附录模拟代收通道测试用)。

### 5.11B 关闭全部代收通道
`PUT /api/pay/channels/close-all`（权限 `pay.channel.close_all`）

一键将当前租户下全部代收通道批量设为停用（`status=0`）。

**请求**：无 body。

**响应示例**：
```json
{ "affected": 3 }
```

| 字段 | 说明 |
|---|---|
| `affected` | 实际被关闭的通道数（已处于停用状态的不计入） |

**常见错误**：

| HTTP 状态 | message | 原因 |
|---|---|---|
| 401 | 请先登录 | 未携带 token |
| 403 | 无操作权限 | 缺少 `pay.channel.close_all` 权限 |

---

### 5.11C 打开最近启用通道
`PUT /api/pay/channels/reopen-recent`（权限 `pay.channel.reopen_recent`）

将最近 **2 小时内**曾被启用过、但当前处于停用状态的代收通道批量恢复为启用。

> **典型场景**：通过「关闭全部通道」进行日切后，次日需要恢复昨日活跃的通道，点此一键恢复，无需逐条手动启用。

系统在以下时机刷新 `last_enabled_at`，本接口基于该时间戳查询：

- `toggleStatus` 或新建/编辑通道时将状态设为启用；
- 「关闭全部通道」（手动或自动日切）关闭某条启用中的通道时，记为关闭时刻（表示该通道此刻仍在启用）。

因此「关闭全部」后 **2 小时内** 点击本接口，可恢复关闭前处于启用状态的全部通道（包括长期连续启用的通道）；关闭前就已单独停用、且 2 小时内未启用过的通道不会被恢复。

**请求**：无 body。

**响应示例**：
```json
{ "affected": 2 }
```

| 字段 | 说明 |
|---|---|
| `affected` | 实际被恢复的通道数 |

**常见错误**：

| HTTP 状态 | message | 原因 |
|---|---|---|
| 401 | 请先登录 | 未携带 token |
| 403 | 无操作权限 | 缺少 `pay.channel.reopen_recent` 权限 |

---

### 5.11D 通道自动日切配置
权限 `pay.channel.set_auto_cut`

设置或查询每天自动关闭全部代收通道的时间。到达配置时间时，系统后台定时任务（每分钟轮询，多节点分布式锁保护）自动执行批量关闭。

#### 查询日切时间
`GET /api/pay/channels/auto-cut-config`

**响应示例**：
```json
{ "time": "22:00" }
```

`time` 为空串表示尚未配置日切。

#### 设置/取消日切时间
`PUT /api/pay/channels/auto-cut-config`

**请求体**：
```json
{ "time": "22:00" }
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `time` | string | 是 | 格式 `HH:mm`（24 小时制），如 `"22:00"`；传空串 `""` 表示取消日切 |

**响应示例**：
```json
{ "time": "22:00" }
```

**常见错误**：

| HTTP 状态 | message | 原因 |
|---|---|---|
| 400 | 日切时间格式不正确，请使用 HH:mm 格式，例如 22:00 | 格式非法，如 `"99:00"` |
| 401 | 请先登录 | 未携带 token |
| 403 | 无操作权限 | 缺少 `pay.channel.set_auto_cut` 权限 |

---

### 5.12 查看支付通道已关联产品
`GET /api/pay/channels/{id}/products`

**响应示例**:
```json
[
  { "id": 1, "channelId": 3, "productId": 2, "tenantId": 1, "createdAt": "2026-03-20T10:00:00" }
]
```

### 5.13 关联支付产品到通道
`POST /api/pay/channels/{id}/products`

```json
{ "productId": 2 }
```

若已关联则直接返回现有记录（幂等）。

### 5.14 解除支付通道-产品关联
`DELETE /api/pay/channels/{id}/products/{productId}`

响应 200，无 body。

---

### 5.20 支付产品选项列表（下拉专用）
`GET /api/pay/products/options`

| 参数 | 类型 | 说明 |
|---|---|---|
| `includeDisabled` | boolean | 是否包含已禁用产品，默认 `false`。**订单查询页**传 `true` |

返回代收产品列表，用于「新增/编辑费率」弹窗的产品下拉，以及订单查询过滤。

**响应示例**:
```json
[
  {
    "id": 1,
    "productName": "快捷支付",
    "productIdentifier": "quick_pay",
    "status": 1
  },
  {
    "id": 2,
    "productName": "网银支付",
    "productIdentifier": "bank_pay",
    "status": 1
  }
]
```

> **前端使用说明**：打开「新增费率」弹窗时调用此接口，用返回的 `productName`（显示）+ `id`（提交）渲染产品下拉框，取代目前手动输入产品 ID 的方式。

### 5.16 支付产品列表（分页）
`GET /api/pay/products`

**查询参数**: pageNumber、pageSize、productName（模糊）、productIdentifier（模糊）、status

**响应字段补充说明**（列表中每条记录包含实时统计，非存储字段）：

| 字段 | 类型 | 说明 |
|---|---|---|
| `payMode` | string | 下单模式：`direct`=普通代收（默认），`cashier`=收银台撮合 |
| `todaySuccessCount` | long | 今日成功单数 |
| `todaySuccessAmount` | decimal | 今日成功金额（元） |
| `successRate1h` | string | 近1小时成功率，如 `"75%"` |

### 5.17 代收产品详情（编辑前必调）
`GET /api/pay/products/{id}`（权限 `pay.product.view`）

> **前端编辑前必须调用此接口**获取最新数据。**注意：详情接口不含今日统计字段**（`todaySuccessCount`/`todaySuccessAmount`/`successRate1h` 均为默认值 0），这些字段只在列表分页中实时聚合填充。

### 5.17 新增支付产品
`POST /api/pay/products`（权限 `pay.product.create`）

> 数据写入 `pay_product` 独立表，与代付产品完全隔离。不要在请求体中传 `id`。

### 5.17A 更新支付产品
`PUT /api/pay/products/{id}`（权限 `pay.product.update`）

```json
{
  "id": null,
  "productName": "快捷支付",
  "productIdentifier": "quick_pay",
  "paymentMethod": "alipay",
  "payMode": "direct",
  "minAmount": "100.00",
  "maxAmount": "50000.00",
  "status": 1
}
```

字段分组（按当前接口 DTO）：
- 必填字段（常见新增场景）：`productName`、`productIdentifier`、`status`
- 可选字段：`paymentMethod`（支付方式分类，见下表）、`minAmount`（最低限额，元）、`maxAmount`（最高限额，元）、`iconCodes`、`limitRules`、`openTimeRules`
- **下单模式**（可选）：`payMode` — `direct`（默认，普通代收）或 `cashier`（收银台）。配置为 `cashier` 后，商户用此产品下单将进入收银台撮合流程
- 默认费率字段（可选）：`defaultMerchantRate`（绑定新商户时的建议费率）、`defaultSingleFee`（建议单笔手续费，元）
- 说明：`minAmount` / `maxAmount` 为 null 表示不限制；下单时若金额超出范围，接口返回 400
- 说明：`defaultMerchantRate` / `defaultSingleFee` 仅作为前端批量绑定时的预填参考值，不影响已有绑定；null 表示无建议值

**`paymentMethod` 枚举值**：

| code | 中文名称 |
|------|---------|
| `alipay` | 支付宝 |
| `bank_card` | 银行卡 |
| `reserve` | 备付金 |
| `wechat` | 微信 |
| `digital_rmb` | 数字人民币 |
| `usdt` | USDT |

响应中同时返回 `paymentMethodName`（中文名称），为 null 表示未设置。

### 5.18 支付产品启停
`PUT /api/pay/products/{id}/status`

```json
{ "status": 1 }
```

### 5.19 删除支付产品
`DELETE /api/pay/products/{id}`

---

### 5.20A 产品-商户费率列表（「调整费率」弹窗）
`GET /api/pay/products/{id}/merchants`（权限 `pay.product.update`）

返回**本租户全部商户**（包含已绑定和未绑定），前端通过 `bound` 字段区分状态，用于「调整费率」弹窗展示及全绑/全解绑/批量调整费率操作。

| 查询参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `merchantAccount` | string | 否 | 商户号模糊过滤 |
| `merchantName` | string | 否 | 商户名模糊过滤 |

**响应（数组）**：

| 字段 | 类型 | 说明 |
|---|---|---|
| `bindingId` | number \| null | `pay_merchant_product.id`；未绑定时为 `null` |
| `merchantId` | number | 商户 id |
| `merchantAccount` | string | 商户号 |
| `merchantName` | string | 商户名 |
| `merchantStatus` | number | 商户状态：1=正常 0=禁用 |
| `agentId` | number \| null | 所属代理 id |
| `agentAccount` | string \| null | 所属代理账号 |
| `merchantRate` | number \| null | 商户在该产品的费率（如 `0.0220` 表示 2.2%）；未绑定时为 `null` |
| `singleFee` | number \| null | 单笔固定费（元）；未绑定时为 `null` |
| `productDefaultRate` | number \| null | 产品的默认建议费率（来自 `pay_product.default_merchant_rate`），**未绑定商户执行绑定时可用此值预填费率框**；null 表示产品未设置建议值 |
| `productDefaultSingleFee` | number \| null | 产品的默认建议单笔手续费（来自 `pay_product.default_single_fee`），绑定预填用；null 表示无建议值 |
| `agentPayRate` | number \| null | 该商户所属代理的代收佣金费率；**前端展示费率 = merchantRate + agentPayRate**；运营输入时应填写并提交该累加值（后端直接存储，账单按此费率收取）；无代理时为 null |
| `bound` | boolean | 是否已绑定该产品；`true`=已绑定，`false`=未绑定 |
| `createdAt` | string \| null | 绑定时间；未绑定时为 `null` |
| `updatedAt` | string \| null | 最后修改时间；未绑定时为 `null` |

**前端交互说明**：

| 操作 | 接口 | 作用对象 |
|---|---|---|
| 全部绑定 | `POST /{id}/merchants/bind-all`（5.20E） | 本租户所有未绑定商户 |
| 全部解绑 | `DELETE /{id}/merchants/unbind-all`（5.20F） | 本租户所有已绑定商户 |
| 批量调整费率 | `POST /{id}/merchants/batch`（5.20D） | **仅对已勾选且 `bound=true` 的商户生效**；未绑定商户会被自动跳过 |
| 单条修改费率 | `PUT /{id}/merchants/{merchantId}/rate`（5.20B） | 单个商户（未绑定时自动创建绑定） |

---

### 5.20B 产品维度修改指定商户费率（「修改」按钮）
`PUT /api/pay/products/{id}/merchants/{merchantId}/rate`（权限 `pay.product.update`）

修改指定商户在该产品上的费率，对应弹窗中每行的「修改」按钮。  
底层复用商户维度的 `saveRate` 逻辑（upsert），若商户尚未绑定该产品会自动创建绑定记录。

**请求体**：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `merchantRate` | number | 是 | 新费率（如 `0.0220` 表示 2.2%），精度 4 位小数 |
| `singleFee` | number | 否 | 单笔固定费（元），不传则不更新 |

**响应**：无内容（HTTP 200）。

**常见错误**：

| HTTP | message | 原因 |
|---|---|---|
| 404 | 商户不存在 | `merchantId` 无效 |
| 403 | 无权限 | 账号无 `pay.product.update` 权限 |

---

### 5.20C 产品维度解绑商户（移除费率配置）
`DELETE /api/pay/products/{id}/merchants/{merchantId}`（权限 `pay.product.update`）

将指定商户从该产品的费率绑定中移除（删除 `pay_merchant_product` 记录）。  
解绑后商户将无法使用该产品下单，选路时也不再为其匹配该产品通道。

**响应**：`200 OK`，无响应体。

**常见错误**：

| HTTP | message | 原因 |
|---|---|---|
| 404 | 费率记录不存在 | 商户未绑定该产品 |
| 403 | 无权限 | 账号无 `pay.product.update` 权限 |

---

### 5.20D 产品维度批量调整商户费率
`POST /api/pay/products/{id}/merchants/batch`（权限 `pay.product.update`）

对已绑定该产品的多个商户批量设置**统一费率**。费率值为最终费率（含代理费率），前端需在界面上将 `merchantRate + agentPayRate` 累加后提交。

> ⚠️ **重要**：此接口**只更新已绑定（`bound=true`）商户的费率**，传入的未绑定商户 ID 会被**静默跳过**，不会自动创建绑定关系。  
> 若需要绑定新商户，请使用 5.20B（单条）或 5.20E（全量绑定）。

**请求体**：

```json
{
  "merchantRate": 0.0300,
  "singleFee": 0.50,
  "merchantIds": [10, 11, 12]
}
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `merchantRate` | number | 是 | 统一商户费率（最终费率，含代理费率） |
| `singleFee` | number | 否 | 单笔固定手续费（元），null 视为 0 |
| `merchantIds` | Long[] | 是 | 要设置费率的商户 ID 列表（未绑定商户会被跳过） |

**响应**：`200 OK`，无响应体。

---

### 5.20E 产品维度一键全绑定
`POST /api/pay/products/{id}/merchants/bind-all`（权限 `pay.product.update`）

将本租户下**所有**商户绑定到该产品，使用产品默认费率（`pay_product.default_merchant_rate`）。已绑定的商户不重复处理。

**响应**：`200 OK`，无响应体。

---

### 5.20F 产品维度一键全解绑
`DELETE /api/pay/products/{id}/merchants/unbind-all`（权限 `pay.product.update`）

将本租户下所有商户从该产品解绑（删除所有 `pay_merchant_product` 记录）。

**响应**：`200 OK`，无响应体。

---

## 6. 代付管理（供应商 / 通道 / 产品）

> **路径规则**：代付管理资源以 `/api/withdraw/` 为前缀，与支付管理（`/api/pay/`）完全独立，使用独立的数据库表。

### 6.1 代付供应商选项列表（下拉专用）
`GET /api/withdraw/suppliers/options`

| 参数 | 类型 | 说明 |
|---|---|---|
| `includeDisabled` | boolean | 是否包含已禁用供应商，默认 `false`。**订单查询页**传 `true` |

返回代付供应商列表（secretKey 脱敏），用于新增/编辑代付通道及订单查询过滤。

**响应示例**:
```json
[
  { "id": 1, "supplierName": "汇盈代付", "serviceName": "银行卡代付", "status": 1 }
]
```

### 6.1A 代付供应商 callbackType 可用值列表
`GET /api/withdraw/suppliers/callback-types`

**无需参数**，动态返回后端已注册的所有代付 `callbackType` 选项。前端新增/编辑供应商时用此接口动态渲染 `callbackType` 下拉，无需在前端硬编码。

**响应示例**:
```json
[
  {"code": "baiyi_df",    "label": "柏亿代付"},
  {"code": "beepay_df",   "label": "BeePay代付"},
  {"code": "dfapi_df",    "label": "新支付宝代付"},
  {"code": "haoyue_df",   "label": "皓月代付"},
  {"code": "huanxi_df",   "label": "欢喜代付"},
  {"code": "huiying_df",  "label": "汇盈代付"},
  {"code": "huixin_df",   "label": "汇信代付"},
  {"code": "mingyue_df",  "label": "明月代付"},
  {"code": "ouyipay_df",  "label": "欧易代付"},
  {"code": "tianze_df",   "label": "天泽代付"},
  {"code": "xinhe_df",    "label": "信合汇通代付"},
  {"code": "xinyinlian_df_v2", "label": "新银联代付V2"},
  {"code": "yifu_df",     "label": "懿代付"},
  {"code": "zhongying_df","label": "众赢代付"},
  {"code": "g88_df",      "label": "G88代付"}
]
```

| 字段 | 说明 |
|---|---|
| `code` | 数据库存储值（保存供应商时填入 `callbackType` 字段） |
| `label` | 中文名称，可直接用于前端下拉显示 |

### 6.2 代付供应商列表（分页）
`GET /api/withdraw/suppliers`

**查询参数**: pageNumber、pageSize、supplierName（模糊）、status

> 列表中 `secretKey` 脱敏为 `"***"`，详情接口返回完整值。

关键响应字段说明：

| 字段 | 说明 |
|---|---|
| `balance` | 平台侧记账余额（元，2位小数）。每笔代付订单**回调成功**时自动 `-= order.amount`，代表供应商为平台垫付后剩余的可用资金。可通过 `sync-balance` 接口用三方实时余额覆盖校正。 |
| `status` | 状态（1=启用，0=停用） |

### 6.2 代付供应商详情（编辑前必调）
`GET /api/withdraw/suppliers/{id}`（权限 `withdraw.supplier.view`）

> **前端编辑前必须调用此接口**获取最新数据。与列表不同，**详情返回完整 `secretKey` 明文**（列表为 `"***"`）。

**响应示例**:
```json
{
  "id": 1,
  "supplierName": "汇盈代付",
  "serviceName": "代付",
  "merchantIdentifier": "your_mch_id",
  "secretKey": "your_actual_secret_key",
  "callbackIpWhitelist": null,
  "orderSubmitUrl": "https://sh.huiyingpay8899.top/api/order/create",
  "queryStatusUrl": "https://sh.huiyingpay8899.top/api/order/query",
  "balanceQueryUrl": "",
  "callbackUrl": "https://yourdomain.com/api/thirdparty/withdraw/huiying_df/callback",
  "callbackType": "huiying_df",
  "callbackTypeName": "汇盈代付",
  "callbackTimeoutMinutes": 60,
  "airplaneGroupId": null,
  "singlePrefix": null,
  "status": 1,
  "statusName": "启用",
  "balance": 8888.00,
  "createdAt": "2026-03-20T10:00:00",
  "updatedAt": "2026-03-20T10:00:00"
}
```

### 6.3 新增代付供应商
`POST /api/withdraw/suppliers`（权限 `withdraw.supplier.create`）

> 数据写入 `withdraw_supplier` 独立表，与代收供应商完全隔离。代付供应商有专有字段 `balanceQueryUrl`（余额查询地址）。不要在请求体中传 `id`。

### 6.3A 更新代付供应商
`PUT /api/withdraw/suppliers/{id}`（权限 `withdraw.supplier.update`）

> `secretKey` 字段在 PUT 时被忽略；如需修改密钥，请单独调用 `PUT /{id}/secret-key`。

```json
{
  "id": null,
  "supplierName": "汇盈代付",
  "serviceName": "代付",
  "merchantIdentifier": "your_mch_id",
  "secretKey": "your_secret_key",
  "orderSubmitUrl": "https://sh.huiyingpay8899.top/api/order/create",
  "queryStatusUrl": "https://sh.huiyingpay8899.top/api/order/query",
  "balanceQueryUrl": "",
  "callbackUrl": "https://yourdomain.com/api/thirdparty/huiying/callback",
  "callbackType": "huiying_df",
  "callbackTimeoutMinutes": 60,
  "status": 1
}
```

> **`secretKey` 说明**：
> - **新建（`id` 为 null）**：必须传入 `secretKey`，将写入数据库。
> - **编辑（`id` 非 null）**：此字段被后端忽略，不会覆盖数据库中的密钥；如需修改密钥，请单独调用 `PUT /{id}/secret-key`。

字段分组（按当前接口 DTO）：
- 必填字段（常见新增场景）：`supplierName`、`serviceName`、`merchantIdentifier`、`secretKey`、`orderSubmitUrl`、`queryStatusUrl`、`callbackUrl`、`callbackType`、`status`
- 可选字段：`callbackIpWhitelist`、`balanceQueryUrl`、`callbackTimeoutMinutes`、`airplaneGroupId`、`singlePrefix`

> ⚠️ **`airplaneGroupId` 字段注意事项**（与商户易混淆）：
> - 供应商使用 **`airplaneGroupId`**（**单数**，类型 `number`/Long），值为单个整数，如 `100`
> - 商户（代收/代付）使用 **`airplaneGroupIds`**（**复数**，类型 `string`），值为字符串，如 `"100"`
> - 两者字段名、类型均不同，请务必区分

> **`callbackType` 枚举值说明**（代付）：
>
> | 值 | 对应三方 | 回调端点示例 | 回调方式 | 说明 |
> |----|---------|------------|---------|------|
> | `huiying_df` | 汇盈代付 | `/api/thirdparty/withdraw/huiying_df/callback` | POST form-urlencoded | status=success 为成功 |
> | `zhongying_df` | 众赢代付 | `/api/thirdparty/withdraw/zhongying_df/callback` | POST form-urlencoded | refCode=3 为成功，4/5 为失败，应答小写 `success` |
> | `dfapi_df` | 新支付宝代付 | `/api/thirdparty/withdraw/dfapi_df/callback` | POST form-urlencoded | refCode=3 为成功，4/5 为失败，应答小写 `success` |
> | `xinhe_df` | 信合汇通代付 | `/api/thirdparty/withdraw/xinhe_df/callback` | **GET** query string | status=3/4 为成功，6/7 为失败 |
> | `xinyinlian_df_v2` | 新银联代付V2 | `/api/thirdparty/withdraw/xinyinlian_df_v2/form-success-callback` | POST form-urlencoded | WithdrawOrderStatus=100 成功，-90 失败；应答大写 SUCCESS；签名含空字符串字段，末尾直接追加 Md5Key |
> | `g88_df` | G88代付 | `/api/thirdparty/withdraw/g88_df/form-success-callback` | POST form-urlencoded | 同新银联代付V2（V9 协议），WithdrawOrderStatus=100 成功，-90 失败；应答大写 SUCCESS；签名含空字符串字段，末尾直接追加 Md5Key |
> | `default` | 测试/未配置 | `/api/thirdparty/withdraw/callback` | POST JSON | 兜底实现，不调用真实三方 API |
>
> **动态获取可用值**：调用 `GET /api/withdraw/suppliers/callback-types` 获取后端当前已注册的全部 `callbackType`，无需前端硬编码。
>
> **众赢（`zhongying_df`）配置**：`merchantIdentifier` 填商户号 `mchid`，`secretKey` 填 MD5 密钥。下单、查单、余额地址由运营填写（文档路径分别为 `/v1/dfapi/add`、`/v1/dfapi/query_order`、`/v1/dfapi/query_balance`）。金额单位为元，保留 2 位小数。`cardtype` 不参与签名，默认 `0`（人民币银行卡）；通道三方产品编号有值时作为 `cardtype`。回调地址留空时自动补全为 `/api/thirdparty/withdraw/zhongying_df/callback`。
>
> **新支付宝代付（`dfapi_df`）配置**：与众赢同为通用 DfApi 协议（POST form，MD5 大写，金额单位元，`cardtype`/`success_time` 不参与签名）。`merchantIdentifier` 填 `mchid`，`secretKey` 填 apikey；下单/查单/余额地址分别为 `/v1/dfapi/add`、`/v1/dfapi/query_order`、`/v1/dfapi/query_balance`。`cardtype` 取值优先用通道三方产品编号，其次用代付订单卡类型，**默认 `6`（RMB 支付宝）**（支付宝付款码为 `12`）；`bankname`/`subbranch` 缺省按卡类型推断（支付宝类型填「支付宝」）。回调地址留空时自动补全为 `/api/thirdparty/withdraw/dfapi_df/callback`，成功应答小写 `success`。余额查询返回单位为元。
>
> **新银联代付V2（`xinyinlian_df_v2`）/ G88代付（`g88_df`）配置**：两者使用相同的 V9 接口协议。`merchantIdentifier` 填 MerchantId，`secretKey` 填 Md5Key；下单/查单/余额地址分别为 `https://apid93er60ggx8m.tkpjx.xyz/InterfaceV9/CreateWithdrawOrder/`、`/InterfaceV9/QueryWithdrawOrder/`、`/InterfaceV9/GetBalanceAmount/`（网关 `https://apid93er60ggx8m.tkpjx.xyz`）。`supplierProductId`（通道三方产品编号）填 `WithdrawTypeId`，可选值：`0`（智能匹配，**默认**）、`account_bank`（银行卡）、`account_alipay`（支付宝账号）、`mobile_alipay`（支付宝手机）、`qr_alipay`（支付宝二维码）。金额单位元（2 位小数字符串），签名含空字符串字段，末尾直接追加 Md5Key（无 `&key=` 前缀），MD5-32 位小写。回调应答大写 `SUCCESS`。
>
> **`callbackIpWhitelist`**：回调 IP 白名单，多个 IP 以英文逗号分隔（如 `1.2.3.4,5.6.7.8`），留空则不校验。

### 6.4 更新代付供应商密钥
`PUT /api/withdraw/suppliers/{id}/secret-key`

> - 需要权限：`withdraw.supplier.set_secret_key`
> - `secretKey` 为新密钥明文，不能为空
> - `googleCode` 为预留字段，**当前后端不校验**

```json
{
  "secretKey": "your_new_secret_key",
  "googleCode": ""
}
```

响应：204 No Content（无响应体）

### 6.5 同步代付供应商余额
`POST /api/withdraw/suppliers/{id}/sync-balance`

向三方查询该代付供应商的账户余额，并将结果**覆盖写入** `withdraw_supplier.balance`，返回最新余额（元，2位小数）。

> **余额来源说明**：`balance` 平时由每笔代付成功回调自动扣减（`-= order.amount`）；
> 本接口用于与三方实时余额**对账校正**，会以三方返回值直接覆盖本地记录，建议定期（如每日）调用。

> - 需要权限：`withdraw.supplier.sync_balance`
> - 供应商未配置 `balanceQueryUrl` 时返回 400；查询失败（网络/三方响应异常）时返回 500。
> - 当前已实现余额查询的适配器：`xinhe_df`（GET，余额单位元）、`zhongying_df`（POST form，余额单位元）、`dfapi_df`（POST form，余额单位元）。

**响应示例**:
```json
8888.00
```

### 6.6 代付供应商启停
`PUT /api/withdraw/suppliers/{id}/status`

```json
{ "status": 1 }
```

### 6.7 删除代付供应商
`DELETE /api/withdraw/suppliers/{id}`

---

### 6.6 代付通道选项列表（下拉专用）
`GET /api/withdraw/channels/options`

| 参数 | 类型 | 说明 |
|---|---|---|
| `includeDisabled` | boolean | 是否包含已禁用通道，默认 `false`。**订单查询页**传 `true` |

返回代付通道列表（含 supplierName），用于通道-产品关联、统计筛选等下拉场景。

**响应示例**:
```json
[
  { "id": 1, "channelName": "银行卡通道", "supplierName": "汇盈代付", "rate": 0.005, "status": 1 }
]
```

### 6.7 代付通道列表（分页）
`GET /api/withdraw/channels`

**查询参数**: pageNumber、pageSize、channelName（模糊）、supplierProductId（模糊）、supplierId、status、priorityStatus

**响应字段** 同支付通道（无 `orderType` 字段，数据来自独立的 `withdraw_channel` 表）。

### 6.7 代付通道详情（编辑前必调）
`GET /api/withdraw/channels/{id}`（权限 `withdraw.channel.view`）

> **前端编辑前必须调用此接口**获取最新数据。响应结构同代付通道列表单条记录（含 `limitRules`、`openTimeRules`、`testAmount`、`statusName`、`priorityStatusName` 等完整字段）。

### 6.8 新增代付通道
`POST /api/withdraw/channels`（权限 `withdraw.channel.create`）

> 数据写入 `withdraw_channel` 独立表，`supplierId` 须为 `withdraw_supplier` 表中的记录，且所选供应商必须 **`status=1`（启用）**，否则返回 **400**（`withdraw supplier is disabled`）。供应商下拉请使用 `GET /api/withdraw/suppliers/options`（仅返回启用供应商）。不要在请求体中传 `id`。

### 6.8A 更新代付通道
`PUT /api/withdraw/channels/{id}`（权限 `withdraw.channel.update`）

```json
{
  "id": null,
  "supplierId": 2,
  "channelName": "银行卡代付",
  "supplierProductId": "BANK_CARD",
  "rate": 0.003,
  "weight": 100,
  "priorityStatus": 0,
  "singleFee": 2.00,
  "status": 1
}
```

字段分组（按当前接口 DTO）：
- 必填字段（常见新增场景）：`supplierId`、`channelName`、`supplierProductId`、`rate`、`weight`、`priorityStatus`、`singleFee`、`status`
- 可选字段：`minAmount`（单笔最低限额，元，null 不限）、`maxAmount`（单笔最高限额，元，null 不限）、`limitRules`、`openTimeRules`、`testAmount`

> **`minAmount` / `maxAmount`**：下单时自动选路会跳过金额不在范围内的通道，若所有通道均不满足金额范围则返回 400。

### 6.9 代付通道启停
`PUT /api/withdraw/channels/{id}/status`

```json
{ "status": 1 }
```

### 6.10 代付通道优先切换
`PUT /api/withdraw/channels/{id}/priority`

```json
{ "priorityStatus": 1 }
```

### 6.11 删除代付通道
`DELETE /api/withdraw/channels/{id}`

### 6.12 查看代付通道已关联产品
`GET /api/withdraw/channels/{id}/products`

### 6.13 关联代付产品到通道
`POST /api/withdraw/channels/{id}/products`

```json
{ "productId": 5 }
```

### 6.14 解除代付通道-产品关联
`DELETE /api/withdraw/channels/{id}/products/{productId}`

---

### 6.15 代付产品选项列表（下拉专用）
`GET /api/withdraw/products/options`

| 参数 | 类型 | 说明 |
|---|---|---|
| `includeDisabled` | boolean | 是否包含已禁用产品，默认 `false`。**订单查询页**传 `true` |

返回代付产品列表，用于「新增/编辑费率」弹窗的产品下拉，以及订单查询过滤。

**响应示例**:
```json
[
  {
    "id": 1,
    "productName": "银行卡提现",
    "productIdentifier": "bank_withdraw",
    "status": 1
  }
]
```

> **前端使用说明**：打开「新增费率」弹窗时调用此接口，用 `productName`（显示）+ `id`（提交）渲染产品下拉框。

### 6.16 代付产品列表（分页）
`GET /api/withdraw/products`

**查询参数**: pageNumber、pageSize、productName（模糊）、productIdentifier（模糊）、status

**响应字段补充说明**（列表中每条记录包含实时统计，非存储字段）：

| 字段 | 类型 | 说明 |
|---|---|---|
| `todaySuccessCount` | long | 今日成功单数 |
| `todaySuccessAmount` | decimal | 今日成功金额（元） |
| `successRate1h` | string | 近1小时成功率，如 `"75%"` |

### 6.17 代付产品详情（编辑前必调）
`GET /api/withdraw/products/{id}`（权限 `withdraw.product.view`）

> **前端编辑前必须调用此接口**获取最新数据。**注意：详情接口不含今日统计字段**（`todaySuccessCount`/`todaySuccessAmount`/`successRate1h` 均为默认值 0），这些字段只在列表分页中实时聚合填充。

### 6.17 新增代付产品
`POST /api/withdraw/products`（权限 `withdraw.product.create`）

> 数据写入 `withdraw_product` 独立表，与代收产品完全隔离。不要在请求体中传 `id`。

### 6.17A 更新代付产品
`PUT /api/withdraw/products/{id}`（权限 `withdraw.product.update`）

```json
{
  "id": null,
  "productName": "银行卡提现",
  "productIdentifier": "bank_withdraw",
  "paymentMethod": "bank_card",
  "minAmount": "100.00",
  "maxAmount": "50000.00",
  "status": 1
}
```

字段分组（按当前接口 DTO）：
- 必填字段（常见新增场景）：`productName`、`productIdentifier`、`status`
- 可选字段：`paymentMethod`（支付方式分类，枚举值同代收产品）、`minAmount`（最低限额，元）、`maxAmount`（最高限额，元）、`iconCodes`、`limitRules`、`openTimeRules`
- 说明：`minAmount` / `maxAmount` 为 null 表示不限制；下单时若金额超出范围，接口返回 400

### 6.18 代付产品启停
`PUT /api/withdraw/products/{id}/status`

```json
{ "status": 1 }
```

### 6.19 删除代付产品
`DELETE /api/withdraw/products/{id}`

---

### 6.20 代付管理员列表
`GET /api/withdraw/df-admins?merchantId={merchantId}`

需要 `withdraw.df_admin.view` 权限。

**响应示例**（数组）:
```json
[
  {
    "id": 1,
    "tenantId": 1,
    "merchantId": 1,
    "telegramUsername": "admin_user",
    "createdAt": "2026-04-10T10:00:00",
    "updatedAt": "2026-04-10T10:00:00"
  }
]
```

### 6.21 添加代付管理员
`POST /api/withdraw/df-admins`

需要 `withdraw.df_admin.create` 权限。

```json
{ "merchantId": 1, "telegramUsername": "admin_user" }
```

> `telegramUsername` 为 Telegram 用户名，不含 `@` 符号。已存在则幂等返回成功。

### 6.22 删除代付管理员
`DELETE /api/withdraw/df-admins`

需要 `withdraw.df_admin.delete` 权限。

```json
{ "merchantId": 1, "telegramUsername": "admin_user" }
```
