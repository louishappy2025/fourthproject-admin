# FourSide 前端对接 API 文档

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
| `merchantAccount` | 商户用户（`roleCode = merchant_user`）绑定的商户账号；其他角色为 `null`。前端据此路由到商户控制台，详见 [§15 商户端](#15-商户端merchant-portal) |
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
- 若需要管理员不提供旧密码直接重置他人密码，见 **[10.8 重置用户密码](#108-重置用户密码管理员操作)**。

---

## 1A. 租户管理（仅超级管理员）

基础路径：`/api/platform/tenants`  
**角色要求**：`super_admin`。

### 1A.1 分页列表
`GET /api/platform/tenants`

示例：`GET /api/platform/tenants?pageNumber=1&pageSize=20&tenantCode=&tenantName=&status=`

### 1A.2 新增或编辑
`POST /api/platform/tenants`

**新建租户**（不带 `id`）请求体：

```json
{
  "tenantCode": "t001",
  "tenantName": "示例租户",
  "status": 1,
  "initAdminUsername": "admin",
  "initAdminPassword": "Admin@123"
}
```

> `initAdminUsername` 和 `initAdminPassword` **新建时必填**。服务端创建租户时会自动完成以下步骤（单事务）：
> 1. 创建租户记录；
> 2. 创建**该租户专属**的 `admin` 角色（`role.tenant_id = 新租户ID`，`role_code = "admin"`）；
> 3. 将系统全部 **78 条租户业务权限**批量绑定到该角色（不含总台专属的 `system.config.platform_manage`、`system.robot.manage`、`system.ip_lock.manage`）；
> 4. 创建初始管理员账号并绑定上述角色（密码 SHA-256 存储）。
>
> 编辑时无需传这两个字段。

**编辑租户**（带 `id`）请求体：

```json
{
  "id": 1,
  "tenantCode": "t001",
  "tenantName": "示例租户（改名）",
  "status": 1
}
```

### 1A.3 启用/禁用
`PUT /api/platform/tenants/{id}/status`  
请求体：`{ "status": 1 }` 或 `0`（以服务端约定为准）。

### 1A.4 删除
`DELETE /api/platform/tenants/{id}`

---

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

## 2. 支付 / 代付收银台

### 2.0 作用说明与需求对照（《小鸭四方系统-完整需求文档》）

**收银台在系统里的作用**

- **支付收银台**、**代付收银台**用于后台在选定**代收商户 / 代付商户**的前提下发起下单，与商户调用平台开放接口（`merchant_api.md` 中的 `/open/pay/unifiedOrder`、`/open/withdraw/createOrder`）**共用同一套下单内核**（产品 → 通道 → 供应商选路、写订单、调三方等）。
- **差异仅在于入口与鉴权**：收银台走管理端 JWT，请求体直接带 **`merchantId`（库主键）**；商户 API 走签名 + **`mchNo`**，服务端解析为对应商户后再进入同一流程。

**金额单位**

- 收银台接口 `amount` 为 **元**（`BigDecimal`，与 `CashierCreateRequest` 一致）。
- 商户开放 API 文档中为 **分**；前端两套页面勿混用单位。

**下拉数据来源（租户内）**

| 收银台场景 | 商户列表 | 产品列表 |
|------------|----------|----------|
| 支付 | `GET /api/pay/merchants` → 取 `id` 作为 `merchantId` | `GET /api/pay/products/options` → 取 `id` 作为 `productId`，`productName` 用于显示 |
| 代付 | `GET /api/withdraw/merchants` → 取 `id` 作为 `merchantId` | `GET /api/withdraw/products/options` → 取 `id` 作为 `productId`，`productName` 用于显示 |

列表仅展示本租户数据；超级管理员跨租户只读时，下单仍需落在具体租户侧业务规则内（见前文权限矩阵）。

**需求 3.2.6 支付收银台表单 ↔ 接口字段**

| 需求字段 | 接口字段 | 必填 | 说明 |
|----------|----------|------|------|
| 商户 | `merchantId` | ✅ | 代收商户主键，来自 `GET /api/pay/merchants` |
| 产品 | `productId` | ✅ | 支付产品主键（**非** `product_identifier`） |
| 金额 | `amount` | ✅ | 正数，单位 **元** |
| 商户订单号 | `merchantOrderNo` | ✅ | 建议前端生成（如前缀+时间戳）或提供输入框 |
| 测试单 | `testOrder` | | 需求：**选测试商户为测试下单 / 通过测试产品下单为测试单**，在 UI 做黄框/红字提示 |
| 客户端 IP | `clientIp` | | 用户客户端 IP，为空时三方适配器使用默认值（顶层字段） |
| 通知地址 | `notifyUrl` | ✅ | 商户接收订单状态回调地址（顶层字段，必填） |
| 额外参数 | `extraParams` | | **商户透传字段**：填写任意字符串，平台原样回传给商户，不做业务解析 |

**操作**：**提交** → 调用下文 `POST /api/pay/cashier` 或 `POST /api/withdraw/cashier`；**重置** → 仅前端清空表单。

**需求 3.3.7 名录提款 / 代付收银台表单 ↔ 接口字段**

代付管理中的「收银台」与「名录提款」在**接口层**均可视为同一类能力：走 **`POST /api/withdraw/cashier`**，仅前端菜单或表单布局可不同。

| 需求字段 | 接口字段 | 必填 | 说明 |
|----------|----------|------|------|
| 商户 | `merchantId` | ✅ | 代付商户主键，来自 `GET /api/withdraw/merchants` |
| 产品 | `productId` | ✅ | 代付产品主键，来自 `GET /api/withdraw/products` |
| 金额 | `amount` | ✅ | 正数，单位 **元** |
| 银行名称 | `bankName` | ✅ | 收款银行名称（顶层字段） |
| 户名 | `accountName` | ✅ | 收款人姓名（顶层字段） |
| 账号 | `accountNo` | ✅ | 银行卡号/账号（顶层字段） |
| 支行 | `subbranch` | | 支行名称（顶层字段，可选） |
| 卡类型 | `cardType` | | 默认 `"0"`（人民币借记卡），顶层字段；不填后端自动补 `"0"` |
| 商户订单号 | `merchantOrderNo` | ✅ | 建议前端生成（如前缀+时间戳）或提供输入框 |
| 测试单 | `testOrder` | | 与支付侧规则一致（测试产品 → 测试订单） |
| 额外参数 | `extraParams` | | **商户透传字段**：填写任意 JSON 字符串，平台原样回传给商户，不用于银行卡信息解析 |

> **重要**：银行卡信息（`bankName`/`accountName`/`accountNo`/`subbranch`/`cardType`）均为**顶层独立字段**，`extraParams` 仅作商户数据透传，两者严格分离。

---

### 2.1 创建支付订单
`POST /api/pay/cashier`

字段与需求表单的对应关系见 **2.0**。

**请求体**（字段对应 `CashierCreateRequest`）:
```json
{
  "merchantId": 1,
  "productId": 2,
  "amount": 100.00,
  "merchantOrderNo": "M20260101001",
  "clientIp": "1.2.3.4",
  "notifyUrl": "https://merchant.com/notify",
  "extraParams": "{\"bizId\":\"internal-id-001\"}",
  "testOrder": false
}
```

> **说明**：
> - `productId`：产品数据库 ID（整数），不是 `product_identifier` 字符串。
> - `clientIp`：用户客户端 IP（顶层字段），为空时三方适配器使用默认值。
> - `notifyUrl`：商户接收订单状态回调地址（顶层字段，必填）。
> - `extraParams`：**商户透传字段**，填写任意字符串，平台原样回传给商户，不做业务解析。
> - 路由策略：按「产品 -> 通道 -> 供应商」选路；若产品未配置通道或无可用通道/供应商，接口直接返回 400。
> - 商户校验：`merchantId` 对应的商户须同时满足 `status=1`（启用）且 `orderEnabled=1`（允许下单），否则返回 **400**（`pay merchant disabled`）。
> - 产品限额：若产品配置了 `minAmount` / `maxAmount`，订单金额超出范围时返回 **400**（`订单金额低于/超过产品限额`）。

**响应**（`CashierCreateResponse`）:
```json
{
  "platformOrderNo": "P2026-03-20T153000000-abcd1234",
  "status": "waiting_callback",
  "amount": 100.00,
  "payUrl": "https://third-party.com/pay?token=xxx"
}
```

> `payUrl`：三方返回的支付链接（供应商 `callbackType` 为具体三方时有值，`default` 时为 `null`）。

### 2.2 创建代付订单
`POST /api/withdraw/cashier`

字段与需求（名录提款 / 代付收银台）的对应关系见 **2.0**。

**请求体**（字段对应 `CashierCreateRequest`）:
```json
{
  "merchantId": 1,
  "productId": 3,
  "amount": 500.00,
  "merchantOrderNo": "W20260101001",
  "bankName": "中国工商银行",
  "accountName": "张三",
  "accountNo": "6222020000001",
  "subbranch": "北京朝阳支行",
  "cardType": "0",
  "extraParams": "{\"orderId\":\"merchant-internal-id-001\"}",
  "testOrder": false
}
```

> **说明**：
> - `bankName`/`accountName`/`accountNo`/`subbranch`/`cardType`：收款银行卡信息，均为**顶层字段**，由平台构建三方请求时使用，与 `extraParams` 无关。`cardType` 不填时后端默认 `"0"`（人民币借记卡）。
> - `extraParams`：**商户透传数据**，填写任意 JSON 字符串，平台原样回传给商户（用于商户自有业务关联），不做银行卡解析。
> - 路由策略：按「产品 -> 通道 -> 供应商」选路；若产品未配置通道或无可用通道/供应商，接口直接返回 400。
> - 商户校验：`merchantId` 对应的商户须同时满足 `status=1`（启用）且 `orderEnabled=1`（允许下单），否则返回 **400**（`withdraw merchant disabled`）。
> - 产品限额：若产品配置了 `minAmount` / `maxAmount`，订单金额超出范围时返回 **400**（`订单金额低于/超过产品限额`）。

**响应**（同 2.1 格式，`payUrl` 代付场景为 `null`）:
```json
{
  "platformOrderNo": "W2026-03-20T153000000-efgh5678",
  "status": "waiting_callback",
  "amount": 500.00,
  "payUrl": null
}
```

### 2.3 第三方支付回调（JSON）
`POST /api/thirdparty/pay/callback`

通用 JSON 格式回调端点（`callbackType=default`），第三方直接调用，平台内部处理。

### 2.4 第三方代付回调（JSON）
`POST /api/thirdparty/withdraw/callback`

通用 JSON 格式回调端点（`callbackType=default`），第三方直接调用，平台内部处理。

### 2.5 三方代收回调（form-urlencoded，通用参数化路径）
`POST /api/thirdparty/pay/{callbackType}/callback`  
**Content-Type**: `application/x-www-form-urlencoded`

参数化代收回调端点，`callbackType` 由 URL 路径传入（如 `abpay`），平台根据此值选择对应验签与解析逻辑，处理完成返回字符串 `success`。

**示例**：`POST /api/thirdparty/pay/abpay/callback`（AB 支付代收）

### 2.6 三方代付回调（form-urlencoded，通用参数化路径）
`POST /api/thirdparty/withdraw/{callbackType}/callback`  
**Content-Type**: `application/x-www-form-urlencoded`

参数化代付回调端点，同上，`callbackType` 示例值：`huiying_df`（汇盈代付）。

**示例**：`POST /api/thirdparty/withdraw/huiying_df/callback`（汇盈代付）

### 2.6A 三方代付回调（GET query string，通用参数化路径）
`GET /api/thirdparty/withdraw/{callbackType}/callback`

**适用三方**：部分三方以 GET + query string 方式推送回调（如信合汇通），使用此端点接收。

**示例**：`GET /api/thirdparty/withdraw/xinhe_df/callback?apikey=xxx&orderid=yyy&status=3&sign=ZZZ`

> **扩展说明**：新增三方供应商只需实现 `ThirdPartyCallbackMapper` 接口并注册对应 `callbackType`，无需新增 Controller 接口，供应商 `callbackUrl` 配置中填写对应路径即可。框架同时支持 POST（form-urlencoded）和 GET（query string）两种回调方式，由各三方文档决定使用哪种。

---

## 3. 订单管理（支付订单 / 代付订单）

### 3.1 支付订单列表
`GET /api/pay/orders`

**查询参数**:
| 参数 | 类型 | 说明 |
|------|------|------|
| pageNumber | int | 页码，默认 1 |
| pageSize | int | 每页条数，默认 20 |
| platformOrderNo | string | 平台订单号（模糊） |
| merchantOrderNo | string | 商户订单号（模糊） |
| status | string | 状态：`created` / `waiting_callback` / `success` / `failed` |
| isTest | int | 是否测试单 |
| merchantId | long | 商户 ID |
| productId | long | 产品 ID |
| supplierId | long | 供应商 ID |
| channelId | long | 通道 ID |
| amountMin | decimal | 最小金额 |
| amountMax | decimal | 最大金额 |
| agentId | long | 代理 ID |
| startAt | datetime | 创建时间起（ISO 8601） |
| endAt | datetime | 创建时间止（ISO 8601） |

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "platformOrderNo": "PAY20260101000001",
  "merchantOrderNo": "M20260101001",
  "merchantId": 1,
  "merchantName": "测试商户",
  "agentId": 10,
  "productId": 2,
  "productName": "快捷支付",
  "supplierId": 3,
  "supplierName": "三方A",
  "channelId": 4,
  "channelName": "快捷通道A",
  "amount": 100.00,
  "merchantRate": 0.006,
  "fee": 0.60,
  "cost": 0.40,
  "agentRate": 0.002,
  "agentCommission": 0.20,
  "income": 0.00,
  "status": "success",
  "isTest": 0,
  "failReason": null,
  "callbackAt": "2026-03-20T15:31:00",
  "createdAt": "2026-03-20T15:30:00",
  "updatedAt": "2026-03-20T15:31:00"
}
```

**费用字段说明**：

| 字段 | 含义 |
|------|------|
| `merchantRate` | 商户费率快照（下单时锁定） |
| `fee` | 商户被收取的手续费 = `amount × merchantRate` |
| `cost` | 平台付给供应商的成本 = `amount × channelRate + singleFee` |
| `agentRate` | 代理费率快照 |
| `agentCommission` | 代理佣金 = `amount × agentRate`，成功时打入代理余额 |
| `income` | 平台净收益 = `fee − cost − agentCommission` |

> **status 枚举值**：`created`（已创建）/ `waiting_callback`（等待三方回调）/ `success`（支付成功）/ `failed`（支付失败）

### 3.2 支付订单详情
`GET /api/pay/orders/{platformOrderNo}`

响应结构同列表单条记录，另含完整 `requestPayload` / `callbackPayload` 原始报文。

### 3.3 手动重推代收回调

`POST /api/pay/orders/{platformOrderNo}/notify-retry`  
**权限**：`pay.order.notify_retry`

触发异步重新向商户 `notifyUrl` 发送回调通知。响应 `200` 无响应体。  
建议在 `notifyStatus == 'failed'` 或 `notifyStatus == 'pending'` 时展示此按钮。

> 重推本身是异步的（`@Async`），接口返回 200 代表已成功触发，并不代表通知已送达。最终结果可通过查询 `GET /api/log/merchant-api-logs?apiType=pay_notify` 确认。

### 3.4 代付订单列表
`GET /api/withdraw/orders`


查询参数同支付订单列表（`status` 枚举值相同）。

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "platformOrderNo": "WIT20260101000001",
  "merchantOrderNo": "W20260101001",
  "merchantId": 1,
  "merchantName": "测试商户",
  "agentId": 10,
  "productId": 2,
  "productName": "银行转账",
  "supplierId": 3,
  "supplierName": "三方A",
  "channelId": 4,
  "channelName": "代付通道A",
  "amount": 500.00,
  "merchantRate": 0.005,
  "fee": 2.50,
  "cost": 1.50,
  "agentRate": 0.002,
  "agentCommission": 1.00,
  "income": 0.00,
  "bankName": "工商银行",
  "accountName": "张三",
  "accountNo": "6222****1234",
  "supplierOrderNo": "SUP20260101000001",
  "status": "success",
  "isTest": 0,
  "failReason": null,
  "callbackAt": "2026-03-20T15:31:00",
  "createdAt": "2026-03-20T15:30:00",
  "updatedAt": "2026-03-20T15:31:00"
}
```

费用字段含义同代收订单，参见上方说明。

> **status 枚举值**：`created` / `waiting_callback` / `success` / `failed` / `cancelled`

### 3.5 代付订单详情
`GET /api/withdraw/orders/{platformOrderNo}`

响应结构同列表单条记录，另含完整 `requestPayload` / `callbackPayload` 原始报文。

### 3.6 手动重推代付回调

`POST /api/withdraw/orders/{platformOrderNo}/notify-retry`  
**权限**：`withdraw.order.notify_retry`

与 3.3 语义相同，适用于代付订单。响应 `200` 无响应体。  
最终结果可通过 `GET /api/log/merchant-api-logs?apiType=withdraw_notify` 确认。

---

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
    "agentRate": 0.004,
    "protectEnable": 0,
    "createdAt": "2026-03-20T10:00:00"
  }
]
```

#### 4.A.7 设置代收商户费率
`POST /api/pay/merchants/{id}/rate`

```json
{ "productId": 2, "merchantRate": 0.006, "agentRate": 0.004, "protectEnable": 0 }
```

> 该接口为 **upsert**：若商户下该产品费率已存在则更新，否则新增。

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
    "agentRate": 0.004,
    "protectEnable": 0,
    "createdAt": "2026-03-20T10:00:00"
  }
]
```

