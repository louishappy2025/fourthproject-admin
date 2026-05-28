> [← 返回总览](../frontend_integration.md)

# 全局约定、认证与权限体系

> **Base URL**: `http://localhost:8080`  
> **认证方式**: JWT Bearer Token  
> **请求 Header**: `Authorization: Bearer <token>`  
> **时区**: 所有日期时间字段均为 **东八区（Asia/Shanghai）**，ISO-8601 格式（如 `"2026-03-20T15:30:00"`）  
> **时间范围查询约定**：所有列表接口均使用**闭区间** `startAt <= 时间字段 <= endAt`。`endAt` 建议传到毫秒级末尾（如 `T23:59:59.999`），以覆盖该秒内所有毫秒精度记录。例：查"今日"范围应传 `startAt=2026-04-28T00:00:00&endAt=2026-04-28T23:59:59.999`。  
> **分页响应通用结构**:
> ```json
> { "pageNumber": 1, "pageSize": 20, "totalRow": 100, "records": [...] }
> ```
> **注意**: 所有接口的入参和出参均使用 DTO，不直接暴露数据库实体类字段。

### 多租户（平台级）

- JWT 载荷含 **`tid`（租户 ID）**；登录成功响应中的 **`tenantId`** 与之对应。**超级管理员**账号在库中 `admin_user.tenant_id` 为空，登录后 **`tenantId` 为 `null`**，JWT 中无 `tid`。
- **租户内后台用户**（如 `admin`、`finance` 等，且绑定具体租户）：所有业务列表/详情由后端 **按 JWT 租户自动过滤**，请求中 **无需、也不应** 手动传 `tenantId` 来切换租户。
- **超级管理员**：可读 **跨租户** 业务列表与汇总（列表/详情不按租户过滤）；对 **租户业务数据**（商户、产品、通道、供应商、代理、订单、费率、系统配置等）的 **新增/修改/删除** 返回 **403**，须用 **对应租户的管理员账号** 操作。可使用 **`/api/platform/tenants`** 管理租户实体。
- **平台级角色与用户（总台自用）**：系统仅内置一个平台级角色 **`super_admin`**（`role.tenant_id = null`），此角色不可删、不可改状态、权限隐式全有（无需配置）。**不存在**系统级的 `admin` 角色。超级管理员可通过 **`/api/system/roles`**、**`/api/system/users`** 维护系统级角色与平台账号（`admin_user.tenant_id = null`）。
- **租户级角色**：创建租户时后端自动生成**该租户专属**的 `admin` 角色（`role.tenant_id = 租户ID`），并自动绑定 33 条业务权限；租户管理员可在本租户内自定义更多角色。租户管理员**不得**将 `super_admin` 赋给任何用户（**403**）。建议前端总台对「租户侧角色」仅做只读展示，删除/启停入口仅面向系统级角色，避免误操作。
- **第三方回调**（`/api/thirdparty/pay/callback`、`/api/thirdparty/withdraw/callback`、`/api/thirdparty/pay/{callbackType}/callback`、`/api/thirdparty/withdraw/{callbackType}/callback`）**不带 JWT**，平台根据订单上的 `tenant_id` 写入账本；参数化路径端点根据 `callbackType` 自动匹配对应适配器，支持 POST（form-urlencoded）和 GET（query string）两种方式，处理后返回字符串 `success`。

#### 控制台路由决策树

登录成功后，前端根据 `GET /api/auth/me` 返回的 `roleCode` / `tenantId` / `merchantAccount` 决定进入哪个控制台：

```
POST /api/auth/login  →  GET /api/auth/me
  ├─ roleCode == "merchant_user"  →  进入【商户控制台】
  │    可见模块：仅 /api/merchant/**（自身信息、代收/代付订单、资金流水、账户设置）
  │    禁止模块：所有 /api/pay/**、/api/withdraw/**、/api/system/**（403）
  │    详见 §15
  ├─ tenantId == null  →  进入【超级管理员总台】
  │    可见模块：
  │      · 租户管理（/api/platform/tenants，需 super_admin）
  │      · 业务数据只读：商户 / 产品 / 通道 / 供应商 / 代理 / 订单 / 账单 / 分析 / 账本等（列表跨租户）
  │      · 平台角色与用户：/api/system/roles、/api/system/users（仅可操作「系统级角色」与「平台账号」，规则见下文）
  │    禁止/受限：上述业务模块的 POST/PUT/DELETE（403）；系统配置写入（403）
  └─ tenantId != null  →  进入【租户管理控制台】
       可见模块：本租户全套业务（供应商 / 商户 / 订单 / 账单 / 机器人等，含读写）
       禁止模块：/api/platform/tenants（403）、所有 /api/merchant/**（403）
```

#### 接口权限矩阵（粗粒度）

