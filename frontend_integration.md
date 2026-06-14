# FourSide 前端对接 API 文档

> **Base URL**: `http://localhost:8080`  
> **认证方式**: JWT Bearer Token  
> **请求 Header**: `Authorization: Bearer <token>`  
> **登录租户头**: `X-Tenant-Code: <租户码>`。用户名仅「租户内唯一」，登录（`POST /api/auth/login`）须带此头定位租户。值是 `tenant.tenant_code`（如 `default`），**与用户名无关**。前端**自动从子域名解析**（`a.xxx.com` → `a`），**不要做成让用户手填的常驻输入框**。**平台超级管理员走主域名、不带此头**（后端按 `tenant_id IS NULL` 定位）。仅登录接口需要，登录后凭 JWT 通行，其余接口不必再带。详细前端实现约定见 [§1.1 登录](docs/api-overview.md#11-登录)。  
> **时区**: 所有日期时间字段均为 **东八区（Asia/Shanghai）**，ISO-8601 格式（如 `"2026-03-20T15:30:00"`）  
> **时间范围查询约定**：所有列表接口均使用**闭区间** `startAt <= 时间字段 <= endAt`。`endAt` 建议传到毫秒级末尾（如 `T23:59:59.999`）。  
> **分页响应通用结构**: `{ "pageNumber": 1, "pageSize": 20, "totalRow": 100, "records": [...] }`  
> **注意**: 所有接口的入参和出参均使用 DTO，不直接暴露数据库实体类字段。  
> **认证失败**: 返回 `401`，`message` 为中文提示，前端应清除 Token 并跳转登录页。  
> **权限不足**: 返回 `403`，前端应主动刷新 `GET /api/auth/me` 以同步最新权限状态。

## 全局交互约定

### 编辑弹窗 — 数据来源规范

> **凡带 `GET /{id}` 详情接口的实体，编辑弹窗打开前必须先调用该接口获取最新数据，不得直接使用列表行中的缓存数据。**

**原因**：
- 列表部分字段脱敏（如供应商 `secretKey` 在列表为 `"***"`，直接提交会把密钥覆写为 `***`）
- 部分字段只在详情中返回（如商户 `secretKey`、供应商完整配置）
- 并发修改场景下列表数据可能已过期

**各资源编辑数据来源一览**：

| 资源 | 详情接口 | 编辑数据来源 |
|---|---|---|
| 代收/代付供应商 | `GET /api/pay\|withdraw/suppliers/{id}` | **调详情**（完整 `secretKey`） |
| 代收/代付通道 | `GET /api/pay\|withdraw/channels/{id}` | **调详情** |
| 代收/代付产品 | `GET /api/pay\|withdraw/products/{id}` | **调详情**（不含今日统计字段） |
| 代收/代付商户 | `GET /api/pay\|withdraw/merchants/{id}` | **调详情**（完整 `secretKey`） |
| 机器人配置 | `GET /api/system/robots/{id}` | **调详情** |
| 代理 | **无详情接口** | 列表行数据（全量字段，可直接用） |
| 角色 | **无详情接口** | 列表行数据 |
| 管理员用户 | **无详情接口** | 列表行数据 |

> 各子文档对应详情章节标题含「**编辑前必调**」字样，可快速定位。

### 飞机群 ID 字段 — 供应商 vs 商户

> ⚠️ **两类资源的飞机群字段名和类型完全不同，前端必须区分：**

| 资源类型 | 字段名 | JSON 类型 | 示例值 | 说明 |
|---|---|---|---|---|
| 代收/代付**供应商** | `airplaneGroupId` | `number`（Long） | `100` | 单个群组，整数 |
| 代收/代付**商户** | `airplaneGroupIds` | `string` | `"100"` 或 `"-100123456789,-100987654321"` | 逗号分隔多个群组，字符串 |

> 如果商户表单提交时误用了 `airplaneGroupId`（无 `s`），后端接收不到该字段，`airplaneGroupIds` 保持原值不变（数据库列不会更新）。

### 账本流水列表 — 变动金额三列展示（必读）

全量流水 `GET /api/ledger/transactions`、预付流水 `GET /api/ledger/prepay`、商户流水 `GET /api/merchant/ledger` **共用同一套规则**。

**禁止**在列表「变动金额 / 变前余额 / 变后余额」三列固定绑定 `amountChange` / `amountBefore` / `amountAfter`。还 U 还预付款时这三项为 **0**，真实还款额在 `prepayUsdt*`。

| `changeScope` | 三列数据源 | 金额格式 |
|---|---|---|
| `balance` | `amountBefore` / `amountChange` / `amountAfter` | 前缀 `¥`，2 位小数 |
| `prepay_usdt` | `prepayUsdtBefore` / `prepayUsdtChange` / `prepayUsdtAfter` | **勿加 ¥**；展示为 `-284.00 USDT` 或 `284.00 USDT`（符号取自 `prepayUsdtChange` 或 `prepayFlowTypeName`） |
| `both` | 主行用 `amount*`（CNY）；**另起副行**展示 `prepayUsdt*`（USDT） | 借款入账等同时动余额与欠款 |

**推荐实现（后端已算好）**：直接绑定 `displayAmountBefore` / `displayAmountChange` / `displayAmountAfter`，按 `displayAmountUnit` 格式化（`CNY`→`¥`，`USDT`→后缀 `USDT`）。

**还 U 预付还款示例**（`changeScope=prepay_usdt`，勿显示 ¥0.00）：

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

「流向」列仍用 `flowTypeName`；「变动维度」列用 `changeScopeName`（你截图里已正确）。**仅金额三列需切换数据源。**

---

## 子文档导航

| 文档 | 内容 |
|------|------|
| [全局约定与权限体系](docs/api-overview.md) | 认证、多租户路由、RBAC 权限码、越权防护、费用模型、枚举规范、错误码、架构说明 |
| [订单管理](docs/api-order.md) | 收银台下单（代收/代付）、订单列表详情（含三方单号/账号/收款人/银行名称筛选）、手动转发/标记成功/失败、手动重推回调 |
| [代付超时与自动撤单](docs/withdraw-order-timeout-and-cancel.md) | 代付等待回调阶段的 Redis 延迟队列：超时提醒、自动撤单（按状态分支）、与代收过期的差异 |
| [商户管理](docs/api-merchant.md) | 代收商户、代付商户的 CRUD、费率配置、余额调账 |
| [供应链管理](docs/api-supply-chain.md) | 代收/代付供应商、通道、产品及代付管理员 |
| [财务与统计](docs/api-finance.md) | 账单、账本流水、数据分析、实时监控 |
| [系统与配置](docs/api-system.md) | 系统管理（角色/用户/代理）、配置中心、机器人、安全、监控日志 |
| [总台管理](docs/api-platform.md) | 租户管理（仅超级管理员） |
| [商户控制台](docs/api-merchant-portal.md) | `merchant_user` 角色专用接口（自助查看订单、流水、账户设置） |
| [代理控制台](docs/api-agent-portal.md) | 代理专用接口（统一登录入口，`userType=agent_user` 路由 / 名下商户 / 账本 / 统计） |

## 快速索引：权限码

> 租户可授权权限共 **101 条**（`TENANT_ADMIN_GRANTABLE`），另有 2 条总台专属和 **11 条**商户门户专属。完整说明见 [全局约定与权限体系](docs/api-overview.md)。

**系统管理（system）**

| 权限码 | 名称 | groupCode | 覆盖接口 |
|---|---|---|---|
| `system.user.view` | 查看管理员列表 | system.user | GET /api/system/users |
| `system.user.create` | 新增管理员 | system.user | POST /api/system/users |
| `system.user.toggle_status` | 启停管理员 | system.user | PUT /api/system/users/{id}/status |
| `system.user.reset_password` | 重置管理员密码 | system.user | PUT /api/system/users/{id}/reset-password |
| `system.role.view` | 查看角色列表 | system.role | GET /api/system/roles |
| `system.role.create` | 新增角色 | system.role | POST /api/system/roles |
| `system.role.update` | 编辑角色/启停角色 | system.role | PUT /api/system/roles/{id}、PUT /{id}/status |
| `system.role.delete` | 删除角色 | system.role | DELETE /api/system/roles/{id} |
| `system.role.set_permissions` | 配置角色权限 | system.role | GET+PUT /api/system/roles/{id}/permissions |
| `system.agent.view` | 查看代理列表 | system.agent | GET /api/system/agents |
| `system.agent.create` | 新增代理 | system.agent | POST /api/system/agents |
| `system.agent.update` | 编辑代理 | system.agent | PUT /api/system/agents/{id} |
| `system.agent.toggle_status` | 启停代理 | system.agent | PUT /api/system/agents/{id}/status |
| `system.agent.delete` | 删除代理 | system.agent | DELETE /api/system/agents/{id} |
| `system.monitor.view` | 查看监控日志 | system.monitor | GET /api/monitor/** |
| `system.config.platform_manage` | 管理平台级配置 ⚠️**总台专属** | system.config | /api/system/config/platform/** |
| `system.config.tenant_manage` | 管理租户级配置 | system.config | /api/system/config/tenant/** |
| `system.robot.manage` | 管理机器人配置 | system.robot | GET/POST/DELETE /api/system/robots/**、/api/robot-admins/** |
| `system.ip_lock.manage` | 管理IP封锁 ⚠️**总台专属** | system.ip_lock | GET/POST/DELETE /api/security/ip-lock/** |

**代收（pay）**

| 权限码 | 名称 | groupCode | 覆盖接口 |
|---|---|---|---|
| `pay.supplier.view` | 查看代收供应商 | pay.supplier | GET /api/pay/suppliers、/{id} |
| `pay.supplier.create` | 新增代收供应商 | pay.supplier | POST /api/pay/suppliers |
| `pay.supplier.update` | 编辑代收供应商 | pay.supplier | PUT /api/pay/suppliers/{id} |
| `pay.supplier.toggle_status` | 启停代收供应商 | pay.supplier | PUT /api/pay/suppliers/{id}/status |
| `pay.supplier.delete` | 删除代收供应商 | pay.supplier | DELETE /api/pay/suppliers/{id} |
| `pay.supplier.set_secret_key` | 修改代收供应商密钥 | pay.supplier | PUT /api/pay/suppliers/{id}/secret-key |
| `pay.supplier.sync_balance` | 同步代收供应商余额 | pay.supplier | POST /api/pay/suppliers/{id}/sync-balance |
| `pay.channel.view` | 查看代收通道 | pay.channel | GET /api/pay/channels、/{id}、/{id}/products |
| `pay.channel.create` | 新增代收通道 | pay.channel | POST /api/pay/channels |
| `pay.channel.update` | 编辑代收通道/切换优先 | pay.channel | PUT /api/pay/channels/{id}、PUT /{id}/priority |
| `pay.channel.toggle_status` | 启停代收通道 | pay.channel | PUT /api/pay/channels/{id}/status |
| `pay.channel.delete` | 删除代收通道 | pay.channel | DELETE /api/pay/channels/{id} |
| `pay.channel.manage_products` | 管理通道-产品绑定 | pay.channel | POST/DELETE /api/pay/channels/{id}/products/** |
| `pay.product.view` | 查看代收产品 | pay.product | GET /api/pay/products、/{id} |
| `pay.product.create` | 新增代收产品 | pay.product | POST /api/pay/products |
| `pay.product.update` | 编辑代收产品 | pay.product | PUT /api/pay/products/{id} |
| `pay.product.toggle_status` | 启停代收产品 | pay.product | PUT /api/pay/products/{id}/status |
| `pay.product.delete` | 删除代收产品 | pay.product | DELETE /api/pay/products/{id} |
| `pay.merchant.view` | 查看代收商户 | pay.merchant | GET /api/pay/merchants、/{id}、/{id}/rates |
| `pay.merchant.create` | 新增代收商户 | pay.merchant | POST /api/pay/merchants |
| `pay.merchant.update` | 编辑代收商户 | pay.merchant | PUT /api/pay/merchants/{id} |
| `pay.merchant.delete` | 删除代收商户 | pay.merchant | DELETE /api/pay/merchants/{id} |
| `pay.merchant.toggle_status` | 启停代收商户 | pay.merchant | PUT /api/pay/merchants/{id}/status |
| `pay.merchant.adjust_balance` | 代收商户余额调账 | pay.merchant | POST /api/pay/merchants/{id}/adjust-balance |
| `pay.merchant.set_rate` | 配置代收商户费率 | pay.merchant | POST /api/pay/merchants/{id}/rate、DELETE /{id}/rates/{rateId} |
| `pay.order.view` | 查看代收订单/查询可用通道 | pay.order | GET /api/pay/orders、GET /api/pay/orders/{no}/available-channels |
| `pay.order.manage` | 代收下单/补单（收银台） | pay.order | POST /api/pay/cashier |
| `pay.order.forward` | 手动转发代收订单 | pay.order | POST /api/pay/orders/{no}/forward |
| `pay.order.mark_success` | 手动标记代收订单成功 | pay.order | POST /api/pay/orders/{no}/mark-success |
| `pay.order.mark_failed` | 手动标记代收订单失败 | pay.order | POST /api/pay/orders/{no}/mark-failed |
| `pay.order.notify_retry` | 手动重推代收回调 | pay.order | POST /api/pay/orders/{platformOrderNo}/notify-retry |
| `pay.order.op_log` | 查看代收订单操作记录 | pay.order | GET /api/pay/orders/{platformOrderNo}/op-logs |
| `pay.order.export` | 导出代收订单 Excel | pay.order | GET /api/pay/orders/export |

**代付（withdraw）**

| 权限码 | 名称 | groupCode | 覆盖接口 |
|---|---|---|---|
| `withdraw.supplier.view` | 查看代付供应商 | withdraw.supplier | GET /api/withdraw/suppliers、/{id} |
| `withdraw.supplier.create` | 新增代付供应商 | withdraw.supplier | POST /api/withdraw/suppliers |
| `withdraw.supplier.update` | 编辑代付供应商 | withdraw.supplier | PUT /api/withdraw/suppliers/{id} |
| `withdraw.supplier.toggle_status` | 启停代付供应商 | withdraw.supplier | PUT /api/withdraw/suppliers/{id}/status |
| `withdraw.supplier.delete` | 删除代付供应商 | withdraw.supplier | DELETE /api/withdraw/suppliers/{id} |
| `withdraw.supplier.set_secret_key` | 修改代付供应商密钥 | withdraw.supplier | PUT /api/withdraw/suppliers/{id}/secret-key |
| `withdraw.supplier.sync_balance` | 同步代付供应商余额 | withdraw.supplier | POST /api/withdraw/suppliers/{id}/sync-balance |
| `withdraw.channel.view` | 查看代付通道 | withdraw.channel | GET /api/withdraw/channels、/{id}、/{id}/products |
| `withdraw.channel.create` | 新增代付通道 | withdraw.channel | POST /api/withdraw/channels |
| `withdraw.channel.update` | 编辑代付通道/切换优先 | withdraw.channel | PUT /api/withdraw/channels/{id}、PUT /{id}/priority |
| `withdraw.channel.toggle_status` | 启停代付通道 | withdraw.channel | PUT /api/withdraw/channels/{id}/status |
| `withdraw.channel.delete` | 删除代付通道 | withdraw.channel | DELETE /api/withdraw/channels/{id} |
| `withdraw.channel.manage_products` | 管理通道-产品绑定 | withdraw.channel | POST/DELETE /api/withdraw/channels/{id}/products/** |
| `withdraw.product.view` | 查看代付产品 | withdraw.product | GET /api/withdraw/products、/{id} |
| `withdraw.product.create` | 新增代付产品 | withdraw.product | POST /api/withdraw/products |
| `withdraw.product.update` | 编辑代付产品 | withdraw.product | PUT /api/withdraw/products/{id} |
| `withdraw.product.toggle_status` | 启停代付产品 | withdraw.product | PUT /api/withdraw/products/{id}/status |
| `withdraw.product.delete` | 删除代付产品 | withdraw.product | DELETE /api/withdraw/products/{id} |
| `withdraw.merchant.view` | 查看代付商户 | withdraw.merchant | GET /api/withdraw/merchants、/{id}、/{id}/rates |
| `withdraw.merchant.create` | 新增代付商户 | withdraw.merchant | POST /api/withdraw/merchants |
| `withdraw.merchant.update` | 编辑代付商户 | withdraw.merchant | PUT /api/withdraw/merchants/{id} |
| `withdraw.merchant.delete` | 删除代付商户 | withdraw.merchant | DELETE /api/withdraw/merchants/{id} |
| `withdraw.merchant.toggle_status` | 启停代付商户 | withdraw.merchant | PUT /api/withdraw/merchants/{id}/status |
| `withdraw.merchant.adjust_balance` | 代付商户余额调账 | withdraw.merchant | POST /api/withdraw/merchants/{id}/adjust-balance |
| `withdraw.merchant.set_rate` | 配置代付商户费率 | withdraw.merchant | POST /api/withdraw/merchants/{id}/rate、DELETE /{id}/rates/{rateId} |
| `withdraw.order.view` | 查看代付订单/查询可用通道 | withdraw.order | GET /api/withdraw/orders（支持 supplierOrderNo / accountNo / accountName / bankName 等筛选）、GET /api/withdraw/orders/{no}/available-channels |
| `withdraw.order.manage` | 代付下单/补单（收银台） | withdraw.order | POST /api/withdraw/cashier |
| `withdraw.order.forward` | 手动转发代付订单 | withdraw.order | POST /api/withdraw/orders/{no}/forward |
| `withdraw.order.mark_success` | 手动标记代付订单成功 | withdraw.order | POST /api/withdraw/orders/{no}/mark-success |
| `withdraw.order.mark_failed` | 手动标记代付订单失败 | withdraw.order | POST /api/withdraw/orders/{no}/mark-failed |
| `withdraw.order.reverse` | 代付订单冲正（success 状态） | withdraw.order | POST /api/withdraw/orders/{no}/reverse |
| `withdraw.order.split` | 代付订单拆单（forward_failed 或 waiting_callback+无产品） | withdraw.order | POST /api/withdraw/orders/{no}/split |
| `withdraw.order.split_mark_success` | 拆单父单标记成功（所有子单终态后运营手动触发商户通知） | withdraw.order | POST /api/withdraw/orders/{no}/split-mark-success |
| `withdraw.order.split_mark_failed` | 拆单父单标记失败（所有子单终态后运营手动触发商户通知） | withdraw.order | POST /api/withdraw/orders/{no}/split-mark-failed |
| `withdraw.order.notify_retry` | 手动重推代付回调 | withdraw.order | POST /api/withdraw/orders/{platformOrderNo}/notify-retry |
| `withdraw.order.op_log` | 查看代付订单操作记录 | withdraw.order | GET /api/withdraw/orders/{platformOrderNo}/op-logs |
| `withdraw.order.export` | 导出代付订单 Excel | withdraw.order | GET /api/withdraw/orders/export |
| `withdraw.df_admin.view` | 查看代付管理员 | withdraw.df_admin | GET /api/withdraw/df-admins |
| `withdraw.df_admin.create` | 添加代付管理员 | withdraw.df_admin | POST /api/withdraw/df-admins |
| `withdraw.df_admin.delete` | 删除代付管理员 | withdraw.df_admin | DELETE /api/withdraw/df-admins |

**财务与统计**

| 权限码 | 名称 | module | groupCode | 覆盖接口 |
|---|---|---|---|---|
| `analytics.view` | 查看数据统计 | analytics | analytics | GET /api/analytics/** |
| `ledger.view` | 查看账本流水 | finance | ledger | GET /api/ledger/** |
| `ledger.export` | 导出账本流水 Excel | finance | ledger | GET /api/ledger/transactions/export、/api/ledger/adjustments/export、/api/ledger/prepay/export |
| `bill.view` | 查看账单 | finance | bill | GET /api/bills/** |
| `bill.manage` | 生成账单 | finance | bill | POST /api/bills/**/generate |
| `log.view` | 查看API日志 | log | log | GET /api/logs/** |
| `realtime.view` | 查看实时监控 | realtime | realtime | GET /api/realtime/** |
| `finance.usdt_recharge.view` | U充值订单查看 | finance | finance.usdt_recharge | GET /api/usdt-recharge/** |
| `finance.usdt_recharge.manage` | U充值订单管理 | finance | finance.usdt_recharge | POST/PUT /api/usdt-recharge/** |
| `finance.prepay.view` | 预付借款查看 | finance | finance.prepay | GET /api/prepay/orders |
| `finance.prepay.manage` | 预付借款管理 | finance | finance.prepay | POST/PUT /api/prepay/orders/** |
| `finance.channel_report.view` | 通道报表查看 | finance | finance.report | GET /api/finance/reports/channels |
| `finance.channel_report.export` | 通道报表导出 | finance | finance.report | GET /api/finance/reports/channels/export |
| `finance.merchant_report.view` | 商户报表查看 | finance | finance.report | GET /api/finance/reports/merchants |
| `finance.merchant_report.export` | 商户报表导出 | finance | finance.report | GET /api/finance/reports/merchants/export |
| `finance.agent_report.view` | 代理报表查看 | finance | finance.report | GET /api/finance/reports/agents |
| `finance.agent_report.export` | 代理报表导出 | finance | finance.report | GET /api/finance/reports/agents/export |

**商户控制台专属（merchant_user 角色）**

| 权限码 | 名称 | 覆盖接口 |
|---|---|---|
| `merchant.self.view` | 查看商户自身信息 | GET /api/merchant/self |
| `merchant.self.manage` | 修改商户自助字段 | PUT /api/merchant/self/ip-whitelist |
| `merchant.self.secret_key` | 重置开放 API 密钥 | POST /api/merchant/self/secret-key |
| `merchant.order.view` | 查看代收订单 | GET /api/merchant/orders/pay |
| `merchant.order.export` | 导出代收订单 Excel | GET /api/merchant/orders/pay/export |
| `merchant.withdraw.view` | 查看代付订单 | GET /api/merchant/orders/withdraw |
| `merchant.withdraw.export` | 导出代付订单 Excel | GET /api/merchant/orders/withdraw/export |
| `merchant.ledger.view` | 查看资金流水 | GET /api/merchant/ledger |
| `merchant.ledger.export` | 导出资金流水 Excel | GET /api/merchant/ledger/export |
| `merchant.bill.view` | 查看账单（预留） | — |
| `merchant.system.user.view` | 查看子账号列表 | GET /api/merchant/system/users |
| `merchant.system.user.create` | 新增子账号 | POST /api/merchant/system/users |
| `merchant.system.user.toggle_status` | 启停子账号 | PUT /api/merchant/system/users/{id}/status |
| `merchant.system.user.reset_password` | 重置子账号密码 | PUT /api/merchant/system/users/{id}/password |
| `merchant.system.role.view` | 查看子角色列表 | GET /api/merchant/system/roles |
| `merchant.system.role.create` | 新增子角色 | POST /api/merchant/system/roles |
| `merchant.system.role.update` | 编辑子角色 | PUT /api/merchant/system/roles/{id} |
| `merchant.system.role.delete` | 删除子角色 | DELETE /api/merchant/system/roles/{id} |
| `merchant.system.role.set_permissions` | 配置子角色权限 | PUT /api/merchant/system/roles/{id}/permissions |
| `merchant.usdt_recharge.view` | 查看U充值订单 | GET /api/merchant/usdt-recharge |
| `merchant.usdt_recharge.submit` | 提交U充值申请/凭证 | POST/PUT /api/merchant/usdt-recharge/** |
| `merchant.prepay.view` | 查看预付借款 | GET /api/merchant/prepay |
| `merchant.prepay.submit` | 发起预付借款 | POST /api/merchant/prepay |
| `merchant.report.view` | 查看商户报表 | GET /api/merchant/reports |
| `merchant.report.export` | 导出商户报表 Excel | GET /api/merchant/reports/export |

---

## 预付借款 & 还预付款 — 前端对接指南

> 详细字段见 [财务模块 §7.6 / §10 / §10.A](docs/api-finance.md)、[商户门户 §15.9 / §15.9A](docs/api-merchant-portal.md)。

### 概念（务必区分）

| 概念 | 谁发起 | 结果 | 对应接口 |
|---|---|---|---|
| **预付借款** | 商户/租户申请，租户审核 | CNY 余额 **增加**，`prepayUsdt` **增加** | `POST /api/merchant/prepay` 或租户 `POST /api/prepay/orders` |
| **U 充值** | 商户/租户 | CNY 余额 **增加**，`prepayUsdt` 不变 | `/api/merchant/usdt-recharge` 或租户 `POST /api/usdt-recharge`（`purpose=recharge`） |
| **还预付款** | 商户/租户 | `prepayUsdt` **减少**；还 CNY 时余额也减 | 商户 `/api/merchant/usdt-recharge` 或租户 `POST /api/usdt-recharge`（`purpose=repay_prepay`） |

代收 `pay` 与代付 `withdraw` 的 **`prepayUsdt` 各自独立**，不要合并展示或混还。

### 租户后台 — 页面建议

**0. 代建弹窗 — 商户选择（U 充值 / 预付借款共用）**

> **禁止手填商户账号**。`merchantAccount` 须从下拉/搜索选择，取值来自商户 **`account`** 字段（不是 `id`）。  
> 接口定义见 [商户管理 §4.A.0 / §4.B.0](docs/api-merchant.md#4a-代收商户管理apipaymerchants)。

| 表单「商户类型」 | 加载接口 | 权限 |
|---|---|---|
| 代收 `pay` | `GET /api/pay/merchants/options` | 登录即可（`@RequireRoles("*")`） |
| 代付 `withdraw` | `GET /api/withdraw/merchants/options` | 同上 |

- **展示建议**：`account` + `merchantName`（可选展示 `prepayUsdt`、`balance`；**还预付款**场景务必展示当前 `prepayUsdt` 欠款）。
- **提交字段**：选中项的 `account` → 请求体 `merchantAccount`；`merchantType` 与表单所选一致。
- **切换类型**：用户改选「代收/代付」时**重新拉取**对应 `options`，并清空已选商户。
- **商户很多时**：用分页搜索代替全量 `options`：
  - `GET /api/pay/merchants?account=关键词&pageSize=20`（需 `pay.merchant.view`）
  - `GET /api/withdraw/merchants?account=关键词&pageSize=20`（需 `withdraw.merchant.view`）

`options` 仅返回 **status=1（启用）** 的本租户商户；代建 U 充值 / 预付借款弹窗均适用。

**1. 账单记录 · 预付记录（已有菜单）**

建议 **两个 Tab**：

| Tab | 数据源 | 用途 |
|---|---|---|
| 借款申请 | `GET /api/prepay/orders` | 审核商户借款（单号 `PP*`） |
| 流水明细 | `GET /api/ledger/prepay` | 已入账的 `prepay_borrow` / `prepay_repay` 流水 |

借款申请行按钮（按 `status`）：

| status | 按钮 |
|---|---|
| `pending_rate` | 设置汇率、取消 |
| `pending_confirm` | 确认放款、取消 |
| `completed` / `cancelled` | 只读 |

设置汇率弹窗：`PUT /api/prepay/orders/{no}/set-rate`，body `{ "usdtBaseRate": "7.10" }`。  
确认放款：`PUT /api/prepay/orders/{no}/confirm`（无 body）。

**2. U 充值列表（已有菜单）**

列表增加列/筛选项：`purpose`（充值 / 还预付款）、`repayMethod`（还 U / 还 CNY）。

**还 U 还预付款不出现「设置汇率」**（商户提交或租户代建后已是 `pending_transfer`）。还 CNY 仍须设汇率。

设汇率后下一状态因类型而异（见下表）；**还 CNY 不要展示「完成转账」**。

| purpose | repayMethod | 商户提交后 status | 租户操作 |
|---|---|---|---|
| `recharge` | — | `pending_rate` | 设置汇率 → 可代点「完成转账」→ 确认上分 |
| `repay_prepay` | `usdt` | `pending_transfer` | **无设汇率**；可代点「完成转账」→ 确认还款 |
| `repay_prepay` | `cny` | `pending_rate` | 设置汇率 → 直接「确认还款」 |

确认接口统一：`PUT /api/usdt-recharge/{no}/confirm`（还 U 只减欠款，还 CNY 扣余额+欠款）。

**3. 商户列表/详情**

`GET /api/pay/merchants`、`GET /api/withdraw/merchants` 响应含 `prepayUsdt`，列表建议加一列「USDT 欠款」。

### 商户门户 — 页面建议

**1. 首页 / 账户**

`GET /api/merchant/self` → 展示 `payBalance`、`payPrepayUsdt`（及代付侧同名字段）。  
欠款 > 0 时引导「还预付款」入口。

**2. U 充值页 — 提交表单**

增加 **业务类型** 单选：

- **充值**（默认）：不传 `purpose` 或 `purpose=recharge`
- **还预付款**：`purpose=repay_prepay`，并选 **还 U** / **还 CNY**（`repayMethod`）
- **还预付款时不要展示「填写方式」**（与 `repayMethod` 重复）：还 U 只显示 `usdtAmount` 输入框；还 CNY 只显示 `cnyAmount`（标签建议「还款金额 CNY」）
- **充值**才保留「USDT 数量 / 期望上分 CNY」二选一

```json
// 还 U
{ "merchantType":"pay", "usdtAmount":"50", "purpose":"repay_prepay", "repayMethod":"usdt" }
// 还 CNY
// 还 CNY（填还款人民币，设汇率后金额不变）
{ "merchantType":"pay", "cnyAmount":"13800", "purpose":"repay_prepay", "repayMethod":"cny" }
```

列表行按钮逻辑：

| purpose | repayMethod | status | 商户按钮 |
|---|---|---|---|
| `recharge` | — | `pending_transfer` | 完成转账 |
| `repay_prepay` | `usdt` | `pending_transfer` | 完成转账 |
| `repay_prepay` | `cny` | `pending_rate` | 无（等租户设汇率并确认） |

还 CNY 提交前前端应校验：`cnyAmount` ≤ 对应侧 `payBalance`/`withdrawBalance`（后端确认时仍会强校验）。**`pending_rate` 时列表勿展示 USDT 列**（接口 `usdtAmount` 为 null）；还 U 未设汇率时勿展示 CNY/汇率列。

**3. 预付借款页（新菜单，需 `merchant.prepay.*`）**

- 列表：`GET /api/merchant/prepay`
- 申请：`POST /api/merchant/prepay`（`merchantType` + `usdtAmount` 或 `cnyAmount`）
- 提交后仅 `pending_rate`，商户无后续操作直至租户确认

可与「预付记录」合并：上方申请按钮，下方历史列表；流水可选 `GET /api/merchant/ledger?bizType=prepay_borrow`。

### 权限与菜单对照

| 端 | 菜单 | 所需权限 |
|---|---|---|
| 租户 | 预付记录 · 借款申请 | `finance.prepay.view` / `manage` |
| 租户 | 预付记录 · 流水 | `ledger.view`（已有） |
| 租户 | U 充值 | `finance.usdt_recharge.*` |
| 商户 | U 充值 / 还预付款 | `merchant.usdt_recharge.*` |
| 商户 | 预付借款 | `merchant.prepay.*` |

### 部署

线上需执行 `db/migration-merchant-prepay.sql`（含新权限种子；已有租户 admin 会自动授权 `finance.prepay.*`）。