#### 4.B.7 设置代付商户费率
`POST /api/withdraw/merchants/{id}/rate`

```json
{ "productId": 2, "merchantRate": 0.006, "agentRate": 0.004, "protectEnable": 0 }
```

> 该接口为 **upsert**：若商户下该产品费率已存在则更新，否则新增。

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

---

## 5. 支付管理（供应商 / 通道 / 产品）

> **租户归属说明**：供应商、通道、产品均归属于**当前登录租户**，由各租户独立维护，租户间不共享。超级管理员账号无法创建或修改（服务端返回 **403**），请使用对应租户的管理员账号操作。
>
> **路径规则**：支付管理的资源以 `/api/pay/` 为前缀，代付管理以 `/api/withdraw/` 为前缀，两套路径完全独立，无需传 `orderType` 参数。

### 5.1 代收供应商选项列表（下拉专用）
`GET /api/pay/suppliers/options`

**无需参数**，返回所有启用中（status=1）的代收供应商，用于**新增/编辑代收通道**时选择所属供应商。secretKey 脱敏。

**响应示例**:
```json
[
  { "id": 1, "supplierName": "AB支付", "serviceName": "快捷收款", "status": 1 }
]
```

### 5.1A 代收供应商 callbackType 可用值列表
`GET /api/pay/suppliers/callback-types`