| 接口分类 | HTTP 方法 | 路径前缀示例 | 超级管理员 | 租户管理员（需对应权限码） |
|---|---|---|---|---|
| 租户管理 | GET / POST / PUT / DELETE | `/api/platform/tenants/**` | ✅ 完整 CRUD（需 `super_admin`） | ❌ 403 |
| 业务数据（读） | GET | `/api/pay/merchants` 等 | ✅ 跨租户查看 | ✅ 仅本租户 + 需 `*.*.view` |
| 业务数据（写） | POST / PUT / DELETE | `/api/pay/merchants` 等 | ❌ 403 | ✅ 仅本租户 + 需对应细粒度写权限（`*.create` / `*.update` / `*.delete` / `*.toggle_status` 等） |
| 收银台下单 | POST | `/api/pay/cashier`, `/api/withdraw/cashier` | ✅ | ✅ 需 `pay.order.manage` / `withdraw.order.manage` |
| 角色权限管理 | GET / PUT | `/api/system/roles/{id}/permissions`, `/api/system/permissions` | ✅ | ✅ 需 `system.role.set_permissions` |
| 账单 / 分析 | GET / POST | `/api/bills/**`, `/api/analytics/**` | ✅ 跨租户 | ✅ 需 `bill.view` / `bill.manage` / `analytics.view` |
| 账本 | GET | `/api/ledger/**` | ✅ 跨租户 | ✅ 需 `ledger.view` |
| 平台级配置 | GET / POST / PUT / DELETE | `/api/system/config/platform/**` | ✅ 仅超管 | ❌ 仅 super_admin（`system.config.platform_manage`） |
| 租户级配置 | GET / POST / PUT / DELETE | `/api/system/config/tenant/**` | ❌ 仅本租户 | ✅ 需 `system.config.tenant_manage` |
| 角色/用户/代理 | 各方法 | `/api/system/roles`, `/api/system/users`, `/api/system/agents` | ✅（系统级角色/平台账号） | ✅ 需对应细粒度权限码（见 §RBAC） |
| 认证 | POST / GET / PUT | `/api/auth/**` | ✅ 无需额外权限 | ✅ 无需额外权限 |
| 下拉选项（options） | GET | `**/options` | ✅ | ✅ 任意已登录用户 |
| 枚举下拉选项 | GET | `/api/enums` | ✅ | ✅ 任意已登录用户 |

> **注意**：`super_admin` 角色自动绕过所有 `@RequirePermission` 检查。

---

#### 细粒度权限体系（RBAC）

系统采用 **角色-权限（role_permission）** 绑定的细粒度 RBAC 模型。

**权限管理接口：**

| 接口 | 方法 | 说明 |
|---|---|---|
| `/api/system/permissions` | GET | 列出全部权限定义（分模块展示，用于角色配置页勾选） |
| `/api/system/roles/{id}/permissions` | GET | 查询指定角色已绑定的权限码列表 |
| `/api/system/roles/{id}/permissions` | PUT | 全量设置角色权限（防提权校验） |
|| `/api/system/permissions/cache` | DELETE | 清空内存权限缓存（仅 `super_admin`；直接操作数据库变更权限数据后调用，正常走接口无需手动调用）；响应 `{"cleared": true}` |

**GET `/api/system/permissions` 响应示例：**
```json
[
  {
    "id": 1,
    "permissionCode": "pay.merchant.view",
    "permissionName": "查看代收商户",
    "module": "pay",
    "groupCode": "pay.merchant",
    "description": "浏览代收商户列表及费率",
    "sortOrder": 130
  },
  {
    "id": 2,
    "permissionCode": "pay.merchant.create",
    "permissionName": "新增代收商户",
    "module": "pay",
    "groupCode": "pay.merchant",
    "description": "新建代收商户",
    "sortOrder": 131
  },
  {
    "id": 3,
    "permissionCode": "pay.merchant.update",
    "permissionName": "编辑代收商户",
    "module": "pay",
    "groupCode": "pay.merchant",
    "description": "修改代收商户基础信息",
    "sortOrder": 132
  },
  {
    "id": 3,
    "permissionCode": "pay.merchant.toggle_status",
    "permissionName": "启停代收商户",
    "module": "pay",
    "groupCode": "pay.merchant",
    "description": "启用/停用商户及下单/到账开关",
    "sortOrder": 132
  },
  ...
]
```

> **三级权限树渲染规则（角色配置页）：**
> - **第一层（module）**：`pay` / `withdraw` / `system` / `finance` / `analytics` / `log` / `realtime` / `merchant`
> - **第二层（groupCode）**：同 `module` 下按 `groupCode` 分组，如 `pay.merchant`（代收商户）、`pay.order`（代收订单）
> - **第三层（permissionCode）**：组内具体权限勾选项，按 `sortOrder` 排序展示
>
> `groupCode` 相同的权限属于同一资源组，应渲染在同一个可折叠子节点下。商户模块的 5 条权限（`view`/`manage`/`toggle_status`/`adjust_balance`/`set_rate`）均属于同一 `groupCode`（`pay.merchant` 或 `withdraw.merchant`），前端不应平铺展示。

**GET `/api/system/roles/{id}/permissions` 响应（树结构，含 granted 标记）：**

```json
{
  "roleId": 1,
  "roleName": "管理员",
  "locked": false,
  "tree": [
    {
      "module": "pay",
      "moduleName": "代收",
      "groups": [
        {
          "groupCode": "pay.merchant",
          "groupName": "代收商户",
          "permissions": [
            {
              "permissionCode": "pay.merchant.view",
              "permissionName": "查看代收商户",
              "description": "浏览代收商户列表及费率",
              "sortOrder": 130,
              "granted": true
            },
            {
              "permissionCode": "pay.merchant.create",
              "permissionName": "新增代收商户",
              "description": "新建代收商户",
              "sortOrder": 131,
              "granted": true
            },
            {
              "permissionCode": "pay.merchant.update",
              "permissionName": "编辑代收商户",
              "description": "修改代收商户基础信息",
              "sortOrder": 132,
              "granted": true
            },
            {
              "permissionCode": "pay.merchant.delete",
              "permissionName": "删除代收商户",
              "description": "删除代收商户",
              "sortOrder": 133,
              "granted": false
            },
            {
              "permissionCode": "pay.merchant.toggle_status",
              "permissionName": "启停代收商户",
              "description": "启用/停用商户及下单/到账开关",
              "sortOrder": 132,
              "granted": false
            },
            {
              "permissionCode": "pay.merchant.adjust_balance",
              "permissionName": "代收商户余额调账",
              "description": "直接增减代收商户余额",
              "sortOrder": 133,
              "granted": false
            },
            {
              "permissionCode": "pay.merchant.set_rate",
              "permissionName": "配置代收商户费率",
              "description": "新增/修改/删除代收商户产品费率",
              "sortOrder": 134,
              "granted": false
            }
          ]
        },
        {
          "groupCode": "pay.order",
          "groupName": "代收订单",
          "permissions": [
            {
              "permissionCode": "pay.order.view",
              "permissionName": "查看代收订单",
              "description": "浏览代收订单与补单记录",
              "sortOrder": 140,
              "granted": true
            },
            "..."
          ]
        }
      ]
    },
    "..."
  ]
}
```

