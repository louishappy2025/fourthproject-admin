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