**无需参数**，动态返回后端已注册的所有代收 `callbackType` 枚举值。前端新增/编辑供应商时用此接口动态渲染 `callbackType` 下拉，无需在前端硬编码。

**响应示例**:
```json
["abpay", "default"]
```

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
| `balance` | 平台侧记账余额（元，2位小数）。每笔代收订单**回调成功**时自动 `+= order.amount`，代表平台通过该供应商累计代收的资金。可通过 `sync-balance` 接口用三方实时余额覆盖校正。 |
| `status` | 状态（1=启用，0=停用） |

### 5.2 支付供应商详情
`GET /api/pay/suppliers/{id}`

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
  "status": 1
}
```

> **`secretKey` 说明**：
> - **新建（`id` 为 null）**：必须传入 `secretKey`，将写入数据库。
> - **编辑（`id` 非 null）**：此字段被后端忽略，不会覆盖数据库中的密钥；如需修改密钥，请单独调用 `PUT /{id}/secret-key`。

字段分组（按当前接口 DTO）：
- 必填字段（常见新增场景）：`supplierName`、`serviceName`、`merchantIdentifier`、`secretKey`、`orderSubmitUrl`、`queryStatusUrl`、`callbackUrl`、`callbackType`、`status`
- 可选字段：`callbackIpWhitelist`、`balanceQueryUrl`、`callbackTimeoutMinutes`、`callbackMonitor`、`airplaneGroupId`、`singlePrefix`

> **`callbackType` 枚举值说明**（代收）：
>
> | 值 | 对应三方 | 回调端点示例 | 回调方式 | 说明 |
> |----|---------|------------|---------|------|
> | `abpay` | AB 支付（代收） | `/api/thirdparty/pay/abpay/callback` | POST form-urlencoded | state=2/5 为成功 |
> | `default` | 测试/未配置 | `/api/thirdparty/pay/callback` | POST JSON | 兜底实现，不调用真实三方 API |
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
> - 当前已实现余额查询的适配器：`abpay`（POST JSON，余额单位分）、`xinhe_df`（GET，余额单位元）。

**响应示例**:
```json
12345.67
```

### 5.6 支付供应商启停
`PUT /api/pay/suppliers/{id}/status`

```json
{ "status": 1 }
```

### 5.7 删除支付供应商
`DELETE /api/pay/suppliers/{id}`

---

### 5.6 代收通道选项列表（下拉专用）
`GET /api/pay/channels/options`

**无需参数**，返回所有启用中（status=1）的代收通道（含 supplierName），用于通道-产品关联、统计筛选等下拉场景。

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
  "singleFee": 0,
  "status": 1,
  "createdAt": "2026-03-20T10:00:00"
}
```