> **字段说明：**
> | 字段 | 说明 |
> |---|---|
> | `locked` | `true` = `super_admin` 或 `merchant_user` 封印角色，前端整个勾选区域设为只读，保存按钮置灰 |
> | `tree[].module` | 模块标识（如 `pay`） |
> | `tree[].moduleName` | 模块展示名（如 `代收`） |
> | `tree[].groups[].groupCode` | 资源组标识（如 `pay.merchant`） |
> | `tree[].groups[].groupName` | 资源组展示名（如 `代收商户`） |
> | `tree[].groups[].permissions[].granted` | **`true`=已授予（勾选），`false`=未授予（未勾选）** |
>
> **该接口已包含全量权限列表 + 勾选状态，无需再调 `GET /api/system/permissions` 做合并。**

**PUT `/api/system/roles/{id}/permissions` 请求体（全量替换，发送所有勾选的权限码）：**
```json
["pay.merchant.view", "pay.merchant.create", "pay.merchant.update", "pay.merchant.toggle_status", "pay.order.view", "analytics.view"]
```

**PUT 响应（普通角色保存成功）：**
```json
{ "skipped": false }
```

**PUT 响应（目标角色为 `super_admin` 或 `merchant_user`，操作被忽略）：**
```json
{
  "skipped": true,
  "reason": "super_admin 角色固定拥有全部权限，无需单独配置，保存操作已忽略"
}
```

> `skipped: true` 时请求返回 **200**，前端可据此显示 Toast 提示而非报错弹窗。

---

#### 角色配置页完整对接指引

**页面加载（单接口搞定）：**

```
GET /api/system/roles/{id}/permissions
  └─ 返回树结构，直接渲染，无需任何前端合并
```

**三级树渲染逻辑：**
```js
const { locked, tree } = await fetchRolePermissions(roleId)

// 遍历树，渲染三级结构
tree.forEach(moduleNode => {
  // 第一层：moduleNode.module / moduleNode.moduleName
  moduleNode.groups.forEach(group => {
    // 第二层：group.groupCode / group.groupName
    group.permissions.forEach(perm => {
      // 第三层：perm.permissionCode / perm.permissionName
      // perm.granted === true → 勾选框选中
      renderCheckbox(perm.permissionCode, perm.permissionName, perm.granted, disabled: locked)
    })
  })
})
```

**保存流程：**

1. 收集所有 `perm.granted === true`（用户勾选后变为 true）的 `permissionCode`，组成数组
2. `PUT /api/system/roles/{id}/permissions` 发送全量数组（后端做先删后插，幂等）
3. 响应 `{"skipped": false}` → 保存成功；`{"skipped": true, "reason": "..."}` → Toast 提示

**商户权限联动建议（前端 UX）：**

当用户勾选任意商户写权限时，自动联动勾选对应的 `*.merchant.view`（否则进入列表页会 403）：
```js
const PAY_MERCHANT_WRITE_PERMS = [
  'pay.merchant.create', 'pay.merchant.update', 'pay.merchant.delete',
  'pay.merchant.toggle_status', 'pay.merchant.adjust_balance', 'pay.merchant.set_rate'
]
if (PAY_MERCHANT_WRITE_PERMS.includes(code) && checked) {
  autoCheck('pay.merchant.view')
  showToast('已自动勾选「查看代收商户」，否则该权限无法访问列表页')
}
// 代付商户同理
const WITHDRAW_MERCHANT_WRITE_PERMS = [
  'withdraw.merchant.create', 'withdraw.merchant.update', 'withdraw.merchant.delete',
  'withdraw.merchant.toggle_status', 'withdraw.merchant.adjust_balance', 'withdraw.merchant.set_rate'
]
```

---

#### 完整权限码一览

