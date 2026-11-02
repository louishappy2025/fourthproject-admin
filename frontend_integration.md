# FourSide 前端对接 API 文档

> **Base URL**: `http://localhost:8080`  
> **认证方式**: JWT Bearer Token  
> **请求 Header**: `Authorization: Bearer <token>`  
> **租户识别与登录头**：前端在渲染登录页前，先调用 `GET /api/public/tenant-info?domain=<location.hostname>` 获取当前域名对应的租户信息（`systemName` 用于显示系统名称，`tenantCode` 用于登录时 `X-Tenant-Code` 头）。登录接口 `POST /api/auth/login` 须带 `X-Tenant-Code: <tenantCode>` 头定位租户（用户名仅「租户内唯一」）。**平台超级管理员走主域名、不调 tenant-info 接口、不带此头**（后端按 `tenant_id IS NULL` 定位）。仅登录接口需要此头，登录后凭 JWT 通行。详情见 [§1.1c 域名识别租户](docs/api-overview.md#11c-登录前根据域名识别租户公开接口)。  
> **时区**: 所有日期时间字段均为 **东八区（Asia/Shanghai）**，ISO-8601 格式（如 `"2026-03-20T15:30:00"`）  
> **时间范围查询约定**：所有列表接口均使用**闭区间** `startAt <= 时间字段 <= endAt`。`endAt` 建议传到毫秒级末尾（如 `T23:59:59.999`）。  
> **分页响应通用结构**: `{ "pageNumber": 1, "pageSize": 20, "totalRow": 100, "records": [...] }`  
> **注意**: 所有接口的入参和出参均使用 DTO，不直接暴露数据库实体类字段。  
> **认证失败**: 返回 `401`，`message` 为中文提示，前端应清除 Token 并跳转登录页。  
> **权限不足**: 返回 `403`，前端应主动刷新 `GET /api/auth/me` 以同步最新权限状态。

## 全局交互约定

### UI 文案约定 — 禁止暴露平台架构

> ⚠️ **强制规则，前端开发者必读**

本平台以多系统方式运营，每套系统独立域名部署，**运营人员不应感知到"租户"概念**；商户也**不应感知到平台将请求转发给了上游支付方**。

**禁止在任何面向运营或商户的 UI 元素（标签、提示、错误消息、表格列头）中出现以下字眼：**

| 禁止词 | 禁止范围 | 替代写法 |
|---|---|---|
| 租户 | 运营后台（含报错、标签、列头） | 系统 / 账号 / 当前系统 |
| 三方 / 上游支付 | 商户可见页面与 API 文档 | 平台 / 支付平台 |
| 供应商 / 通道 / 选路 / 转发 | 商户可见页面与 API 文档 | （直接省略，不对外说明） |

> **注意**：`X-Tenant-Code`、`tenantCode`、`tenantId` 等是后端内部接口参数，前端可正常使用，但**禁止将这些字段的含义直接展示给运营或商户**（例如不能在页面上显示「租户 ID：xxx」）。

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

### 账本流水列表 — 变动金额展示

全量流水 `GET /api/ledger/transactions`、预付流水 `GET /api/ledger/prepay`、商户流水 `GET /api/merchant/ledger` 均只记录 **CNY 余额**变动。

直接绑定 `amountBefore` / `amountChange` / `amountAfter`，加 `¥` 前缀，2 位小数。

> **注意**：还预付·还 U（`bizType=prepay_repay`，`repayMethod=usdt`）**不产生账本流水记录**（CNY 余额不变）。USDT 欠款的前后变动值请从预付记录列表（`GET /api/prepay/orders` / `GET /api/merchant/prepay`）的 `prepayUsdtBefore` / `prepayUsdtAfter` 字段获取。

### 订单操作按钮 — 必须传 `expectedStatus` 防止旧页面误操作

代收 / 代付订单所有写操作（转发、标记成功/失败、调额、驳回、补偿退款、冲正、拆单）均支持 URL 查询参数
`expectedStatus`，值为**页面上该订单当前显示的 `status`**。后端发现数据库最新状态与之不一致时直接 409 拒绝。
前端收到 409 后应弹出 `message` 并**刷新该订单**，按最新状态重新渲染按钮。详见
[api-order.md 3.0](docs/api-order.md#30-订单写操作并发保护所有订单操作按钮通用)。

| HTTP | message | 场景 |
|---|---|---|
| 409 | `该订单正在被其他人操作，请稍后刷新页面查看最新状态` | 别人正在操作同一订单（如转发调三方中） |
| 409 | `订单状态已变更为「xx」，请刷新页面查看最新状态后再操作` | `expectedStatus` 与最新状态不一致 |
| 409 | `并发冲突：订单状态已被其他操作修改，请刷新页面查看最新状态后重试` | 数据库层兜底检测到并发修改 |
| 409 | `三方出款请求已提交成功，但订单状态更新失败，请勿重复转发。请联系管理员核实出款结果后处理。` | 代付 `forward` 专属：三方已受理但本地状态未更新，页面仍可能显示转发按钮。**必须醒目弹窗、禁止自动重试**，详见 [api-order.md 3.11](docs/api-order.md#311-手动转发代付订单) |
| 503 | `订单锁定服务暂不可用，请稍后重试` | Redis 不可用 |
| 400 | `订单刚刚转发至三方，为防止误操作请等待 5 分钟后再强制标记失败…` | `mark-failed` 专属：转发后 5 分钟内 `waiting_callback` 状态不允许强制失败，等待三方响应或 5 分钟后重试 |

---

## 子文档导航

| 文档 | 内容 |
|------|------|
| [全局约定与权限体系](docs/api-overview.md) | 认证、多租户路由、RBAC 权限码、越权防护、费用模型、枚举规范、错误码、架构说明 |
| [订单管理](docs/api-order.md) | 收银台下单（代收/代付）、订单列表详情（含三方单号/账号/收款人/银行名称筛选）、手动转发/标记成功/失败、手动重推回调；收银台撮合（§7）：商户收银台 API、公开 H5 接口、运营审核通过/驳回；**H5 收银台页面开发规范（§7.7）** |
| [代付超时与自动撤单](docs/withdraw-order-timeout-and-cancel.md) | 代付等待回调阶段的 Redis 延迟队列：超时提醒、自动撤单（按状态分支）、与代收过期的差异 |
| [商户管理](docs/api-merchant.md) | 代收商户、代付商户的 CRUD、费率配置、余额调账 |
| [供应链管理](docs/api-supply-chain.md) | 代收/代付供应商、通道、产品及代付管理员 |
| [财务与统计](docs/api-finance.md) | 账单、账本流水、数据分析（实时统计 §8）、代收每日日报（平台/商户/通道/产品/代理/商户-产品 §8.A）、实时监控、U充值、预付、报表 |
| [系统与配置](docs/api-system.md) | 系统管理（角色/用户/代理）、配置中心、机器人、安全、监控日志 |
| [总台管理](docs/api-platform.md) | 租户管理（仅超级管理员） |
| [商户控制台](docs/api-merchant-portal.md) | `merchant_user` 角色专用接口（自助查看订单、流水、账户设置） |
| [代理控制台](docs/api-agent-portal.md) | 代理专用接口（统一登录入口，`userType=agent_user` 路由 / 名下商户 / 账本 / 统计） |

---

## H5 收银台页面

> 收银台 H5 页面**可以放在管理后台同一个前端项目里**，只需新增公开路由 `/cashier/:token` 即可，无需单独部署。

### 什么是 H5 收银台？

当商户调用 `POST /open/pay/createOrder`（`payMode=cashier`）下单时，平台在响应 `data.payData` 中返回收银台链接：

```
https://{cashier.base_url}/cashier/{token}
```

这个链接由商户引导付款用户打开（浏览器直接访问 / WebView 加载）。用户在该页面完成支付，包括：
1. 填写真实姓名（若 GET 返回 `knownRealName`，可确认历史姓名后直接提交）
2. 系统撮合：展示收款银行卡信息，用户线下转账后上传凭证
3. 或转三方：以 iframe 展示第三方支付页面

### 接入方式

**方式 A（推荐）：与管理后台同一项目**

在现有前端项目里添加公开路由 `/cashier/:token`，该路由无需鉴权（不挂 JWT 守卫）。将 `cashier.base_url` 配置为管理后台的域名根路径（如 `https://admin.huixinpay.com`）即可，收银台链接格式为 `https://admin.huixinpay.com/cashier/{token}`。

**方式 B：单独前端项目**

如果希望付款链接的域名与管理后台不同（如 `pay.huixinpay.com` 对外更美观），可单独部署一个只有 `/cashier/:token` 路由的轻量项目，并将 `cashier.base_url` 配置为该域名。

> 两种方式仅影响收银台链接的域名显示，后端接口和逻辑完全一致。

### 开发要点

| 项目 | 说明 |
|------|------|
| **路由** | `/cashier/:token`，无需 JWT，不挂鉴权守卫 |
| **接口** | `/api/public/cashier/{token}` 系列（后端已豁免鉴权） |
| **移动端适配** | 必须适配手机浏览器（`viewport` meta、大字号展示卡号金额） |

- **状态驱动**：通过 `GET /api/public/cashier/{token}` 返回的 `phase` 字段控制 UI，详见 [§7.7 H5 页面开发规范](docs/api-order.md#77-h5-收银台页面开发规范)
- **无本地状态**：页面刷新后用 token 重新 GET 即可恢复，不需要 sessionStorage/localStorage
- **轮询**：`matched` 倒计时归零后每 3 秒；`pending_review` / `processing` 分别为 5 秒 / 3 秒；其余阶段等用户操作
- **文件上传**：`POST /{token}/proof`，`multipart/form-data`，字段名 `file`，支持 jpg/png/webp，≤5MB
- **取消支付**：`matched` 阶段可 `DELETE /{token}`，成功后 `phase=cancelled`
- **iframe 支付**：`phase=iframe` 时将 `payUrl` 嵌入全屏 iframe

**完整规范见 [docs/api-order.md §7.7](docs/api-order.md#77-h5-收银台页面开发规范)**

---

## 快速索引：权限码

> 租户可授权权限共 **122 条**（`TENANT_ADMIN_GRANTABLE`），另有 2 条总台专属和 **11 条**商户门户专属。完整说明见 [全局约定与权限体系](docs/api-overview.md)。

**系统管理（system）**

| 权限码 | 名称 | groupCode | 覆盖接口 |
|---|---|---|---|
| `system.user.view` | 查看管理员列表 | system.user | GET /api/system/users |
| `system.user.create` | 新增管理员 | system.user | POST /api/system/users |
| `system.user.toggle_status` | 启停管理员 | system.user | PUT /api/system/users/{id}/status |
| `system.user.reset_password` | 重置管理员密码 | system.user | PUT /api/system/users/{id}/reset-password |
| `system.user.reset_google` | 重置谷歌验证 | system.user | DELETE /api/system/users/{id}/google |
| `system.user.delete` | 删除管理员 | system.user | DELETE /api/system/users/{id} |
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
| `system.robot.manage` | 机器人命令权限 | system.robot | GET/POST/DELETE /api/system/robots/**、/api/bot/user-commands/** |
| `system.merchant_group.view` | 查看商户分组 | system.merchant_group | GET /api/system/merchant-groups |
| `system.merchant_group.create` | 新增商户分组 | system.merchant_group | POST /api/system/merchant-groups |
| `system.merchant_group.update` | 编辑分组/绑解通道 | system.merchant_group | PUT /api/system/merchant-groups/{id}、/batch-bind、/batch-unbind |
| `system.merchant_group.delete` | 删除商户分组 | system.merchant_group | DELETE /api/system/merchant-groups/{id} |
| `system.ip_lock.manage` | 管理IP封锁 ⚠️**总台专属** | system.ip_lock | GET/POST/DELETE /api/security/ip-lock/** |

**代收（pay）**

> **代收供应商 `callbackType` 下拉**：调用 `GET /api/pay/suppliers/callback-types`（无需权限）动态获取，无需前端硬编码。
> 其中 `mock_pay`（**模拟代收**）为测试专用通道，下单后自动延迟回调，**仅供测试环境使用**，
> 生产环境请勿将真实商户路由到此通道。配置方法见 [供应链文档 · 模拟代收通道](docs/api-supply-chain.md#附录模拟代收通道测试用)。
> 搭建测试通道所需权限与真实通道相同（`pay.supplier.create` + `pay.channel.create` + `pay.channel.manage_products`），无需额外权限。

| 权限码 | 名称 | groupCode | 覆盖接口 |
|---|---|---|---|
| `pay.supplier.view` | 查看代收供应商 | pay.supplier | GET /api/pay/suppliers、/{id}、`/callback-types`（callbackType 下拉，无需权限） |
| `pay.supplier.create` | 新增代收供应商 | pay.supplier | POST /api/pay/suppliers |
| `pay.supplier.update` | 编辑代收供应商 | pay.supplier | PUT /api/pay/suppliers/{id} |
| `pay.supplier.toggle_status` | 启停代收供应商 | pay.supplier | PUT /api/pay/suppliers/{id}/status |
| `pay.supplier.delete` | 删除代收供应商 | pay.supplier | DELETE /api/pay/suppliers/{id} |
| `pay.supplier.set_secret_key` | 修改代收供应商密钥 | pay.supplier | PUT /api/pay/suppliers/{id}/secret-key |
| `pay.supplier.sync_balance` | 同步代收供应商余额 | pay.supplier | POST /api/pay/suppliers/{id}/sync-balance |
| `pay.supplier.adjust_balance` | 调整代收供应商余额 | pay.supplier | POST /api/pay/suppliers/{id}/adjust-balance |
| `pay.supplier.settle` | 代收供应商结算报告 | pay.supplier | POST /api/pay/suppliers/{id}/settle、POST /api/pay/suppliers/settle-all |
| `pay.supplier.set_settle_time` | 设置代收供应商自动结算时间 | pay.supplier | PUT /api/pay/suppliers/{id}/settle-config、PUT /api/pay/suppliers/auto-settle-config |
| `pay.supplier.export` | 导出代收供应商 Excel | pay.supplier | GET /api/pay/suppliers/export |
| `pay.channel.view` | 查看代收通道 | pay.channel | GET /api/pay/channels、/{id}、/{id}/products |
| `pay.channel.create` | 新增代收通道 | pay.channel | POST /api/pay/channels |
| `pay.channel.update` | 编辑代收通道/切换优先 | pay.channel | PUT /api/pay/channels/{id}、PUT /{id}/priority |
| `pay.channel.toggle_status` | 启停代收通道 | pay.channel | PUT /api/pay/channels/{id}/status |
| `pay.channel.delete` | 删除代收通道 | pay.channel | DELETE /api/pay/channels/{id} |
| `pay.channel.manage_products` | 管理通道-产品绑定 | pay.channel | POST/DELETE /api/pay/channels/{id}/products/** |
| `pay.channel.test` | 代收通道拉单测试 | pay.channel | POST /api/pay/channels/{id}/test-order |
| `pay.channel.close_all` | 关闭全部代收通道 | pay.channel | PUT /api/pay/channels/close-all |
| `pay.channel.reopen_recent` | 打开最近启用通道 | pay.channel | PUT /api/pay/channels/reopen-recent |
| `pay.channel.set_auto_cut` | 通道自动日切设置 | pay.channel | GET/PUT /api/pay/channels/auto-cut-config |
| `pay.product.view` | 查看代收产品 | pay.product | GET /api/pay/products、/{id} |
| `pay.product.create` | 新增代收产品 | pay.product | POST /api/pay/products |
| `pay.product.update` | 编辑代收产品 | pay.product | PUT /api/pay/products/{id} |
| `pay.product.toggle_status` | 启停代收产品 | pay.product | PUT /api/pay/products/{id}/status |
| `pay.product.delete` | 删除代收产品 | pay.product | DELETE /api/pay/products/{id} |
| `pay.merchant.view` | 查看代收商户 | pay.merchant | GET /api/pay/merchants、/{id}、/{id}/rates、/{id}/channels |
| `pay.merchant.create` | 新增代收商户 | pay.merchant | POST /api/pay/merchants |
| `pay.merchant.update` | 编辑代收商户 | pay.merchant | PUT /api/pay/merchants/{id} |
| `pay.merchant.delete` | 删除代收商户 | pay.merchant | DELETE /api/pay/merchants/{id} |
| `pay.merchant.toggle_status` | 启停代收商户 | pay.merchant | PUT /api/pay/merchants/{id}/status |
| `pay.merchant.adjust_balance` | 代收商户余额调账 | pay.merchant | POST /api/pay/merchants/{id}/adjust-balance |
| `pay.merchant.settle` | 代收商户结算报告 | pay.merchant | POST /api/pay/merchants/{id}/settle、POST /api/pay/merchants/settle-all |
| `pay.merchant.set_settle_time` | 设置代收商户自动结算时间 | pay.merchant | PUT /api/pay/merchants/{id}/settle-config、PUT /api/pay/merchants/auto-settle-config |
| `pay.merchant.set_rate` | 配置代收商户产品费率 | pay.merchant | POST /api/pay/merchants/{id}/rate、DELETE /{id}/rates/{rateId}、POST /{id}/rates/bind（批量绑定）、POST /{id}/rates/unbind（批量解绑） |
| `pay.merchant.set_channel` | 配置代收商户-通道绑定 | pay.merchant | POST /api/pay/merchants/{id}/channels/batch、POST /api/pay/merchants/{id}/channels/unbind、DELETE /api/pay/merchants/{id}/channels/{channelId}、POST /api/pay/merchants/{id}/channels/import-from-group（请求体 `groupIds` 可一次从多个商户分组导入，已有通道跳过） |
| `pay.merchant.view_api_info` | 查看代收商户对接信息 | pay.merchant | GET /api/pay/merchants/{id}/api-info |
| `pay.merchant.export` | 导出代收商户 Excel | pay.merchant | GET /api/pay/merchants/export |
| `pay.order.view` | 查看代收订单/查询可用通道 | pay.order | GET /api/pay/orders、GET /api/pay/cashier-orders、GET /api/pay/orders/{no}/available-channels |
| `pay.order.manage` | 代收下单/补单（收银台） | pay.order | POST /api/pay/cashier |
| `pay.order.forward` | 手动转发代收订单 | pay.order | POST /api/pay/orders/{no}/forward |
| `pay.order.mark_success` | 手动标记代收订单成功 | pay.order | POST /api/pay/orders/{no}/mark-success |
| `pay.order.mark_failed` | 手动标记代收订单失败 | pay.order | POST /api/pay/orders/{no}/mark-failed |
| `pay.order.adjust_amount` | 代收订单调额入账 | pay.order | POST /api/pay/orders/{no}/adjust-amount |
| `pay.order.notify_retry` | 手动重推代收回调 | pay.order | POST /api/pay/orders/{platformOrderNo}/notify-retry |
| `pay.order.op_log` | 查看代收订单操作记录 | pay.order | GET /api/pay/orders/{platformOrderNo}/op-logs |
| `pay.order.export` | 导出代收订单 Excel | pay.order | GET /api/pay/orders/export |
| `pay.order.reverse` | 代收订单冲正 | pay.order | POST /api/pay/orders/{no}/reverse（仅 success 状态） |
| `pay.order.match_review` | 审核收银台支付凭证 | pay.order | POST /api/pay/orders/{no}/match-approve、match-reject |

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
| `withdraw.merchant.set_rate` | 配置代付商户产品费率 | withdraw.merchant | POST /api/withdraw/merchants/{id}/rate、DELETE /{id}/rates/{rateId} |
| `withdraw.merchant.set_channel` | 配置代付商户产品通道优先绑定 | withdraw.merchant | POST /api/withdraw/merchants/{id}/products/{productId}/channels、POST /{id}/products/{productId}/channels/import-from-group（请求体 `groupIds` 可一次从多个商户分组导入，已有通道跳过）、DELETE /{id}/products/{productId}/channels/{channelId} |
| `withdraw.merchant.view_api_info` | 查看代付商户对接信息 | withdraw.merchant | GET /api/withdraw/merchants/{id}/api-info（含密钥，需独立授权） |
| `withdraw.order.view` | 查看代付订单/查询可用通道 | withdraw.order | GET /api/withdraw/orders（支持 supplierOrderNo / accountNo / accountName / bankName 等筛选）、GET /api/withdraw/orders/{no}/available-channels |
| `withdraw.order.manage` | 代付下单/补单（收银台） | withdraw.order | POST /api/withdraw/cashier |
| `withdraw.order.forward` | 手动转发代付订单 | withdraw.order | POST /api/withdraw/orders/{no}/forward |
| `withdraw.order.mark_success` | 手动标记代付订单成功 | withdraw.order | POST /api/withdraw/orders/{no}/mark-success |
| `withdraw.order.mark_failed` | 手动标记代付订单失败 | withdraw.order | POST /api/withdraw/orders/{no}/mark-failed |
| `withdraw.order.reject` | 驳回代付订单（转发前） | withdraw.order | POST /api/withdraw/orders/{no}/reject |
| `withdraw.order.reverse` | 代付订单冲正（success 状态） | withdraw.order | POST /api/withdraw/orders/{no}/reverse |
| `withdraw.order.compensate_refund` | 代付补偿退款（修复重启脏数据，操作前须核实账本无退款记录） | withdraw.order | POST /api/withdraw/orders/{no}/compensate-refund |
| `withdraw.order.split` | 代付订单拆单（forward_failed 或 waiting_callback+无产品） | withdraw.order | POST /api/withdraw/orders/{no}/split |
| `withdraw.order.split_mark_success` | 拆单父单标记成功（所有子单终态后运营手动触发商户通知） | withdraw.order | POST /api/withdraw/orders/{no}/split-mark-success |
| `withdraw.order.split_mark_failed` | 拆单父单标记失败（所有子单终态后运营手动触发商户通知） | withdraw.order | POST /api/withdraw/orders/{no}/split-mark-failed |
| `withdraw.order.notify_retry` | 手动重推代付回调 | withdraw.order | POST /api/withdraw/orders/{platformOrderNo}/notify-retry |
| `withdraw.order.op_log` | 查看代付订单操作记录 | withdraw.order | GET /api/withdraw/orders/{platformOrderNo}/op-logs |
| `withdraw.order.urge_reject` | 催驳回（机器人向通道群发三方单号 驳回） | withdraw.order | POST /api/withdraw/orders/{platformOrderNo}/urge-reject |
| `withdraw.order.urge_urgent` | 催加急（机器人向通道群发平台单号 加急） | withdraw.order | POST /api/withdraw/orders/{platformOrderNo}/urge-urgent |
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
| `finance.prepay.export` | 预付记录导出 | finance | finance.prepay | GET /api/prepay/orders/export |
| `finance.supplier_prepay.view` | 供应商预付查看 | finance | finance.supplier_prepay | GET /api/prepay/supplier-orders |
| `finance.supplier_prepay.manage` | 供应商预付管理 | finance | finance.supplier_prepay | POST/PUT /api/prepay/supplier-orders/** |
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
| `merchant.withdraw.submit` | 手动提交代付订单 | POST /api/merchant/withdraw/submit |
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

> 详细字段见 [财务模块 §10.A 预付记录](docs/api-finance.md)、[商户门户 §15.9A](docs/api-merchant-portal.md)。

### 概念（务必区分）

| 概念 | 谁发起 | 结果 | 对应接口 |
|---|---|---|---|
| **预付借款** | 商户/租户申请，租户审核放款 | CNY 余额 **增加**，`prepayUsdt` **增加** | `POST /api/merchant/prepay` 或租户 `POST /api/prepay/orders` |
| **U 充值** | 商户/租户 | CNY 余额 **增加**，`prepayUsdt` 不变 | `/api/merchant/usdt-recharge` 或租户 `POST /api/usdt-recharge` |
| **还预付·还U** | 商户/租户，还 USDT 转账 | `prepayUsdt` **减少**，CNY 余额不变（不记账本） | `POST /api/merchant/prepay/repay`（`repayMethod=usdt`）或租户 `POST /api/prepay/orders/repay` |
| **还预付·还CNY** | 商户/租户，从余额扣款 | `prepayUsdt` **减少**，CNY 余额 **减少**（记账本） | `POST /api/merchant/prepay/repay`（`repayMethod=cny`）或租户 `POST /api/prepay/orders/repay` |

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
| 预付记录 | `GET /api/prepay/orders` | 审核商户借款和还预付（单号 `PP*`），可按 `orderType` 切换借款/还预付 |
| 流水明细 | `GET /api/ledger/prepay` | 已入账的 `prepay_borrow`（借款上分）/ `prepay_repay`（还CNY扣款）流水 |

预付记录行按钮（按 `order_type` + `status`）：

| `order_type` | status | 按钮 |
|---|---|---|
| `borrow` | `pending_rate` | 设置汇率、取消 |
| `borrow` | `pending_confirm` | 确认放款、取消 |
| `repay` | `pending_transfer` | 完成转账（还U专用）、取消 |
| `repay` | `pending_confirm` | 确认还款、取消 |
| 任意 | `completed` / `cancelled` | 只读 |

**1.B 供应商预付记录（新菜单，权限 `finance.supplier_prepay.*`）**

> 记录平台向代收/代付供应商的预付款和还款，由 Bot 自动写入或后台手动录入。

| Tab | 数据源 | 用途 |
|---|---|---|
| 供应商预付 | `GET /api/prepay/supplier-orders` | 查看 Bot 下发/后台录入的供应商预付记录（单号 `SP*`） |

字段说明：
- `createdBy=bot`：Bot 群 `+xxx`/`-xxx` 命令自动写入，`operatorUsername` 为操作人 Telegram 账号
- `createdBy=tenant`：后台手动录入
- 有 `usdtAmount` + `effectiveRate` 时表示有汇率换算（如 `+1500*6.77`）
- 仅 `completed` 可取消，**取消不回滚余额**（纯审计记录）

**2. U 充值列表（已有菜单）**

U 充值**仅用于充值上分**，无需 `purpose` 筛选列。状态流：设汇率 → 等转账 → 确认上分。

**3. 商户列表/详情**

`GET /api/pay/merchants`、`GET /api/withdraw/merchants` 响应含 `prepayUsdt`，列表建议加一列「USDT 欠款」。

代付商户列表/详情还返回 `manualSubmitEnabled`（1=允许 0=禁止），表示该商户是否允许租户后台手动提交代付订单。前端在代付商户管理页可将此开关与 `orderEnabled`、`realtimeEnabled` 并排展示，通过 `PUT /api/withdraw/merchants/{id}/status` 更新。

### 商户门户 — 页面建议

**1. 首页 / 账户**

`GET /api/merchant/self` → 展示 `payBalance`、`payPrepayUsdt`（及代付侧同名字段）、`payPrepayRemaining`（剩余预付，仅代收侧）。  
欠款 > 0 时引导「还预付款」入口。

**2. U 充值页 — 提交表单**

U 充值**仅支持充值上分**，不再有还预付款选项（已迁移至预付记录模块）。

```json
{ "merchantType": "pay", "usdtAmount": "100" }
```

**3. 预付记录页（需 `merchant.prepay.*`）**

合并借款和还预付为同一菜单，通过 `orderType` 切换：

- **发起预付**：`POST /api/merchant/prepay`（选 `merchantType`，填 `usdtAmount` 或 `cnyAmount`）  
- **还预付**：`POST /api/merchant/prepay/repay`（选 `merchantType` + `repayMethod`，填对应金额）

**还 U** 提交后状态为 `pending_transfer`，须 `PUT .../submit-transfer` 上传凭证。  
**还 CNY** 提交后为 `pending_rate`，等租户设汇率后确认。

```json
// 还 U
{ "merchantType": "pay", "repayMethod": "usdt", "usdtAmount": "50" }
// 还 CNY
{ "merchantType": "pay", "repayMethod": "cny", "cnyAmount": "355.00" }
```

列表行按钮逻辑（按 `order_type` + `status`）：

| `order_type` | status | 商户按钮 |
|---|---|---|
| `borrow` | `pending_rate` / `pending_confirm` | 无（等租户操作） |
| `repay`（还U） | `pending_transfer` | 完成转账 |
| `repay`（还CNY） | `pending_rate` | 无（等租户设汇率） |
| 任意 | `pending_confirm` | 无 |

还 CNY 提交前前端应校验：`cnyAmount` ≤ 对应侧 `payBalance`/`withdrawBalance`。

### 权限与菜单对照

| 端 | 菜单 | 所需权限 |
|---|---|---|
| 租户 | 预付记录（借款+还预付） | `finance.prepay.view` / `manage` |
| 租户 | 预付流水 | `ledger.view`（已有） |
| 租户 | U 充值 | `finance.usdt_recharge.*` |
| 商户 | U 充值 | `merchant.usdt_recharge.*` |
| 商户 | 预付记录（借款+还预付） | `merchant.prepay.*` |

### 部署

线上需按顺序执行以下迁移脚本：
1. `db/migration-merchant-prepay.sql`（含新权限种子；已有租户 admin 会自动授权 `finance.prepay.*`）
2. `db/migration-prepay-repay.sql`（`merchant_prepay_order` 添加 `order_type`、`repay_method`、`prepay_usdt_before`、`prepay_usdt_after` 字段，`usdt_amount` 改为可空）