### 5.7 支付通道详情
`GET /api/pay/channels/{id}`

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
  "status": 1
}
```

字段分组（按当前接口 DTO）：
- 必填字段（常见新增场景）：`supplierId`、`channelName`、`supplierProductId`、`rate`、`weight`、`priorityStatus`、`singleFee`、`status`
- 可选字段：`limitRules`、`openTimeRules`、`testAmount`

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

### 5.15 支付产品选项列表（下拉专用）
`GET /api/pay/products/options`

**无需参数**，返回所有**启用中**（status=1）的产品列表，用于「新增/编辑费率」弹窗中的产品下拉选择器。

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
| `todaySuccessCount` | long | 今日成功单数 |
| `todaySuccessAmount` | decimal | 今日成功金额（元） |
| `successRate1h` | string | 近1小时成功率，如 `"75%"` |

### 5.17 支付产品详情
`GET /api/pay/products/{id}`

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
  "minAmount": "100.00",
  "maxAmount": "50000.00",
  "status": 1
}
```

字段分组（按当前接口 DTO）：
- 必填字段（常见新增场景）：`productName`、`productIdentifier`、`status`
- 可选字段：`minAmount`（最低限额，元）、`maxAmount`（最高限额，元）、`iconCodes`、`limitRules`、`openTimeRules`
- 说明：`minAmount` / `maxAmount` 为 null 表示不限制；下单时若金额超出范围，接口返回 400

### 5.18 支付产品启停
`PUT /api/pay/products/{id}/status`

```json
{ "status": 1 }
```

### 5.19 删除支付产品
`DELETE /api/pay/products/{id}`

---

## 6. 代付管理（供应商 / 通道 / 产品）

> **路径规则**：代付管理资源以 `/api/withdraw/` 为前缀，与支付管理（`/api/pay/`）完全独立，使用独立的数据库表。

### 6.1 代付供应商选项列表（下拉专用）
`GET /api/withdraw/suppliers/options`

**无需参数**，返回所有启用中（status=1）的代付供应商，用于**新增/编辑代付通道**时选择所属供应商。secretKey 脱敏。

**响应示例**:
```json
[
  { "id": 1, "supplierName": "汇盈代付", "serviceName": "银行卡代付", "status": 1 }
]
```

### 6.1A 代付供应商 callbackType 可用值列表
`GET /api/withdraw/suppliers/callback-types`

**无需参数**，动态返回后端已注册的所有代付 `callbackType` 枚举值。前端新增/编辑供应商时用此接口动态渲染 `callbackType` 下拉，无需在前端硬编码。

**响应示例**:
```json
["huiying_df", "xinhe_df"]
```

### 6.2 代付供应商列表（分页）
`GET /api/withdraw/suppliers`

**查询参数**: pageNumber、pageSize、supplierName（模糊）、status

> 列表中 `secretKey` 脱敏为 `"***"`，详情接口返回完整值。

关键响应字段说明：

| 字段 | 说明 |
|---|---|
| `balance` | 平台侧记账余额（元，2位小数）。每笔代付订单**回调成功**时自动 `-= order.amount`，代表供应商为平台垫付后剩余的可用资金。可通过 `sync-balance` 接口用三方实时余额覆盖校正。 |
| `status` | 状态（1=启用，0=停用） |

### 6.2 代付供应商详情
`GET /api/withdraw/suppliers/{id}`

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

> **`callbackType` 枚举值说明**（代付）：
>
> | 值 | 对应三方 | 回调端点示例 | 回调方式 | 说明 |
> |----|---------|------------|---------|------|
> | `huiying_df` | 汇盈代付 | `/api/thirdparty/withdraw/huiying_df/callback` | POST form-urlencoded | status=success 为成功 |
> | `xinhe_df` | 信合汇通代付 | `/api/thirdparty/withdraw/xinhe_df/callback` | **GET** query string | status=3/4 为成功，6/7 为失败 |
> | `default` | 测试/未配置 | `/api/thirdparty/withdraw/callback` | POST JSON | 兜底实现，不调用真实三方 API |
>
> **动态获取可用值**：调用 `GET /api/withdraw/suppliers/callback-types` 获取后端当前已注册的全部 `callbackType`，无需前端硬编码。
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
> - 当前已实现余额查询的适配器：`xinhe_df`（GET，余额单位元）。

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

**无需参数**，返回所有启用中（status=1）的代付通道（含 supplierName），用于通道-产品关联、统计筛选等下拉场景。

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

### 6.7 代付通道详情
`GET /api/withdraw/channels/{id}`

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
- 可选字段：`limitRules`、`openTimeRules`、`testAmount`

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

**无需参数**，返回所有**启用中**（status=1）的代付产品列表，用于「新增/编辑费率」弹窗中的产品下拉选择器。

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

**查询参数**: pageNumber、pageSize、productName（模糊）、productIdentifier（模糊）、status

### 6.17 代付产品详情
`GET /api/withdraw/products/{id}`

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
  "minAmount": "100.00",
  "maxAmount": "50000.00",
  "status": 1
}
```

字段分组（按当前接口 DTO）：
- 必填字段（常见新增场景）：`productName`、`productIdentifier`、`status`
- 可选字段：`minAmount`（最低限额，元）、`maxAmount`（最高限额，元）、`iconCodes`、`limitRules`、`openTimeRules`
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

---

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

### 7.4 调账记录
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

### 7.5 预付记录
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
    "orderType": "withdraw",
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

字段说明同 9A.1，另增 `orderType` 字段（`pay`/`withdraw`）。

---

## 9. 机器人管理员

### 9.1 列表
`GET /api/robot-admins`

**查询参数**: pageNumber、pageSize、account（模糊）

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "airplaneAccount": "bot_001",
  "remark": "主群机器人",
  "createdAt": "2026-03-20T10:00:00"
}
```