> 租户可授权权限共 **78 条**（`TENANT_ADMIN_GRANTABLE`），另有 3 条总台专属（`super_admin` 专用）和 9 条商户门户专属（`merchant_user` 角色专用）。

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
| `system.role.set_permissions` | 配置角色权限 | system.role | GET+PUT /api/system/roles/{id}/permissions、GET /api/system/permissions |
| `system.agent.view` | 查看代理列表 | system.agent | GET /api/system/agents |
| `system.agent.create` | 新增代理 | system.agent | POST /api/system/agents |
| `system.agent.toggle_status` | 启停代理 | system.agent | PUT /api/system/agents/{id}/status |
| `system.agent.delete` | 删除代理 | system.agent | DELETE /api/system/agents/{id} |
| `system.monitor.view` | 查看监控日志 | system.monitor | GET /api/monitor/** |
| `system.config.platform_manage` | 管理平台级配置 ⚠️**总台专属** | system.config | /api/system/config/platform/** |
| `system.config.tenant_manage`   | 管理租户级配置 | system.config | /api/system/config/tenant/** |
| `system.robot.manage` | 管理机器人配置 ⚠️**总台专属** | system.robot | GET/POST/DELETE /api/system/robots/**、/api/robot-admins/** |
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
| `pay.order.view` | 查看代收订单 | pay.order | GET /api/pay/orders |
| `pay.order.manage` | 代收下单/补单 | pay.order | POST /api/pay/cashier |
| `pay.order.notify_retry` | 手动重推代收回调 | pay.order | POST /api/pay/orders/{platformOrderNo}/notify-retry |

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
| `withdraw.order.view` | 查看代付订单 | withdraw.order | GET /api/withdraw/orders |
| `withdraw.order.manage` | 代付下单/补单 | withdraw.order | POST /api/withdraw/cashier |
| `withdraw.order.notify_retry` | 手动重推代付回调 | withdraw.order | POST /api/withdraw/orders/{platformOrderNo}/notify-retry |
| `withdraw.df_admin.view` | 查看代付管理员 | withdraw.df_admin | GET /api/withdraw/df-admins |
| `withdraw.df_admin.create` | 添加代付管理员 | withdraw.df_admin | POST /api/withdraw/df-admins |
| `withdraw.df_admin.delete` | 删除代付管理员 | withdraw.df_admin | DELETE /api/withdraw/df-admins |

**财务与统计**

| 权限码 | 名称 | module | groupCode | 覆盖接口 |
|---|---|---|---|---|
| `analytics.view` | 查看数据统计 | analytics | analytics | GET /api/analytics/** |
| `ledger.view` | 查看账本流水 | finance | ledger | GET /api/ledger/** |
| `bill.view` | 查看账单 | finance | bill | GET /api/bills/** |
| `bill.manage` | 生成账单 | finance | bill | POST /api/bills/**/generate |
| `log.view` | 查看API日志 | log | log | GET /api/logs/** |
| `realtime.view` | 查看实时监控 | realtime | realtime | GET /api/realtime/** |

---

#### 越权防护规则

1. **`super_admin` 绕过权限检查**：`super_admin` 角色的所有请求跳过 `@RequirePermission` 检查，但仍受租户写保护（业务数据 POST/PUT/DELETE 403）。

2. **租户隔离**：所有业务查询自动按 JWT 中的 `tid` 过滤，不可通过参数越权读取其他租户数据。

3. **权限分配防提权**：调用 `PUT /api/system/roles/{id}/permissions` 时：
   - `super_admin` 角色的权限配置**不做实际保存**，返回 `{"skipped": true, "reason": "..."}` (HTTP 200)，前端应显示提示而非报错。
   - 非超管操作者只能修改**本租户**的角色（跨租户修改 → 403）。
   - 非超管操作者的授权天花板固定为 **`TENANT_ADMIN_GRANTABLE`（78 条租户业务权限）**，超出该范围的权限码会被拒绝（→ 403）。注意：这与操作者自身当前权限无关，天花板是固定的，因此操作者即使取消了自己的某项权限，仍可重新授予，不会自锁。

4. **角色 code 防篡改**：任何用户均不能创建或修改为 `super_admin` role_code 的角色（租户侧 → 403）。

5. **用户创建防提权**：
   - 超管创建**平台账号**（`tenantId=null`）时，`roleId` 必须为系统级角色（`role.tenant_id=null`），使用租户角色 → 403。
   - 超管可通过传 `tenantId` 字段为指定租户创建用户，`roleId` **必须属于目标租户**（`role.tenant_id = targetTenantId`，非系统级角色），且不得为 `super_admin`。
   - 租户管理员创建用户时，不可分配 `super_admin` 角色 → 403。

> **注意**：`/api/system/config/platform/**` 与 `/api/system/config/tenant/**` 全部需要认证（JWT），未登录访问返回 401。
> 订单详情 `GET /api/pay/orders/{platformOrderNo}` 和 `GET /api/withdraw/orders/{platformOrderNo}` 对租户管理员做了越权保护，知道其他租户单号也无法访问（返回 404）。

---

## 1. 认证模块

### 1.1 登录
`POST /api/auth/login`

**请求体**:
```json
{ "username": "superadmin", "password": "super123" }
```

**响应（租户管理员）**:
```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9...",
  "message": "ok",
  "tenantId": 1
}
```

**响应（超级管理员）**:
```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9...",
  "message": "ok",
  "tenantId": null
}
```

`tenantId`：当前账号所属租户 ID；**超级管理员**为 `null`，前端应据此跳转至总台视图（见上方控制台路由决策树）。

> **登录状态校验**：登录时服务端会校验账号、角色、租户及（商户用户）绑定商户的启用状态。**用户名或密码错误**时统一返回「用户名或密码错误」；其余原因返回**明确中文**提示（见下表），便于运营排查。
>
> **登录失败 `message` 一览**（HTTP `401`，`code` 为 `UNAUTHORIZED`）：
>
> | 场景 | `message` |
> |------|-----------|
> | 用户名不存在或密码错误 | 用户名或密码错误 |
> | 账号已禁用 | 账号已禁用，无法登录 |
> | 所属租户已禁用 | **所属租户已禁用，无法登录** |
> | 所属租户不存在 | 所属租户不存在，无法登录 |
> | 所属角色已禁用 | 所属角色已禁用，无法登录 |
> | 所属角色不存在 | 所属角色不存在，无法登录 |
> | IP 被临时锁定 | 登录失败次数过多，IP 已被临时锁定，请稍后再试 |
> | 商户用户：代收商户已禁用 | 绑定的代收商户已禁用，无法登录 |
> | 商户用户：代付商户已禁用 | 绑定的代付商户已禁用，无法登录 |
>
> **JWT 存活期内状态实时生效**：每次携带 JWT 请求受保护接口时，拦截器都会**实时查库**校验用户/租户/商户状态；禁用后**无需等 JWT 过期**即返回 `401`，`message` 示例：「账号已禁用，请重新登录或联系管理员」「所属租户已禁用，无法继续使用」。前端收到 `401` 时应清除本地 Token 并跳转登录页，并**直接展示 `message`**。

### 1.2 获取当前用户信息
`GET /api/auth/me`  
需要登录。

**响应**:
```json
{
  "adminUserId": 1,
  "username": "admin",
  "roleCode": "admin",
  "tenantId": 1,
  "merchantAccount": null,
  "permissions": [
    "pay.merchant.view",
    "pay.merchant.create",
    "pay.merchant.update",
    "pay.merchant.delete",
    "pay.merchant.toggle_status",
    "pay.merchant.adjust_balance",
    "pay.merchant.set_rate",
    "withdraw.merchant.view",
    "withdraw.merchant.create",
    "withdraw.merchant.update",
    "withdraw.merchant.delete",
    "withdraw.merchant.toggle_status",
    "withdraw.merchant.adjust_balance",
    "withdraw.merchant.set_rate",
    "withdraw.df_admin.view",
    "withdraw.df_admin.create",
    "withdraw.df_admin.delete",
    "..."
  ]
}
```

| 字段 | 说明 |
|------|------|
| `tenantId` | 租户 ID；`null` 表示超级管理员 |
| `merchantAccount` | 商户用户（`roleCode = merchant_user`）绑定的商户账号；其他角色为 `null`。前端据此路由到商户控制台，详见 [§15 商户端](api-merchant-portal.md) |
| `permissions` | 当前用户拥有的全部权限码**平铺数组**（非树结构）。`super_admin` 返回全量权限码；普通角色返回 `role_permission` 表中已绑定的权限码。**前端必须以此数组为唯一依据控制所有 UI 元素的可见性** |

> **为什么 `permissions` 是平铺数组而不是树？**
> 该字段用于运行时按钮级权限检查，前端应将其转为 `Set` 做 O(1) 查询：
> ```js
> const permSet = new Set(meData.permissions)
> const can = (code) => permSet.has(code)  // 判断是否有某权限
>
> // 示例：控制按钮渲染
> showAddBtn     = can('pay.merchant.create')
> showEditBtn    = can('pay.merchant.update')
> showDeleteBtn  = can('pay.merchant.delete')
> showToggleBtn  = can('pay.merchant.toggle_status')
> showBalanceBtn = can('pay.merchant.adjust_balance')
> showRateBtn    = can('pay.merchant.set_rate')
> ```
> 角色配置页需要的树结构（含 groupCode/moduleName/granted）由专用接口
> `GET /api/system/roles/{id}/permissions` 提供，两者用途不同，不要混淆。

> **⚠️ 权限变更实时生效说明（前端必读）：**
>
> | 层面 | 生效时机 |
> |---|---|
> | **后端鉴权** | 管理员保存角色权限（`PUT /api/system/roles/{id}/permissions`）后**立即生效**。后端 Redis 缓存已同步失效，受影响用户的下一次 API 请求就会用新权限做鉴权（403/200）。 |
> | **前端 UI** | 前端把 `permissions` 存在内存/Vuex/Pinia 里，**不会自动感知变化**。权限被取消后，前端依旧会显示旧按钮，直到重新调用 `GET /api/auth/me` 刷新本地状态。 |
>
> **前端必须遵循以下刷新策略，否则会出现"按钮显示了但点击报 403"的问题：**
>
> 1. **每次页面加载（刷新/首次进入）** 必须调用 `GET /api/auth/me` 重新获取权限，不能只在登录时调用一次后永久缓存。
> 2. **路由导航守卫** 在跳转到需要权限的页面前，检查本地 `permissions` 是否已加载；若 Token 有效但 `permissions` 为空则重新拉取。
> 3. **收到 403 响应** 时，前端应主动调用 `GET /api/auth/me` 刷新权限，并重新渲染当前页面（而非仅弹错误提示）。
> 4. **管理员修改他人角色权限后**，前端 Toast 提示：「权限已保存，对该用户立即生效；如该用户当前在线，需刷新页面后 UI 才会同步更新。」

---

#### 前端权限控制规则

**核心原则：每个按钮/操作的显示要经过两步判断，两步都通过才渲染，缺一不可。**

```
按钮是否显示 = ① 用户有该操作的权限码  AND  ② 当前业务对象处于可操作的状态
```

> 不能依赖"点击 → 后端报 403/400"来拦截——用户看到按钮却点不了，体验很差。

##### 第一步：权限检查

权限码格式为 `{module}.{resource}.{action}`，action 的含义：

| action | 含义 |
|---|---|
| `view` | 只读权限：菜单可见、列表/详情页可访问，但所有写操作按钮均不渲染 |
| `create` | 新增该资源（`POST` 端点） |
| `update` | 编辑该资源（`PUT /{id}` 端点；通道/角色的"切换优先/启停状态"也归于此） |
| `delete` | 删除该资源（`DELETE /{id}` 端点） |
| `toggle_status` | 独立启停权限：部分资源（供应商/通道/产品/商户/用户/代理）的启停操作单独拆出 |
| `adjust_balance` | 独立写权限：仅商户余额调账 |
| `set_rate` | 独立写权限：仅商户-产品费率配置（新增/修改/删除费率） |
| `set_secret_key` | 独立写权限：仅修改供应商 API 密钥（代收/代付供应商均有） |
| `sync_balance` | 独立写权限：仅同步供应商余额快照（代收/代付供应商均有） |
| `manage_products` | 独立写权限：仅通道-产品绑定管理（代收/代付通道均有） |
| `reset_password` | 独立写权限：仅管理员密码重置 |
| `set_permissions` | 独立写权限：仅角色权限配置（查看权限树 + 全量设置）；与 `create`/`update`/`delete` 分离，防止权限越级 |

> **设计原则**：每个功能点对应一个权限码，不同岗位角色可以精确授权。例如：运营岗授 `create + update + delete`，财务岗授 `adjust_balance`，安全岗授 `set_secret_key`，互不影响。

**⚠️ 商户子权限前提条件：** `create`、`update`、`delete`、`toggle_status`、`adjust_balance`、`set_rate` 均依赖列表页加载，而列表接口 `GET /api/pay/merchants` 需要 `pay.merchant.view` 权限。因此：
- **菜单/页面可见性**：用户拥有 `pay.merchant.view` **或** 任意一个商户写权限（`create`/`update`/`delete`/`toggle_status`/`adjust_balance`/`set_rate`），均应显示「代收商户」菜单。
- **实际按钮渲染**：在有菜单权限的前提下，按具体权限码控制对应按钮。
- **角色配置建议**：配置角色时，授予任何商户写权限的同时应同步勾选 `view`，否则用户进入页面会触发 403。

用户对某资源无 `view` 也无任何写权限：隐藏菜单项，直接通过 URL 访问时跳转无权限页。

##### 第二步：业务状态检查

有权限只是前提，按钮还需满足业务状态条件才渲染。以下列出各资源的按钮级规则：

---

**代收/代付商户**（`pay.merchant.*` / `withdraw.merchant.*`）

| 按钮 | 权限要求 | 业务状态条件 |
|---|---|---|
| 新增商户 | `*.merchant.create` | 无 |
| 编辑商户 | `*.merchant.update` | 无 |
| 删除商户 | `*.merchant.delete` | 无 |
| 启用 / 停用 | `*.merchant.toggle_status` | 无 |
| 调整余额 | `*.merchant.adjust_balance` | 无 |
| 设置 / 删除费率 | `*.merchant.set_rate` | 无 |

---

**代收/代付供应商**（`pay.supplier.*` / `withdraw.supplier.*`）

| 按钮 | 权限要求 | 业务状态条件 |
|---|---|---|
| 新增供应商 | `*.supplier.create` | 无 |
| 编辑供应商 | `*.supplier.update` | 无 |
| 删除供应商 | `*.supplier.delete` | 无 |
| 启用 / 停用 | `*.supplier.toggle_status` | 无 |
| 同步余额 | `*.supplier.sync_balance` | 无 |
| 轮换 API 密钥 | `*.supplier.set_secret_key` | 无 |

---

**代收/代付通道**（`pay.channel.*` / `withdraw.channel.*`）

| 按钮 | 权限要求 | 业务状态条件 |
|---|---|---|
| 新增通道 | `*.channel.create` | 无 |
| 编辑通道 | `*.channel.update` | 无 |
| 删除通道 | `*.channel.delete` | 无 |
| 启用 / 停用 | `*.channel.toggle_status` | 无 |
| 切换优先状态 | `*.channel.update` | 无 |
| 关联 / 解除通道-产品 | `*.channel.manage_products` | 无 |

---

**代收/代付产品**（`pay.product.*` / `withdraw.product.*`）

| 按钮 | 权限要求 | 业务状态条件 |
|---|---|---|
| 新增产品 | `*.product.create` | 无 |
| 编辑产品 | `*.product.update` | 无 |
| 删除产品 | `*.product.delete` | 无 |
| 启用 / 停用 | `*.product.toggle_status` | 无 |

---

**代收订单**（`pay.order.*`）

| 按钮 | 权限要求 | 业务状态条件 |
|---|---|---|
| 收银台下单 | `pay.order.manage` | 无 |
| 手动回调重推 | `pay.order.notify_retry` | `notifyStatus != 'success'` |
| 订单修复（补单） | `pay.order.manage` | `status` 为非终态（`waiting_callback`） |

---

**代付订单**（`withdraw.order.*`）

| 按钮 | 权限要求 | 业务状态条件 |
|---|---|---|
| 收银台下单 | `withdraw.order.manage` | 无 |
| 手动回调重推 | `withdraw.order.notify_retry` | `notifyStatus != 'success'` |
| 订单修复（补单） | `withdraw.order.manage` | `status` 为非终态 |

---

**账单**（`bill.*`）

| 按钮 | 权限要求 | 业务状态条件 |
|---|---|---|
| 查看账单 | `bill.view` | 无 |
| 生成账单 | `bill.manage` | 无 |

---

**系统管理**（`system.*`）

| 按钮 | 权限要求 | 业务状态条件 |
|---|---|---|
| 新增管理员 | `system.user.create` | 无 |
| 启用 / 停用管理员 | `system.user.toggle_status` | 目标用户非当前登录账号 |
| 重置管理员密码 | `system.user.reset_password` | 无 |
| 新增角色 | `system.role.create` | 无 |
| 编辑角色名称/启停角色 | `system.role.update` | 无 |
| 删除角色 | `system.role.delete` | 无 |
| 配置角色权限 | `system.role.set_permissions` | 目标角色非 `super_admin`（该角色权限固定，保存返回 `skipped:true`） |
| 新增代理 | `system.agent.create` | 无 |
| 启用 / 停用代理 | `system.agent.toggle_status` | 无 |
| 删除代理 | `system.agent.delete` | 无 |

---

##### 示例：代付商户列表行操作

```
业务场景：当前行商户 status=0（已停用）

渲染条件：
  「编辑」按钮：有 withdraw.merchant.update → 渲染（无状态限制）
  「启用」按钮：有 withdraw.merchant.toggle_status AND status==0 → 渲染
  「停用」按钮：有 withdraw.merchant.toggle_status AND status==1 → 不渲染（当前已停用）
  「调整余额」按钮：有 withdraw.merchant.adjust_balance → 渲染
  「删除」按钮：有 withdraw.merchant.delete → 渲染
```

---

### 1.3 修改当前用户密码（自助）
`PUT /api/auth/password`  
需要登录。**总台超级管理员与租户管理员均可调用**，修改的是当前 JWT 所属账号自身的密码。

**请求体**:
```json
{ "oldPassword": "OldPass@1234", "newPassword": "NewPass@5678" }
```

**说明**：
- 必须提供旧密码，旧密码校验失败返回 `401 UNAUTHORIZED`（`message`: `旧密码不正确`）。
- 修改成功返回 `200`，无响应体。操作会写入操作日志。
- 若需要管理员不提供旧密码直接重置他人密码，见 **[10.8 重置用户密码](api-system.md#108-重置用户密码管理员操作)**。

---

## 0. 费用模型与资金流转

> 理解本章是正确展示订单利润字段、数据分析页面的前提。

### 0.1 基本概念

| 字段 | 含义 | 存储位置 |
|------|------|----------|
| `amount` | 订单金额（元） | `pay_order` / `withdraw_order` |
| `merchant_rate` | 商户费率（小数，0.006 = 0.6%） | `pay_order`，快照自费率配置 |
| `fee` | 商户手续费 = `amount × merchant_rate`，四舍五入保留 2 位 | `pay_order` / `withdraw_order` |
| `cost` | 通道成本 = `amount × channel_rate + single_fee` | `pay_order` / `withdraw_order` |
| `agent_rate` | 代理费率（小数），快照自费率配置 | `pay_order` / `withdraw_order` |
| `agent_commission` | 代理佣金 = `amount × agent_rate`，成功回调时打入代理余额 | `pay_order` / `withdraw_order` |
| `income` | **平台净收益** = `fee − cost − agent_commission`，下单时快照 | `pay_order` / `withdraw_order` |

> **费率关系**：代理费率 = 商户费率 − 平台自留数值。例如商户费率 0.8%，代理拿 0.3%，平台在通道成本之外净赚 0.5% 左右。

### 0.2 代收（pay）完整资金流

```
用户付款 amount
    │
    ▼
三方收款 → 三方回调成功
    │
    ├─ fee = amount × merchant_rate       → 平台向商户收取的手续费
    ├─ cost = amount × channel_rate + …   → 平台付给通道/供应商的成本
    ├─ agent_commission = amount × agent_rate  → 打入代理账户余额
    └─ income = fee − cost − agent_commission  → 平台净收益，写入账本
```

**前端展示**：订单列表 `income` 字段即为当笔平台净收益；数据分析页可拆开展示 `fee`（商户手续费）、`channelCost`（通道成本）、`agentIncome`（代理佣金）、`platformIncome`（平台净收益）、`merchantIncome`（商户实收 = `amount − fee`）。

### 0.3 代付（withdraw）完整资金流

```
商户发起代付 amount
    │
    ▼
三方代付出款 → 三方回调成功
    │
    ├─ fee = amount × merchant_rate       → 商户付给平台的手续费
    ├─ cost = amount × channel_rate + …   → 平台付给通道/供应商的成本
    ├─ agent_commission = amount × agent_rate  → 打入代理账户余额
    └─ income = fee − cost − agent_commission  → 平台净收益，写入账本
```

> 代付商户的实际结算金额 = `amount + fee`（商户需额外支付手续费）。

### 0.4 账本流水（`ledger_transaction`）写入时机

| 事件 | `owner_type` | `flow_type` | `amount_change` | `biz_type` |
|------|-------------|------------|----------------|-----------|
| 三方回调成功 | `platform` | `credit` | `+income` | `pay` / `withdraw` |
| 三方回调失败 | `platform` | `debit` | `−income` | `pay` / `withdraw` |
| 代理佣金发放（成功回调） | `agent` | `credit` | `+agent_commission` | `agent_commission` |
| 手工调账（商户余额） | `pay_merchant` / `withdraw_merchant` | `credit` / `debit` | 调账金额 | `manual_adjust` |

> **注意**：订单超时过期（`expired`）不写账本。

> **⚠️ 前端兼容说明**：历史数据中 `manual_adjust` 的 `flowType` 可能为旧值 `"in"`（等同于 `"credit"`）或 `"out"`（等同于 `"debit"`）。前端展示时需兼容两套值：
> ```
> isCredit = flowType === 'credit' || flowType === 'in'
> isDebit  = flowType === 'debit'  || flowType === 'out'
> ```
> 后端已执行 `db/migration-fix-ledger-flow-type.sql` 修复历史数据后，旧值将不再出现。

### 0.5 订单状态说明

| 状态 | 含义 |
|------|------|
| `created` | 已创建（未提交三方） |
| `waiting_callback` | 等待三方回调 |
| `success` | 成功 |
| `failed` | 失败 |
| `expired` | 超时未回调，自动置为过期 |
| `cancelled` | 商户或平台主动撤销（代付订单专用，自动撤单或手动撤单） |

---

## 约定：枚举/状态码的前端使用规范

### 一、响应字段：xxxName 展示名

凡管理端 API 响应中含枚举 code / 状态码字段，后端均同时返回对应的 **`xxxName`（中文）** 字段，前端直接用于展示，无需自行维护映射表。

常见示例：

| 原始字段 | 展示字段 |
|---|---|
| `status`（整型启停状态） | `statusName` |
| `orderEnabled` / `realtimeEnabled` / `priorityStatus` | 对应的 `*Name` |
| `roleCode` | `roleCodeName` |
| `callbackType` | `callbackTypeName` |
| `status`（订单状态字符串） | `statusName` |
| `ownerType` / `bizType` / `flowType`（账本） | `ownerTypeName` / `bizTypeName` / `flowTypeName` |

### 二、筛选下拉：GET /api/enums

所有列表页中「枚举类型」的筛选下拉，**不要在前端硬编码选项**，统一通过以下接口动态获取：

```
GET /api/enums
```

**参数**（均可选）：

| 参数 | 说明 |
|---|---|
| `types` | 枚举类型名列表，逗号分隔或多次传参；不传则返回全部 |
| `q` | 模糊关键字，对返回选项的 `code` 和 `name` 做不区分大小写的包含匹配；可与 `types` 组合使用 |

**使用示例**：

```
# 一次性加载全部（页面初始化，缓存到全局状态）
GET /api/enums

# 按需加载指定类型
GET /api/enums?types=order_status,enable_status,ledger_flow_type

# 搜索型下拉：用户输入关键字时实时请求，过滤 op_log_biz_type 中匹配 "admin" 的项
GET /api/enums?types=op_log_biz_type&q=admin

# 跨类型搜索（不指定 types，对所有枚举过滤）
GET /api/enums?q=代付
```

> **前端实现建议**：
> - 选项数量 ≤ 20 的枚举（如 `order_status`、`enable_status`）：页面初始化时一次性加载，使用普通下拉。
> - 选项数量 > 20 的枚举（如 `op_log_biz_type` 有 50+ 项）：使用 **可搜索的 Select 组件**（如 Element Plus 的 `<el-select filterable remote>`），用户输入时带 `q` 参数请求，实现服务端过滤。

**响应格式**：

```json
{
  "order_status": [
    { "code": "waiting_callback", "name": "待回调" },
    { "code": "success",          "name": "成功" },
    { "code": "failed",           "name": "失败" },
    { "code": "cancelled",        "name": "已撤单" }
  ],
  "ledger_flow_type": [
    { "code": "credit", "name": "入账" },
    { "code": "debit",  "name": "出账" }
  ]
}
```

**全部支持的枚举类型**：

| 类型名 | 说明 | 使用场景 |
|---|---|---|
| `enable_status` | 启用/禁用 | 所有列表的状态筛选 |
| `order_status` | 订单状态 | 代收/代付订单列表 |
| `order_test_flag` | 正式单/测试单 | 订单列表 isTest 筛选 |
| `biz_type` | 代收/代付方向 | 商户账本 side、商户日志 merchantType |
| `ledger_owner_type` | 账本所有者类型 | 账本流水 ownerType 筛选 |
| `ledger_flow_type` | 账本流向 | 账本流水 flowType 筛选 |
| `ledger_biz_type` | 账本业务类型 | 账本流水 bizType 筛选 |
| `callback_type` | 三方回调适配器 | 供应商新增/编辑、日志筛选 |
| `supplier_api_type` | 供应商 API 类型 | 供应商日志 apiType 筛选 |
| `merchant_api_type` | 商户 API 类型 | 商户日志 apiType 筛选 |
| `op_log_biz_type` | 操作日志业务类型 | 操作日志 bizType 筛选 |
| `role_code` | 角色类型 | 角色列表 roleCode 筛选 |

> **认证**：需要登录（Bearer Token），无需特定权限码。  
> **时机**：建议在用户进入管理后台后一次性调用 `GET /api/enums`，结果存入全局状态（如 Pinia/Vuex），各页面直接读取。  
> **扩展性**：后端新增枚举常量后，前端刷新（或重新请求）即自动获取最新选项，无需改前端代码。

---

## 错误码说明

所有错误响应统一格式如下（不再返回 Spring Boot 默认的多字段结构）：

```json
{
  "code": "UNAUTHORIZED",
  "message": "用户名或密码错误"
}
```

> 登录/鉴权相关 `message` 均为**中文**，完整列表见 §1.1。

| HTTP 状态 | code 字段 | 说明 |
|-----------|-----------|------|
| 200 | — | 成功 |
| 400 | BAD_REQUEST | 请求参数错误 |
| 401 | UNAUTHORIZED | 未认证 / Token 失效 |
| 403 | FORBIDDEN | 无权限 |
| 404 | NOT_FOUND | 资源不存在 |
| 500 | INTERNAL_ERROR | 服务器内部错误 |

> **前端建议**：统一读取响应体中的 `message` 字段展示给用户，不要同时读取 `error` 字段。

---

## 架构说明

- **认证**: JWT HS256，Token 在 Header 中携带，拦截器统一解析；载荷含 `uid`、`sub`、`role`、`tid`（租户 ID）。**超级管理员**无 `tid`，服务端 `tenantId` 为 `null`。
- **权限**: `@RequireRoles` 注解控制，`*` 表示任意登录用户均可访问；`/api/platform/tenants` 等需 `super_admin`
- **租户隔离**: 读接口在 Service 层按 `TenantScope.currentTenantIdOrNull()` 决定是否追加 `tenant_id` 条件；`null`（超管）不按租户过滤。**写租户业务** 通过 `requireTenantIdForWrite()`，超管恒为 **403**
- **时区**: 服务端统一使用 `Asia/Shanghai`（UTC+8），所有日期时间字段输出 ISO-8601 格式
- **分页**: 所有列表接口统一返回 `PageResp<T>` 结构
- **DTO 规范**: 所有接口入参使用 `*SaveReq` / `*PageRequest`，出参使用 `*Resp`，不直接暴露数据库实体
- **关联名称**: 订单、通道、商户等响应中自动补充关联名称（如 `merchantName`、`channelName` 等），前端无需二次查询
- **敏感字段**: 供应商列表中 `secretKey` 脱敏为 `"***"`，详情接口返回完整值；用户列表不返回密码哈希
- **三方对接**: Strategy Pattern（`ThirdPartyCallbackMapper` 接口 + Factory），新增三方只需实现接口并注册，无需修改核心流程
- **日志**: 所有写操作自动写入 `op_log`，登录事件写入 `login_log`
- **CORS**: 开发阶段已开放跨域，前端可直接对接
