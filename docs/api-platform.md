> [← 返回总览](../frontend_integration.md)

# 总台管理（仅超级管理员）

## 1A. 租户管理（仅超级管理员）

基础路径：`/api/platform/tenants`  
**角色要求**：`super_admin`。

### 1A.1 分页列表
`GET /api/platform/tenants`

示例：`GET /api/platform/tenants?pageNumber=1&pageSize=20&tenantCode=&tenantName=&status=`

### 1A.2 新增或编辑
`POST /api/platform/tenants`

**请求体字段说明**：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | Long | 编辑时必填，新建时不传 | 租户 ID |
| `tenantCode` | String | ✅ | 租户唯一编码（如 `t001`） |
| `tenantName` | String | ✅ | 租户名称 |
| `systemName` | String | ✅ | **系统名称**，登录后前端左上角展示（如「风叶四方支付系统」） |
| `domain` | String | ✅ | **访问域名**（如 `admin.example.com`），全局唯一，前端据此识别当前租户 |
| `apiDomain` | String | 否 | **租户专属 API 网关域名**（如 `https://api.example.com`）；不填则使用平台全局默认。商户端 API 请求会优先走此域名 |
| `status` | Integer | 否 | 1=启用，0=禁用；新建时不传默认 1 |
| `initAdminUsername` | String | 新建时✅ | 初始管理员账号 |
| `initAdminPassword` | String | 新建时✅ | 初始管理员密码（明文，后端 SHA-256 存储） |

**新建租户**（不带 `id`）请求体示例：

```json
{
  "tenantCode": "t001",
  "tenantName": "示例租户",
  "systemName": "示例租户管理系统",
  "domain": "admin.example.com",
  "apiDomain": "https://api.example.com",
  "status": 1,
  "initAdminUsername": "admin",
  "initAdminPassword": "Admin@123"
}
```

> 服务端创建租户时会自动完成以下步骤（单事务）：
> 1. 创建租户记录；
> 2. 创建**该租户专属**的 `admin` 角色（`role.tenant_id = 新租户ID`，`role_code = "admin"`）；
> 3. 将系统全部 **78 条租户业务权限**批量绑定到该角色；
> 4. 创建初始管理员账号并绑定上述角色（密码 SHA-256 存储）。

**编辑租户**（带 `id`）请求体示例：

```json
{
  "id": 1,
  "tenantCode": "t001",
  "tenantName": "示例租户（改名）",
  "systemName": "新系统名称",
  "domain": "admin.example.com",
  "apiDomain": "https://api.example.com",
  "status": 1
}
```

**成功响应**（新建/编辑均返回当前租户完整信息）：

```json
{
  "id": 1,
  "tenantCode": "t001",
  "tenantName": "示例租户",
  "systemName": "示例租户管理系统",
  "domain": "admin.example.com",
  "apiDomain": "https://api.example.com",
  "status": 1,
  "statusName": "启用",
  "createdAt": "2026-09-25T20:00:00",
  "updatedAt": "2026-09-25T20:00:00",
  "initAdminUsername": "admin"
}
```

> `initAdminUsername` 仅新建时返回（方便超管记录），编辑时为 `null`。

**常见错误**：

| HTTP | message | 说明 |
|---|---|---|
| 400 | 系统名称不能为空 | `systemName` 为空或未传 |
| 400 | 域名不能为空 | `domain` 为空或未传 |
| 400 | 该域名已被其他租户使用，请更换 | `domain` 与已有租户冲突 |

### 1A.3 启用/禁用
`PUT /api/platform/tenants/{id}/status`  
请求体：`{ "status": 1 }` 或 `0`（以服务端约定为准）。

### 1A.4 删除
`DELETE /api/platform/tenants/{id}`