### 9.2 新增
`POST /api/robot-admins`

```json
{ "airplaneAccount": "bot_001", "remark": "主群机器人" }
```

### 9.3 删除
`DELETE /api/robot-admins/{id}`

---

## 10. 系统管理

> **总台 vs 租户（角色与用户）**  
> - **列表**：超级管理员 `GET` 返回 **全库** 角色与用户（含各租户 + 系统级）；租户管理员仅 **本租户**。  
> - **超级管理员写角色**：`POST /api/system/roles` **无 `id`** 时创建 **系统级角色**（服务端 `tenant_id = null`）；**带 `id` 更新** 时，**仅允许** 更新原本就是系统级的角色（否则 **403**）。内置 **`super_admin`** 角色不可删、不可改状态（**403**）。  
> - **超级管理员写用户**：`POST /api/system/users` 新建用户为 **平台账号**（`tenant_id = null`），**`roleId` 必须是系统级角色**（`role.tenant_id = null`），否则 **403**。  
> - **租户管理员写用户**：不得将 **`super_admin`** 赋给新用户（**403**）。  
> - **用户启停 / 重置密码**：超级管理员可对 **任意** `admin_user` 调用 `PUT /api/system/users/{id}/status` 与 `PUT .../reset-password`（跨租户运维）；租户管理员仅可操作 **本租户** 用户。  
> 前端总台可在「角色管理」中区分展示：系统级角色（供平台账号使用）与租户角色（列表可见但超管不可编辑）；新建平台用户时 `roleId` 下拉仅展示系统级角色。

### 10.1 角色选项列表（下拉专用）
`GET /api/system/roles/options`

**无需参数**，返回所有启用中（status=1）的角色，用于**新增/编辑管理员**时的角色下拉选择。

**响应示例**:
```json
[
  { "id": 1, "roleName": "超级管理员", "roleCode": "super_admin", "status": 1 },
  { "id": 2, "roleName": "运营", "roleCode": "operator", "status": 1 }
]
```

### 10.2 角色列表（分页）
`GET /api/system/roles`

**查询参数**: pageNumber、pageSize、roleName（模糊）、roleCode（模糊）、status

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "roleName": "超级管理员",
  "roleCode": "super_admin",
  "status": 1,
  "createdAt": "2026-03-20T10:00:00"
}
```

### 10.2 新增角色
`POST /api/system/roles`（权限 `system.role.create`）

```json
{ "roleName": "运营", "roleCode": "operator", "status": 1 }
```

**说明**：租户管理员提交后角色归属 **当前租户**；超级管理员提交时创建 **系统级角色**（供平台账号绑定）。不要传 `id`，后端已忽略。

### 10.2A 更新角色
`PUT /api/system/roles/{id}`（权限 `system.role.update`）

```json
{ "roleName": "运营（改名）", "roleCode": "operator", "status": 1 }
```

**说明**：超级管理员 **仅允许** 更新系统级角色（`role.tenant_id = null`）；修改租户侧角色 → **403**。

### 10.3 角色启停
`PUT /api/system/roles/{id}/status`

```json
{ "status": 0 }
```

### 10.4 删除角色
`DELETE /api/system/roles/{id}`

### 10.5 用户列表
`GET /api/system/users`

**查询参数**: pageNumber、pageSize、username（模糊）、roleId、status

**响应示例**（`records` 内每条记录，不含密码字段）:
```json
{
  "id": 1,
  "tenantId": 1,
  "username": "admin",
  "roleId": 1,
  "roleName": "管理员",
  "roleCode": "admin",
  "merchantAccount": null,
  "status": 1,
  "lastLoginAt": "2026-03-20T15:00:00",
  "createdAt": "2026-03-01T10:00:00"
}
```

| 字段 | 说明 |
|---|---|
| `tenantId` | **租户管理员** 为具体租户 ID；**平台账号（超级管理员等）** 为 `null` |
| `merchantAccount` | **商户用户** 绑定的商户账号（`pay_merchant.account` / `withdraw_merchant.account`）；其他角色为 `null` |

### 10.6 新增用户
`POST /api/system/users`

此接口仅用于创建 **总台/租户级管理员**（如 admin、财务等）。**商户登录账号请使用 [§10.10 新增商户登录账号](#1010-新增商户登录账号)**，不要从这里创建。

```json
{ "username": "operator1", "password": "Pass@1234", "roleId": 2 }
```

**说明**：
- 租户管理员创建的用户归属 **当前租户**，`roleId` 须为本租户角色且 **不能** 为 `super_admin`。超级管理员创建 **平台用户**，`roleId` 须为 **系统级角色**（与内置 `super_admin` 等同为 `tenant_id` 空）；如需为指定租户创建用户，额外传 `tenantId`。
- 传入的 `roleId` 若对应 **系统级封印角色** `merchant_user` → 后端返回 `403 FORBIDDEN`: `merchant_user role must be assigned via POST /api/system/merchant-users`。
- 列表 `GET /api/system/roles` 与下拉 `GET /api/system/roles/options` 已经帮你过滤掉 `merchant_user`，正常流程下前端看不到它。

### 10.6.1 新增商户登录账号
`POST /api/system/merchant-users`

**权限**：`system.user.create`（与新建普通管理员一致）。

**请求体**：
```json
{
  "username": "merchant_u1",
  "password": "Pass@1234",
  "merchantAccount": "acct-001",
  "tenantId": null
}
```

**字段说明**：

| 字段 | 必填 | 说明 |
|---|---|---|
| `username` | ✅ | 登录用户名，租户维度唯一 |
| `password` | ✅ | 明文密码，后端以 SHA-256 存储 |
| `merchantAccount` | ✅ | 绑定商户账号，必须在目标租户下存在 **启用态** 的 `pay_merchant.account` 或 `withdraw_merchant.account`（至少一个），否则 `400 BAD_REQUEST` |
| `tenantId` | 超管必填 / 租户管理员忽略 | 超级管理员必须指定目标租户；租户管理员此字段被忽略，强制为自身租户 |

**响应**：与 [§10.5 用户列表](#105-用户列表) 中的单个元素同构；`roleCode = "merchant_user"`、`roleId` 为系统级固定 ID、`merchantAccount` 非空。

**为什么单独拉一个接口**：

- `merchant_user` 是 **系统级封印角色**（`tenant_id = NULL` 全局单例，类似 `super_admin`），权限固定为 9 条 `merchant.*`，不接受修改。
- 租户侧的角色列表 / 下拉中不返回该角色，避免租户管理员误选、误改、误删；创建商户登录账号走此独立端点，后端自动绑定到固定角色。
- 若前端同时拥有 `system.user.manage` 权限，建议在"用户管理"模块下单独列一个"商户登录账号"入口调用此接口。

**相关错误**：

| 场景 | HTTP | message |
|---|---|---|
| `merchantAccount` 为空 | 400 | `merchantAccount required` |
| `merchantAccount` 在目标租户没有启用商户 | 400 | `merchantAccount not bound to any enabled pay/withdraw merchant in tenant` |
| 超管调用未传 `tenantId` | 400 | `targetTenantId required when super admin creates merchant user` |
| 全局 `merchant_user` 角色缺失（未执行 migration） | 500 | `global merchant_user role not seeded; run db/migration-merchant-user.sql` |

### 10.7 用户启停
`PUT /api/system/users/{id}/status`

```json
{ "status": 0 }
```

### 10.8 重置用户密码（管理员操作）
`PUT /api/system/users/{id}/reset-password`

需要 `system.user.reset_password` 权限。**由管理员直接设置新密码，无需提供旧密码**，适用于用户忘记密码的场景。

```json
{ "newPassword": "NewPass@5678" }
```

> - **超级管理员**可对任意租户下的任意账号重置密码（跨租户运维）。
> - **租户管理员**只能重置**本租户内**的用户密码，操作其他租户用户返回 **403**。
> - 修改成功返回 `200`，无响应体。
>
> **另见 [1.3 修改当前用户密码](#13-修改当前用户密码)**：用户自行修改密码（需提供旧密码），总台和租户账号均可调用。

### 10.9 代理选项列表（下拉专用）
`GET /api/system/agents/options`

**无需参数**，返回所有启用中（status=1）的代理，用于**新增/编辑商户**时的代理下拉选择。

**响应示例**:
```json
[
  { "id": 1, "account": "agent001", "balance": 5000.00, "status": 1 }
]
```

### 10.10 代理列表（分页）
`GET /api/system/agents`

**查询参数**: pageNumber、pageSize、account（模糊）、status

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "account": "agent001",
  "balance": 5000.00,
  "status": 1,
  "createdAt": "2026-03-20T10:00:00"
}
```

### 10.10 新增代理
`POST /api/system/agents`（权限 `system.agent.create`）

```json
{ "account": "agent001", "balance": 0, "status": 1 }
```

### 10.11 代理启停
`PUT /api/system/agents/{id}/status`

```json
{ "status": 1 }
```

### 10.12 删除代理
`DELETE /api/system/agents/{id}`

---

## 11. 配置中心（System Config）

配置项分为两个作用域：

- **平台级（`scope=platform`）**：影响整个系统的全局配置（如机器人总开关、登录失败锁定阈值），仅总台超管可读写，权限码 `system.config.platform_manage`。
- **租户级（`scope=tenant`）**：每个租户独立维护（如本租户的回调超时时长、通知频率），由租户管理员维护，权限码 `system.config.tenant_manage`。

> **认证说明**：所有配置中心接口（含读接口）均需要有效 JWT。未登录访问返回 **401**。
>
> **权限**：
> - `/api/system/config/platform/**` 需要 `system.config.platform_manage`（仅 super_admin 可持有）。
> - `/api/system/config/tenant/**` 需要 `system.config.tenant_manage`（租户 admin 默认拥有）。

### 配置项数据结构

```json
{
  "id": 1,
  "scope": "platform",                   // platform / tenant
  "tenantId": null,                       // platform 时为 null；tenant 时为本租户 id
  "configGroup": "feature",               // 分组：feature / limit / notify / security / display / general
  "configKey": "feature.telegram_bot_enabled",
  "configName": "Telegram 机器人总开关",   // 中文展示名
  "configValue": "true",                  // 字符串形式存储；前端按 valueType 解析
  "valueType": "boolean",                 // boolean / int / decimal / string / json
  "defaultValue": "true",                 // 用于"恢复默认"按钮
  "description": "关闭后所有租户机器人停止运行",
   "uiWidget": "switch",
   // 前端控件类型：text/textarea/number/password/radio/select/switch/time/json
   "uiOptions": null,
   // radio/select 候选项 JSON 字符串：[{label,value}]
   "uiProps": "{\"min\":1,\"max\":10}",
   // 控件属性 JSON 字符串：placeholder/min/max/step/unit...
  "sensitive": 0,                          // 1 = 敏感，列表脱敏为 ***
  "sortOrder": 110,                        // 组内排序
  "updatedByUsername": "superadmin",
  "updatedAt": "2026-05-06T10:00:00",
  "createdAt": "2026-05-06T10:00:00"
}
```

> **类型校验**：upsert 时后端按 `valueType` 校验 `configValue`。`boolean` 仅接受 `"true"/"false"`，`int` 必须是整数，`decimal` 必须是合法 BigDecimal，`json` 必须是合法 JSON，校验失败返回 **400**。

### 平台级配置（仅总台超管）

| Method | Path | 说明 |
|---|---|---|
| GET    | `/api/system/config/platform?group={group}` | 列表，可按 `group` 过滤 |
| GET    | `/api/system/config/platform/{configKey}` | 详情；不存在返回 **404** |
| POST   | `/api/system/config/platform` | 新增/更新（按 `configKey` upsert） |
| PUT    | `/api/system/config/platform/{configKey}/reset` | 恢复默认值（写回 `defaultValue`） |
| DELETE | `/api/system/config/platform/{configKey}` | 删除 |

### 租户级配置（租户管理员）

| Method | Path | 说明 |
|---|---|---|
| GET    | `/api/system/config/tenant?group={group}` | 列表（仅本租户） |
| GET    | `/api/system/config/tenant/{configKey}` | 详情 |
| POST   | `/api/system/config/tenant` | 新增/更新 |
| PUT    | `/api/system/config/tenant/{configKey}/reset` | 恢复默认值 |
| DELETE | `/api/system/config/tenant/{configKey}` | 删除 |

### 上传请求体

```json
{
  "configKey": "feature.bot_quote_reply",
  "configValue": "true",
  "configGroup": "feature",
  "configName": "机器人引用回复",
  "valueType": "boolean",
  "defaultValue": "true",
  "description": "关闭后机器人不再使用 Telegram 引用模式",
   "uiWidget": "switch",
   "uiOptions": null,
   "uiProps": null,
  "sensitive": 0,
  "sortOrder": 100
}
```

> 已存在记录时仅 `configValue`
>
必传，元数据字段（group/name/type/default/description/uiWidget/uiOptions/uiProps/sensitive/sortOrder）不传则保持原值。首次创建建议把元数据填全，方便其他管理员理解配置含义。

### 默认平台级配置（schema 自带 9 条）

| 分组 | configKey | 类型 | 默认值 | 说明 |
|---|---|---|---|---|
| feature  | `feature.telegram_bot_enabled` | boolean | `true`  | Telegram 机器人总开关 |
| feature  | `feature.auto_cancel_enabled`  | boolean | `true`  | 代付自动撤单总开关 |
| feature  | `feature.google_2fa_required`  | boolean | `false` | 总台登录是否强制 Google 2FA |
| security | `security.login_max_failures` | int | `5` | 登录失败 N 次后锁 IP |
| security | `security.login_lock_minutes` | int | `30` | IP 锁定时长（分钟） |
| security | `security.api_rate_limit_per_minute` | int | `60` | 单 IP 每分钟请求上限 |
| notify   | `notify.callback_max_retries` | int | `5` | 商户回调最大重试次数 |
| notify   | `notify.callback_retry_intervals` | json | `[60,180,600,1800,3600]` | 重试间隔秒数 |
| notify   | `notify.supplier_callback_timeout_minutes` | int | `60` | 三方回调超时分钟 |

---

## 12. 机器人配置

### 12.1 配置列表
`GET /api/system/robots`

**响应示例**（数组，每项）:
```json
{
  "id": 1,
  "robotName": "主群机器人",
  "token": "bot:token_xxx",
  "internalGroupId": 12345678,
  "status": "running",
  "dailyCutTime": "00:00:00",
  "reminderIntervalHours": 1,
  "enableRepair": 1,
  "createdAt": "2026-03-20T10:00:00"
}
```

### 12.2 配置详情
`GET /api/system/robots/{id}`

### 12.3 新增 / 更新配置
`POST /api/system/robots`

```json
{
  "id": null,
  "robotName": "主群机器人",
  "token": "bot:token_xxx",
  "internalGroupId": 12345678,
  "status": "running",
  "dailyCutTime": "00:00:00",
  "reminderIntervalHours": 1,
  "sendFeeRateChange": 1,
  "enableAdSending": 0,
  "enableRepair": 1,
  "forwardSupplierReplyToMerchant": 0
}
```

### 12.4 删除配置
`DELETE /api/system/robots/{id}`

---

## 13. 系统安全

### 13.1 锁定 IP
`POST /api/security/ip-lock`

```json
{ "ip": "1.2.3.4", "lockedMinutes": 60 }
```
或指定截止时间:
```json
{ "ip": "1.2.3.4", "lockedUntil": "2026-03-20T10:00:00" }
```

### 13.2 查询 IP 锁定状态
`GET /api/security/ip-lock`

**查询参数**: ip（如 `1.2.3.4`）

**响应**:
```json
{ "ip": "1.2.3.4", "lockedUntil": "2026-03-20T10:00:00", "remainingSeconds": 3600 }
```

### 13.3 解锁 IP
`DELETE /api/security/ip-lock/{ip}`

---

## 14. 系统监控

### 14.1 登录日志
`GET /api/monitor/login-logs`

**查询参数**: pageNumber、pageSize、username（模糊）、ip（模糊）、loginType（success/fail）、userType、startAt、endAt

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "username": "admin",
  "ip": "127.0.0.1",
  "location": "本地",
  "osName": "Mac OS X",
  "loginType": "success",
  "userType": "admin",
  "loginAt": "2026-03-20T15:00:00",
  "createdAt": "2026-03-20T15:00:00"
}
```

### 14.2 操作日志
`GET /api/monitor/op-logs`

**查询参数**: pageNumber、pageSize、username（模糊）、ip（模糊）、bizType、opStatus（success/fail）、startAt、endAt

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "username": "admin",
  "ip": "127.0.0.1",
  "bizType": "merchant.create",
  "bizDescription": "create merchant",
  "opStatus": "success",
  "requestParams": "{\"account\":\"merchant001\"}",
  "operatedAt": "2026-03-20T15:00:00"
}
```

### 14.3 IP 锁定列表
`GET /api/monitor/ip-locks`

**查询参数**: pageNumber、pageSize、ip（模糊）

**响应示例**（`records` 内每条记录）:
```json
{
  "id": 1,
  "ip": "1.2.3.4",
  "lockedUntil": "2026-03-20T18:00:00",
  "operatorUserId": 1,
  "createdAt": "2026-03-20T15:00:00"
}
```

---

## 15. 商户端（Merchant Portal）

> **使用对象**：商户方的运营/财务人员（**非** 平台总台、**非** 租户管理员）。
>
> **角色**：`role_code = merchant_user`（新增）。此角色**只能**访问 `/api/merchant/**` 下的接口，**无法** 访问 `/api/pay/**`、`/api/withdraw/**`、`/api/system/**` 等后台接口（访问返回 **403**）。
>
> **账号与商户的绑定**：
> - `merchant_user` 是 **系统级封印角色**（`tenant_id = NULL` 单例，权限固定为 9 条 `merchant.*`），租户侧的角色列表 / 下拉 **不返回** 该角色。
> - 创建商户登录账号的唯一入口是 [§10.6.1 新增商户登录账号](#1061-新增商户登录账号) `POST /api/system/merchant-users`（不要尝试通过 `/api/system/users` 创建；那条路径会拒绝 `merchant_user` roleId）。
> - 创建时后端校验 **目标租户下** 存在 `account = merchantAccount` 且 `status = 1` 的 `pay_merchant` 或 `withdraw_merchant`（至少一个）。
> - 同一租户下，若 `pay_merchant.account` 与 `withdraw_merchant.account` 同名，则视为同一商业实体，该商户用户将 **同时** 看到其代收 / 代付数据。
> - 登录时后端会再次实时校验：绑定的 `pay_merchant` / `withdraw_merchant` 至少仍有一个为启用状态；未绑定或均已禁用时返回明确中文提示（见 §1.1 登录失败表）。JWT 存活期内，若所绑商户被禁用，**无需等 JWT 过期即刻生效**，下一次请求返回 `401` 及对应中文 `message`。

### 15.0 控制台路由决策树（补充）

商户用户登录后，`GET /api/auth/me` 响应会带 `roleCode = "merchant_user"` 以及非空的 `merchantAccount` 字段，前端据此跳转至 **商户控制台**：

```
POST /api/auth/login
  ├─ roleCode == "super_admin"   →  超级管理员总台
  ├─ roleCode == "merchant_user" →  商户控制台（仅 /api/merchant/**）
  └─ 其他                        →  租户管理控制台
```

> **商户控制台** 仅包含：首页概览（余额/今日订单）、代收订单、代付订单、资金流水、账户设置（IP 白名单 / 重置开放 API 密钥 / 修改密码）。不应展示供应商、通道、产品、代理、系统配置等平台级入口。

### 15.1 权限码

商户角色专属权限，均以 `merchant.` 开头；不应授予给 `admin` / `super_admin` 等后台角色。

| 权限码 | 名称 | 覆盖接口 |
|---|---|---|
| `merchant.self.view` | 查看商户自身信息 | GET /api/merchant/self |
| `merchant.self.manage` | 修改商户自助字段 | PUT /api/merchant/self/ip-whitelist |
| `merchant.self.secret_key` | 重置开放 API 密钥 | POST /api/merchant/self/secret-key |
| `merchant.order.view` | 查看代收订单 | GET /api/merchant/orders/pay、/api/merchant/orders/pay/{platformOrderNo} |
| `merchant.withdraw.view` | 查看代付订单 | GET /api/merchant/orders/withdraw、/api/merchant/orders/withdraw/{platformOrderNo} |
| `merchant.ledger.view` | 查看资金流水 | GET /api/merchant/ledger |
| `merchant.bill.view` | 查看账单 | 预留，暂未实现 |

### 15.2 查看商户自身信息与余额

`GET /api/merchant/self`  
**权限**：`merchant.self.view`。

**响应示例**：
```json
{
  "username": "merchant_u1",
  "merchantAccount": "acct-001",
  "tenantId": 1,
  "payMerchantId": 1,
  "payMerchantName": "示例代收商户",
  "payBalance": 10000.00,
  "payRemindAmount": 500.00,
  "payOrderEnabled": 1,
  "payOrderIpWhitelist": "1.2.3.4,5.6.7.8",
  "withdrawMerchantId": 2,
  "withdrawMerchantName": "示例代付商户",
  "withdrawBalance": 5000.00,
  "withdrawRemindAmount": 200.00,
  "withdrawOrderEnabled": 1,
  "withdrawOrderIpWhitelist": null
}
```

> 若商户仅绑定了代收或代付单侧，另一侧的全部字段为 `null`。前端应据此隐藏相应模块。

### 15.3 更新 IP 白名单

`PUT /api/merchant/self/ip-whitelist`  
**权限**：`merchant.self.manage`。

**请求体**：
```json
{ "side": "pay", "ipWhitelist": "1.2.3.4,5.6.7.8" }
```

以英文逗号分隔 IPv4 列表；传空串或 `null` 表示不做限制。

### 15.4 重置开放 API 密钥

`POST /api/merchant/self/secret-key`  
**权限**：`merchant.self.secret_key`。

**请求体**：
```json
{ "side": "pay", "googleCode": "" }
```

- `googleCode` 预留给后续的 Google Authenticator 二次认证，当前未启用，可传空。
- 响应返回 **一次性** 明文新密钥，前端应立刻引导商户复制/下载，页面刷新后无法再次获取完整明文。

**响应**：
```json
{ "secretKey": "c0ffee...<48 hex chars>" }
```

### 15.6 代收订单列表

`GET /api/merchant/orders/pay`  
**权限**：`merchant.order.view`。

| 查询参数 | 类型 | 说明 |
|---|---|---|
| `pageNumber` | long | 默认 1 |
| `pageSize` | long | 默认 20 |
| `platformOrderNo` | string | 精确匹配 |
| `merchantOrderNo` | string | 精确匹配 |
| `status` | string | `pending` / `success` / `failed` / `expired` |
| `amountMin` / `amountMax` | decimal | 金额区间（闭区间） |
| `startAt` / `endAt` | ISO datetime | `created_at` 闭区间范围（含两端） |

**响应** `records` 单条：
```json
{
  "id": 1001,
  "platformOrderNo": "P20260401001",
  "merchantOrderNo": "MCH-001",
  "productId": 1,
  "amount": 100.00,
  "merchantRate": 0.0100,
  "fee": 1.00,
  "status": "success",
  "isTest": 0,
  "failReason": null,
  "callbackAt": "2026-04-01T15:00:00",
  "createdAt": "2026-04-01T14:59:00",
  "updatedAt": "2026-04-01T15:00:00"
}
```

> **与 `/api/pay/orders` 的差异**：商户侧响应 **隐藏** `cost`、`agentRate`、`agentCommission`、`income`、`supplierId`、`channelId`、`agentId`、`tenantId` 等平台毛利字段，避免泄露内部成本与分润。

### 15.7 代收订单详情

`GET /api/merchant/orders/pay/{platformOrderNo}`  
**权限**：`merchant.order.view`。

非本商户订单返回 `404 NOT_FOUND`（`message: "pay order not found"`），不暴露是否存在。

### 15.9 代付订单列表

`GET /api/merchant/orders/withdraw`  
**权限**：`merchant.withdraw.view`。

查询参数与 15.6 相同。

**响应** `records` 单条：
```json
{
  "id": 2001,
  "platformOrderNo": "W20260401001",
  "merchantOrderNo": "WDR-001",
  "productId": 2,
  "amount": 500.00,
  "merchantRate": 0.0050,
  "fee": 2.50,
  "bankName": "招商银行",
  "accountName": "张三",
  "accountNo": "6222****0123",
  "status": "success",
  "isTest": 0,
  "failReason": null,
  "callbackAt": "2026-04-01T15:01:00",
  "createdAt": "2026-04-01T14:59:30",
  "updatedAt": "2026-04-01T15:01:00"
}
```

> `accountNo` 做 **部分脱敏**：保留前 4 位 + 后 4 位，中间 `****`。若原账号长度 ≤ 8 位则原样返回。

### 15.10 代付订单详情

`GET /api/merchant/orders/withdraw/{platformOrderNo}` — 权限 `merchant.withdraw.view`，非本商户订单 `404 NOT_FOUND`。

### 15.11 资金流水

`GET /api/merchant/ledger`  
**权限**：`merchant.ledger.view`。

仅返回 `owner_type ∈ {pay_merchant, withdraw_merchant}` 且 `owner_id` = 当前商户 ID 的流水。

| 查询参数 | 类型 | 说明 |
|---|---|---|
| `pageNumber` / `pageSize` | long | 分页 |
| `side` | string | `pay` / `withdraw` / 留空表示两侧 |
| `bizType` | string | `pay_credit` / `withdraw_deduct` / `withdraw_refund` / `manual_adjust` / `prepay` |
| `bizRef` | string | 模糊匹配业务单号 |
| `startAt` / `endAt` | ISO datetime | `operated_at` 范围 |

**响应** `records` 单条：
```json
{
  "id": 5001,
  "ownerType": "pay_merchant",
  "flowType": "credit",
  "amountBefore": 10000.00,
  "amountChange": 99.00,
  "amountAfter": 10099.00,
  "bizType": "pay_income",
  "bizRef": "P20260401001",
  "operatedAt": "2026-04-01T15:00:00"
}
```

> 商户侧 **不透出** 操作人（operator）信息，避免暴露租户内部账号。

### 15.12 常见错误

| 场景 | HTTP | `code` | `message` |
|---|---|---|---|
| 商户用户访问 `/api/pay/**`、`/api/withdraw/**`、`/api/system/**` | 403 | FORBIDDEN | permission denied |
| 后台用户（非 `merchant_user`）访问 `/api/merchant/**` | 403 | FORBIDDEN | permission denied |
| 访问未绑定一侧的 `side`（如仅绑定 pay，却操作 withdraw） | 403 | FORBIDDEN | merchant not bound |
| 商户订单不属于当前登录商户 | 404 | NOT_FOUND | pay/withdraw order not found |
| 绑定商户被禁用后携旧 JWT 访问 | 401 | UNAUTHORIZED | merchant disabled |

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
