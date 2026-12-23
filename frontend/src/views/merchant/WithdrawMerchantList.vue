<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>代付商户</h2>
      <div class="page-title-bar-actions">
        <el-button v-if="canExport" :loading="exporting" @click="onExport">导出 Excel</el-button>
        <el-button v-if="canCreateMerchantUser" type="success" :icon="Plus" @click="merchantUserDialogRef?.open()">新增商户账号</el-button>
        <el-button v-if="canCreate" type="primary" :icon="Plus" @click="openForm(null)">新增代付商户</el-button>
      </div>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="账号">
        <el-input v-model="query.account" placeholder="请输入账号" clearable style="width: 160px" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 100px">
          <el-option label="启用" :value="1" />
          <el-option label="禁用" :value="0" />
        </el-select>
      </el-form-item>
      <el-form-item label="代理">
        <el-select v-model="query.agentId" placeholder="全部" clearable filterable style="width: 160px">
          <el-option v-for="a in agentOptions" :key="a.id" :label="a.account" :value="a.id" />
        </el-select>
      </el-form-item>
    </SearchBar>

    <div v-if="stats" class="summary-row">
      <div class="summary-item">
        <div class="summary-label">商户数</div>
        <div class="summary-value">{{ stats.total }}</div>
      </div>
      <div class="summary-item">
        <div class="summary-label">余额汇总</div>
        <div class="summary-value amount-green">{{ formatCnyYuan(stats.totalBalance) }}</div>
      </div>
      <div class="summary-item">
        <div class="summary-label">U 欠款汇总</div>
        <div class="summary-value amount">{{ formatBackendUsdt(stats.totalPrepayUsdt) }}</div>
      </div>
    </div>

    <div class="table-card">
      <PageTable class="withdraw-merchant-table" :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="账号" prop="account" min-width="130" show-overflow-tooltip />
        <el-table-column label="商户名称" prop="merchantName" min-width="140" show-overflow-tooltip />
        <el-table-column label="代理" prop="agentName" min-width="100" show-overflow-tooltip />
        <el-table-column label="分组" prop="groupName" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ row.groupName || '-' }}</template>
        </el-table-column>
        <el-table-column label="状态" min-width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status ? 'success' : 'danger'" size="small">{{ row.status ? '启用' : '禁用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="接单" min-width="70" align="center">
          <template #default="{ row }">
            <el-tag :type="row.orderEnabled ? 'success' : 'info'" size="small">{{ row.orderEnabled ? '开' : '关' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="实时通知" min-width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.realtimeEnabled ? 'success' : 'info'" size="small">{{ row.realtimeEnabled ? '开' : '关' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="手动提交" min-width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.manualSubmitEnabled ? 'success' : 'info'" size="small">{{ row.manualSubmitEnabled ? '开' : '关' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="订单反查" min-width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.reverseQueryEnabled ? 'success' : 'info'" size="small">{{ row.reverseQueryEnabled ? '开' : '关' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="余额" prop="balance" min-width="100" align="right">
          <template #default="{ row }">{{ formatCnyYuan(row.balance) }}</template>
        </el-table-column>
        <el-table-column label="USDT 欠款" prop="prepayUsdt" min-width="110" align="right">
          <template #default="{ row }">
            <span v-if="row.prepayUsdt != null && row.prepayUsdt > 0" class="prepay-debt">{{ formatBackendUsdt(row.prepayUsdt) }}</span>
            <span v-else-if="row.prepayUsdt != null">0</span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="今日成功金额" prop="todaySuccessAmount" min-width="120" align="right">
          <template #default="{ row }">
            <span v-if="row.todaySuccessAmount != null" class="today-amount">{{ formatCnyYuan(row.todaySuccessAmount) }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="今日平台收益" prop="todayPlatformIncome" min-width="120" align="right">
          <template #default="{ row }">
            <span v-if="row.todayPlatformIncome != null" class="today-income">{{ formatCnyYuan(row.todayPlatformIncome) }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="近1h成功率" prop="last1hSuccessRate" min-width="100" align="center">
          <template #default="{ row }">
            <span v-if="row.last1hSuccessRate != null" :class="row.last1hSuccessRate >= 80 ? 'rate-good' : row.last1hSuccessRate >= 50 ? 'rate-warn' : 'rate-bad'">
              {{ row.last1hSuccessRate.toFixed(1) }}%
            </span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="备注" prop="remark" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="text-muted">{{ row.remark || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="320" fixed="right" align="center" class-name="merchant-op-col">
          <template #default="{ row }">
            <div class="table-actions table-actions--wrap">
              <el-button text type="primary" size="small" @click="router.push(`/withdraw/merchants/${row.id}`)">详情</el-button>
              <el-button v-if="canUpdate" text type="primary" size="small" @click="openForm(row)">编辑</el-button>
              <el-button
                v-if="canUpdate"
                text
                type="info"
                size="small"
                @click="openRemarkDialog(row)"
              >备注</el-button>
              <el-dropdown
                v-if="hasMoreActions(row)"
                trigger="click"
                @command="(cmd: string) => handleRowCommand(cmd, row)"
              >
                <el-button text type="primary" size="small">
                  更多<el-icon style="margin-left:2px"><ArrowDown /></el-icon>
                </el-button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item v-if="canViewApiInfo" command="apiInfo">对接信息</el-dropdown-item>
                    <el-dropdown-item v-if="canResetSecret" command="resetSecret">重置密钥</el-dropdown-item>
                    <el-dropdown-item v-if="hasDfAdminAccess" command="dfAdmin">管理员</el-dropdown-item>
                    <el-dropdown-item v-if="canUpdate" command="resetPassword">重置密码</el-dropdown-item>
                    <el-dropdown-item v-if="canLoginWhitelist" command="loginWhitelist">登录白名单</el-dropdown-item>
                    <el-dropdown-item v-if="canUpdate" command="resetGoogle">重置谷歌</el-dropdown-item>
                    <el-dropdown-item v-if="canDelete" command="delete" class="dropdown-item-danger">删除</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </div>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <!-- 备注弹窗 -->
    <el-dialog v-model="remarkDialogVisible" title="修改备注" width="400px" :close-on-click-modal="false">
      <el-form label-width="60px">
        <el-form-item label="备注">
          <el-input v-model="remarkText" type="textarea" :rows="3" placeholder="留空则清空备注" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="remarkDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="remarkSaving" @click="handleSaveRemark">保存</el-button>
      </template>
    </el-dialog>

    <!-- 对接信息弹窗 -->
    <el-dialog v-model="apiInfoDialogVisible" title="代付商户对接信息" width="620px" :close-on-click-modal="false">
      <div v-loading="apiInfoLoading" class="api-info-body">
        <template v-if="apiInfo">
          <el-alert type="warning" title="含 API 密钥等敏感信息，请勿外泄" :closable="false" show-icon style="margin-bottom: 16px" />
          <div class="api-info-rows">
            <div class="api-info-row">
              <span class="api-info-label">商户号</span>
              <span class="api-info-value mono">{{ apiInfo.account }}</span>
            </div>
            <div class="api-info-row">
              <span class="api-info-label">商户名称</span>
              <span class="api-info-value">{{ apiInfo.merchantName }}</span>
            </div>
            <div class="api-info-row">
              <span class="api-info-label">API 密钥</span>
              <span class="api-info-value mono secret">{{ apiInfo.secretKey }}</span>
            </div>
            <div class="api-info-row">
              <span class="api-info-label">代付网关</span>
              <span class="api-info-value mono">{{ apiInfo.withdrawApiGateway }}</span>
            </div>
            <div class="api-info-row">
              <span class="api-info-label">下单地址</span>
              <span class="api-info-value mono">{{ apiInfo.orderUrl || '-' }}</span>
            </div>
            <div class="api-info-row">
              <span class="api-info-label">查询地址</span>
              <span class="api-info-value mono">{{ apiInfo.queryUrl || '-' }}</span>
            </div>
            <div class="api-info-row">
              <span class="api-info-label">平台 IP</span>
              <span class="api-info-value mono">{{ apiInfo.serverIp }}</span>
            </div>
            <div class="api-info-row">
              <span class="api-info-label">回调 IP</span>
              <span class="api-info-value mono">{{ apiInfo.callbackIp || apiInfo.serverIp }}</span>
            </div>
            <div class="api-info-row">
              <span class="api-info-label">通道编码</span>
              <span class="api-info-value mono">{{ formatChannelCodes(apiInfo.channelCodes) }}</span>
            </div>
          </div>
          <p class="api-info-hint">商户需将回调 IP 加入白名单；下单时 productId 传通道编码。</p>
        </template>
      </div>
      <template #footer>
        <el-button v-if="canResetSecret" type="warning" :disabled="!apiInfo" :loading="resettingSecret" @click="resetSecretFromInfo">重置密钥</el-button>
        <el-button @click="apiInfoDialogVisible = false">关闭</el-button>
        <el-button type="primary" :disabled="!apiInfo" @click="copyAllApiInfo">一键复制</el-button>
      </template>
    </el-dialog>
    <MerchantNewSecretDialog ref="newSecretDialogRef" />

    <!-- 新增/编辑弹窗 -->
    <el-dialog
      v-model="dialogVisible"
      :title="isEdit ? '编辑代付商户' : '新增代付商户'"
      width="640px"
      :close-on-click-modal="false"
    >
      <div class="merchant-form-scroll">
      <el-form ref="formRef" v-loading="formLoading" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="账号" prop="account">
          <el-input v-model="form.account" placeholder="请输入账号" :disabled="isEdit" />
        </el-form-item>
        <el-form-item label="商户名称" prop="merchantName">
          <el-input v-model="form.merchantName" placeholder="请输入商户名称" />
        </el-form-item>
        <el-form-item label="代理">
          <el-select v-model="form.agentId" filterable clearable placeholder="选填" style="width: 100%">
            <el-option v-for="a in agentOptions" :key="a.id" :label="a.account" :value="a.id" />
          </el-select>
          <div class="form-hint">更换代理时，按点数代理的佣金不能高于该商户已绑定产品的最低费率，按比例代理的单笔费须小于该商户的最低单笔费。商户实际扣费不变。</div>
        </el-form-item>
        <el-form-item label="商户分组">
          <el-select v-model="form.groupId" filterable clearable placeholder="不分组" style="width: 100%">
            <el-option v-for="g in groupOptions" :key="g.id" :label="g.groupName" :value="g.id" />
          </el-select>
          <div class="form-hint">分组通道作为备用路由，优先级低于商户自身绑定</div>
        </el-form-item>
        <el-form-item label="IP 白名单">
          <el-input v-model="form.orderIpWhitelist" placeholder="多个IP用逗号分隔" />
        </el-form-item>
        <el-form-item label="提醒金额">
          <el-input-number v-model="form.remindAmount" :min="0" :precision="2" style="width: 100%" />
        </el-form-item>
        <el-form-item label="通知人员">
          <el-input v-model="form.notifyPersons" placeholder="逗号分隔，如 张三,李四" />
        </el-form-item>
        <el-form-item label="飞机群ID">
          <el-input v-model="form.airplaneGroupIds" placeholder="逗号分隔，如 100 或 -100123456789" />
          <div class="form-hint">多个群 ID 用英文逗号分隔；勿与供应商配置中的群 ID 字段混用</div>
        </el-form-item>
        <el-form-item label="U充值上浮">
          <el-input v-model="form.usdtMarkup" placeholder="如 0.10" style="width: 100%" />
          <div class="form-hint">商户 U 充值实际汇率 = 系统底价 + 此上浮；代理加价在代理配置中维护</div>
        </el-form-item>
        <el-form-item label="超时撤单(分)">
          <el-input-number v-model="form.cancelTimeoutMinutes" :min="0" :precision="0" style="width: 100%" placeholder="0 表示不做超时处理" />
          <div class="form-hint">0 表示不做超时处理，没有系统默认时间。未提交通道的订单超时后自动撤单退款；已提交通道的订单只在通道群发起驳回，不改状态、不退款。系统关闭「代付超时自动处理」时不生效。修改后只对之后提交的订单重新计时。</div>
        </el-form-item>
        <el-form-item label="驳回超时(秒)">
          <el-input-number v-model="form.autoRejectSeconds" :min="0" :precision="0" style="width: 100%" />
          <div class="form-hint">已建单、尚未提交的订单超过该秒数无进展时自动驳回，退回余额并通知商户。0 表示不启用。指定金额规则命中时用规则里的秒数；本项为 0 时，没命中规则的订单不自动驳回。</div>
        </el-form-item>
        <el-form-item label="指定驳回">
          <div class="reject-rules">
            <div v-for="(rule, index) in rejectRules" :key="rule.key" class="reject-rule">
              <div class="reject-rule-head">
                <span>规则 {{ index + 1 }}</span>
                <el-button text size="small" :disabled="index === 0" @click="moveRejectRule(index, -1)">上移</el-button>
                <el-button text size="small" :disabled="index === rejectRules.length - 1" @click="moveRejectRule(index, 1)">下移</el-button>
                <el-button text type="danger" size="small" @click="removeRejectRule(index)">删除</el-button>
              </div>
              <div class="reject-rule-row">
                <el-input v-model="rule.minAmount" :placeholder="`下限，留空不限，单位${moneyUnit()}`" />
                <el-input v-model="rule.maxAmount" :placeholder="`上限，留空不限，单位${moneyUnit()}`" />
              </div>
              <el-input v-model="rule.fixedText" placeholder="固定金额，如 500, 1000，留空表示不按固定金额" />
              <div class="reject-rule-seconds">
                <el-input-number v-model="rule.seconds" :min="1" :max="604800" :precision="0" :step="60" style="width: 180px" />
                <span>秒后驳回</span>
              </div>
            </div>
            <el-button size="small" :disabled="rejectRules.length >= 20" @click="addRejectRule">添加规则</el-button>
            <div class="form-hint">按从上到下取第一条命中的规则，区间重叠时把更具体的放前面。每条至少填区间或固定金额，都填时命中任意一个即可。最多 20 条。修改只影响之后新建的订单。</div>
          </div>
        </el-form-item>
        <el-form-item label="延迟下限">
          <el-input v-model="form.autoForwardAmountMin" :placeholder="`留空不限，单位${moneyUnit()}`" />
        </el-form-item>
        <el-form-item label="延迟上限">
          <el-input v-model="form.autoForwardAmountMax" :placeholder="`留空不限，单位${moneyUnit()}`" />
        </el-form-item>
        <el-form-item label="延迟额度">
          <el-input v-model="autoForwardFixedText" placeholder="如 100, 200, 500，留空不过滤" />
          <div class="form-hint">与系统配置的延迟秒数配合。三项都留空并保存，会清除金额条件，全部订单按系统延迟。填了区间或固定额度后，只有命中的订单才延迟；没命中时，系统开启了代付立即自动转发就马上转发，关闭则留着人工处理。延迟秒数为 0 时这些条件不生效。指定延迟规则命中的订单不看这三项。</div>
        </el-form-item>
        <el-form-item label="指定延迟">
          <div class="reject-rules">
            <div v-for="(rule, index) in delayRules" :key="rule.key" class="reject-rule">
              <div class="reject-rule-head">
                <span>规则 {{ index + 1 }}</span>
                <el-button text size="small" :disabled="index === 0" @click="moveDelayRule(index, -1)">上移</el-button>
                <el-button text size="small" :disabled="index === delayRules.length - 1" @click="moveDelayRule(index, 1)">下移</el-button>
                <el-button text type="danger" size="small" @click="removeDelayRule(index)">删除</el-button>
              </div>
              <div class="reject-rule-row">
                <el-input v-model="rule.minAmount" :placeholder="`下限，留空不限，单位${moneyUnit()}`" />
                <el-input v-model="rule.maxAmount" :placeholder="`上限，留空不限，单位${moneyUnit()}`" />
              </div>
              <el-input v-model="rule.fixedText" placeholder="固定金额，如 3000，留空表示不按固定金额" />
              <div class="reject-rule-seconds">
                <el-input-number v-model="rule.seconds" :min="1" :max="86400" :precision="0" :step="60" style="width: 180px" />
                <span>秒后转发</span>
              </div>
            </div>
            <el-button size="small" :disabled="delayRules.length >= 20" @click="addDelayRule">添加规则</el-button>
            <div class="form-hint">按从上到下取第一条命中的规则，区间重叠时把更具体的放前面。每条至少填区间或固定金额，都填时命中任意一个即可。命中后按这里的秒数延迟，系统延迟为 0 也生效。没命中的订单仍按系统延迟和上面的金额条件处理。须开启实时通知；订单金额超过系统自动转发金额上限时仍转人工。最多 20 条，秒数 1~86400。修改只影响之后新建的订单。</div>
          </div>
        </el-form-item>
        <el-form-item label="订单反查">
          <el-switch v-model="form.reverseQueryEnabled" :active-value="1" :inactive-value="0" />
          <div class="form-hint">开启后，商户下单前会先向反查接口核验订单，核验不通过则拒单。开启时下面 5 项必须齐全，缺任意一项会拒绝该商户的全部下单。</div>
        </el-form-item>
        <template v-if="form.reverseQueryEnabled === 1">
          <el-form-item label="反查地址" prop="reverseQueryUrl">
            <el-input v-model="form.reverseQueryUrl" placeholder="请输入" autocomplete="off" />
          </el-form-item>
          <el-form-item label="反查商户号" prop="reverseQueryMerchantNo">
            <el-input v-model="form.reverseQueryMerchantNo" placeholder="请求头 merchantNo" />
          </el-form-item>
          <el-form-item label="汇款方 ID" prop="reverseQueryRemitId">
            <el-input v-model="form.reverseQueryRemitId" placeholder="请求头 remitId" />
          </el-form-item>
          <el-form-item label="AES 密钥" prop="reverseQueryAesKey">
            <el-input v-model="form.reverseQueryAesKey" placeholder="32 位字符" />
            <div class="form-hint">已保存的密钥只显示脱敏值。不修改请保持原样，修改请整段覆盖。</div>
          </el-form-item>
          <el-form-item label="MD5 密钥" prop="reverseQueryMd5Key">
            <el-input v-model="form.reverseQueryMd5Key" placeholder="签名密钥" />
          </el-form-item>
        </template>
        <el-form-item label="备注">
          <el-input v-model="form.remark" placeholder="选填" />
        </el-form-item>
        <template v-if="!isEdit">
          <el-form-item label="登录用户名" prop="loginUsername">
            <el-input v-model="form.loginUsername" placeholder="选填，填写则同步创建门户账号" />
          </el-form-item>
          <el-form-item label="开户密码" prop="loginPassword">
            <el-input v-model="form.loginPassword" type="password" show-password placeholder="创建门户账号时必填" />
            <div class="form-hint">填写登录用户名时必须同时填密码。密码只在创建时使用，保存后无法再查看，请当场告知商户。</div>
          </el-form-item>
        </template>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="状态">
              <el-switch v-model="form.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="禁用" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="接单">
              <el-switch v-model="form.orderEnabled" :active-value="1" :inactive-value="0" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="实时通知">
              <el-switch v-model="form.realtimeEnabled" :active-value="1" :inactive-value="0" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="手动提交">
              <el-switch v-model="form.manualSubmitEnabled" :active-value="1" :inactive-value="0" />
              <div class="form-hint">关闭后后台无法对该商户手动提交代付</div>
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      </div>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>

    <CreateMerchantUserDialog ref="merchantUserDialogRef" :merchant-options="merchantUserOptions" />
    <MerchantLoginAccountActions ref="loginAccountRef" kind="withdraw" />
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'WithdrawMerchants' })
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { moneyUnit } from '@/utils/settlement'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus, ArrowDown } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import CreateMerchantUserDialog from '@/components/system/CreateMerchantUserDialog.vue'
import MerchantLoginAccountActions from '@/components/merchant/MerchantLoginAccountActions.vue'
import { withdrawMerchantApi } from '@/api/merchant'
import { agentApi, merchantGroupApi } from '@/api/system'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import { formatBackendUsdt, formatCnyYuan } from '@/utils/amountFormat'
import { fixedAmountsToText, textToFixedAmounts, toLimitAmount } from '@/utils/amountLimit'
import { rejectLongPassword } from '@/utils/password'
import { resetMerchantApiSecret } from '@/utils/merchantSecret'
import MerchantNewSecretDialog from '@/components/merchant/MerchantNewSecretDialog.vue'
import type { AutoForwardDelayAmountRule, AutoRejectAmountRule, Merchant, MerchantForm, MerchantQuery, AgentOption, MerchantGroup, WithdrawMerchantApiInfo, WithdrawMerchantStats } from '@/types'

const { canWrite, hasPermission } = useTenantBusinessWrite()
const hasDfAdminAccess = computed(() =>
  hasPermission('withdraw.df_admin.view') ||
  hasPermission('withdraw.df_admin.create') ||
  hasPermission('withdraw.df_admin.delete'),
)
/** 按钮权限见 frontend_integration.md §1.2 代收/代付商户 */
const canCreate = computed(() => canWrite.value && hasPermission('withdraw.merchant.create'))
const canUpdate = computed(() => canWrite.value && hasPermission('withdraw.merchant.update'))
const canDelete = computed(() => canWrite.value && hasPermission('withdraw.merchant.delete'))
const canViewApiInfo = computed(() => hasPermission('withdraw.merchant.view_api_info'))
const canResetSecret = computed(() => canWrite.value && hasPermission('withdraw.merchant.reset_secret_key'))
const canExport = computed(() => hasPermission('withdraw.merchant.export'))
const exporting = ref(false)
const canCreateMerchantUser = computed(() => hasPermission('system.user.create'))
const canLoginWhitelist = computed(() =>
  hasPermission('system.login_whitelist.view') || hasPermission('system.login_whitelist.manage'),
)
const merchantUserDialogRef = ref<InstanceType<typeof CreateMerchantUserDialog> | null>(null)
const loginAccountRef = ref<InstanceType<typeof MerchantLoginAccountActions> | null>(null)
const router = useRouter()
const list = ref<Merchant[]>([])
const merchantUserOptions = computed(() => list.value.map(m => ({ account: m.account, merchantName: m.merchantName })))
const total = ref(0)
const stats = ref<WithdrawMerchantStats | null>(null)
const loading = ref(false)
const dialogVisible = ref(false)
const formLoading = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const formRef = ref<FormInstance>()
const agentOptions = ref<AgentOption[]>([])
const groupOptions = ref<MerchantGroup[]>([])
const remarkDialogVisible = ref(false)
const remarkSaving = ref(false)
const remarkTargetId = ref(0)
const remarkText = ref('')
const apiInfoDialogVisible = ref(false)
const apiInfoLoading = ref(false)
const apiInfoMerchantId = ref(0)
const apiInfo = ref<WithdrawMerchantApiInfo | null>(null)
const newSecretDialogRef = ref<InstanceType<typeof MerchantNewSecretDialog> | null>(null)
const resettingSecret = ref(false)

const query = reactive<MerchantQuery>({ pageNumber: 1, pageSize: 20 })

const EMPTY_FORM: MerchantForm = {
  account: '', merchantName: '', agentId: null, groupId: null, orderIpWhitelist: '',
  airplaneGroupIds: '', notifyPersons: '', remindAmount: null, usdtMarkup: '',
  status: 1, orderEnabled: 1, realtimeEnabled: 1, manualSubmitEnabled: 1,
  cancelTimeoutMinutes: 0, autoRejectSeconds: 0,
  autoForwardAmountMin: null, autoForwardAmountMax: null, autoForwardFixedAmounts: null,
  remark: '',
  loginUsername: '', loginPassword: '',
  reverseQueryEnabled: 0,
  reverseQueryUrl: '', reverseQueryMerchantNo: '', reverseQueryRemitId: '',
  reverseQueryAesKey: '', reverseQueryMd5Key: '',
}

const form = reactive<MerchantForm>({ ...EMPTY_FORM })
const autoForwardFixedText = ref('')
const rejectRules = ref<RejectRuleDraft[]>([])
const delayRules = ref<RejectRuleDraft[]>([])
let rejectRuleSeq = 0

interface RejectRuleDraft {
  key: number
  minAmount: string
  maxAmount: string
  fixedText: string
  seconds: number | null
}

function blankRejectRule(): RejectRuleDraft {
  rejectRuleSeq += 1
  return { key: rejectRuleSeq, minAmount: '', maxAmount: '', fixedText: '', seconds: null }
}

function addRejectRule() {
  if (rejectRules.value.length >= 20) return
  rejectRules.value.push(blankRejectRule())
}

function removeRejectRule(index: number) {
  rejectRules.value.splice(index, 1)
}

function moveRejectRule(index: number, offset: number) {
  const target = index + offset
  if (target < 0 || target >= rejectRules.value.length) return
  const [item] = rejectRules.value.splice(index, 1)
  rejectRules.value.splice(target, 0, item)
}

function fixedListToText(raw?: number[] | null): string {
  if (!raw?.length) return ''
  return raw.map(item => String(item)).join(', ')
}

function toRuleDrafts(rules?: AutoRejectAmountRule[] | null): RejectRuleDraft[] {
  return (rules ?? []).map(rule => {
    rejectRuleSeq += 1
    return {
      key: rejectRuleSeq,
      minAmount: rule.minAmount == null ? '' : String(rule.minAmount),
      maxAmount: rule.maxAmount == null ? '' : String(rule.maxAmount),
      fixedText: fixedListToText(rule.fixedAmounts),
      seconds: rule.seconds ?? null,
    }
  })
}

function assignRejectRules(rules?: AutoRejectAmountRule[] | null) {
  rejectRules.value = toRuleDrafts(rules)
}

function addDelayRule() {
  if (delayRules.value.length >= 20) return
  delayRules.value.push(blankRejectRule())
}

function removeDelayRule(index: number) {
  delayRules.value.splice(index, 1)
}

function moveDelayRule(index: number, offset: number) {
  const target = index + offset
  if (target < 0 || target >= delayRules.value.length) return
  const [item] = delayRules.value.splice(index, 1)
  delayRules.value.splice(target, 0, item)
}

function assignFormFromDetail(detail: Merchant) {
  Object.assign(form, {
    id: detail.id,
    account: detail.account,
    merchantName: detail.merchantName,
    agentId: detail.agentId ?? null,
    groupId: detail.groupId ?? null,
    orderIpWhitelist: detail.orderIpWhitelist || '',
    airplaneGroupIds: detail.airplaneGroupIds ?? '',
    notifyPersons: detail.notifyPersons ?? '',
    remindAmount: detail.remindAmount ?? null,
    usdtMarkup: detail.usdtMarkup ?? '',
    status: detail.status,
    orderEnabled: detail.orderEnabled,
    realtimeEnabled: detail.realtimeEnabled,
    manualSubmitEnabled: detail.manualSubmitEnabled ?? 1,
    cancelTimeoutMinutes: detail.cancelTimeoutMinutes ?? 0,
    autoRejectSeconds: detail.autoRejectSeconds ?? 0,
    autoForwardAmountMin: detail.autoForwardAmountMin ?? null,
    autoForwardAmountMax: detail.autoForwardAmountMax ?? null,
    autoForwardFixedAmounts: detail.autoForwardFixedAmounts ?? null,
    extendMode: detail.extendMode,
    monitorAmount: detail.monitorAmount ?? null,
    remark: detail.remark ?? '',
    loginUsername: '',
    loginPassword: '',
    reverseQueryEnabled: detail.reverseQueryEnabled ?? 0,
    reverseQueryUrl: detail.reverseQueryUrl ?? '',
    reverseQueryMerchantNo: detail.reverseQueryMerchantNo ?? '',
    reverseQueryRemitId: detail.reverseQueryRemitId ?? '',
    reverseQueryAesKey: detail.reverseQueryAesKey ?? '',
    reverseQueryMd5Key: detail.reverseQueryMd5Key ?? '',
  })
  autoForwardFixedText.value = fixedAmountsToText(detail.autoForwardFixedAmounts)
  assignRejectRules(detail.autoRejectAmountRules)
  delayRules.value = toRuleDrafts(detail.autoForwardDelayAmountRules)
}

function isMaskedSecret(value?: string | null) {
  return (value ?? '').includes('****')
}

function buildSavePayload(): MerchantForm {
  const payload: MerchantForm = { ...form }
  delete payload.id
  if (isEdit.value) {
    delete payload.loginUsername
    delete payload.loginPassword
  } else {
    const username = payload.loginUsername?.trim()
    const password = payload.loginPassword?.trim()
    if (username) payload.loginUsername = username
    else delete payload.loginUsername
    if (password) payload.loginPassword = password
    else delete payload.loginPassword
  }
  payload.groupId = payload.groupId ?? null
  payload.reverseQueryEnabled = payload.reverseQueryEnabled ?? 0
  payload.reverseQueryUrl = payload.reverseQueryUrl?.trim() ?? ''
  payload.reverseQueryMerchantNo = payload.reverseQueryMerchantNo?.trim() ?? ''
  payload.reverseQueryRemitId = payload.reverseQueryRemitId?.trim() ?? ''
  payload.reverseQueryAesKey = payload.reverseQueryAesKey?.trim() ?? ''
  payload.reverseQueryMd5Key = payload.reverseQueryMd5Key?.trim() ?? ''
  payload.autoRejectSeconds = payload.autoRejectSeconds ?? 0
  // 编辑接口按整表处理：这三项必须每次都提交，null 表示清除条件；省略会被后端清空
  payload.autoForwardAmountMin = toLimitAmount(payload.autoForwardAmountMin)
  payload.autoForwardAmountMax = toLimitAmount(payload.autoForwardAmountMax)
  if (
    payload.autoForwardAmountMin != null
    && payload.autoForwardAmountMax != null
    && payload.autoForwardAmountMin > payload.autoForwardAmountMax
  ) {
    throw new Error('延迟转发金额下限不能大于上限')
  }
  const fixedText = autoForwardFixedText.value.trim()
  payload.autoForwardFixedAmounts = fixedText ? textToFixedAmounts(fixedText) : null
  payload.autoRejectAmountRules = buildRejectRules()
  payload.autoForwardDelayAmountRules = buildDelayRules()
  return payload
}

function parseRuleAmount(value: string): number | null {
  const text = value.trim()
  if (!text) return null
  const amount = Number(text)
  if (!Number.isFinite(amount) || amount <= 0) return Number.NaN
  return amount
}

function buildAmountRules(
  drafts: RejectRuleDraft[],
  label: string,
  maxSeconds: number,
  secondsLabel: string,
): AutoRejectAmountRule[] {
  if (drafts.length > 20) throw new Error(`${label}最多 20 条`)
  return drafts.map((rule, index) => {
    const no = index + 1
    const minAmount = parseRuleAmount(rule.minAmount)
    const maxAmount = parseRuleAmount(rule.maxAmount)
    if (Number.isNaN(minAmount) || Number.isNaN(maxAmount) || (minAmount != null && maxAmount != null && minAmount > maxAmount)) {
      throw new Error(`第 ${no} 条${label}：金额须大于 0，且最小金额不能大于最大金额`)
    }
    let fixedAmounts: number[] | null = null
    const fixedText = rule.fixedText.trim()
    if (fixedText) {
      try {
        fixedAmounts = JSON.parse(textToFixedAmounts(fixedText)) as number[]
      } catch {
        throw new Error(`第 ${no} 条${label}：金额须大于 0，且最小金额不能大于最大金额`)
      }
    }
    if (minAmount == null && maxAmount == null && !fixedAmounts?.length) {
      throw new Error(`第 ${no} 条${label}：请填写金额区间或固定金额`)
    }
    const seconds = rule.seconds
    if (seconds == null || !Number.isInteger(seconds) || seconds < 1 || seconds > maxSeconds) {
      throw new Error(`第 ${no} 条${label}：${secondsLabel}须为 1~${maxSeconds} 秒`)
    }
    return { minAmount, maxAmount, fixedAmounts, seconds }
  })
}

function buildRejectRules(): AutoRejectAmountRule[] {
  return buildAmountRules(rejectRules.value, '指定金额驳回规则', 604800, '驳回时间')
}

function buildDelayRules(): AutoForwardDelayAmountRule[] {
  return buildAmountRules(delayRules.value, '指定金额延迟转发规则', 86400, '延迟时间')
}

const rules: FormRules = {
  account: [{ required: true, message: '请输入账号' }],
  merchantName: [{ required: true, message: '请输入商户名称' }],
  loginPassword: [{
    validator: (_rule, value, callback) => {
      if (form.loginUsername?.trim() && !String(value ?? '').trim()) {
        callback(new Error('创建门户账号时须填写开户密码'))
        return
      }
      if (rejectLongPassword(value, callback)) return
      callback()
    },
  }],
  reverseQueryUrl: [{ validator: (_rule, value, callback) => requireReverseField(value, '请填写反查地址', callback) }],
  reverseQueryMerchantNo: [{ validator: (_rule, value, callback) => requireReverseField(value, '请填写反查商户号', callback) }],
  reverseQueryRemitId: [{ validator: (_rule, value, callback) => requireReverseField(value, '请填写汇款方 ID', callback) }],
  reverseQueryAesKey: [{
    validator: (_rule, value, callback) => {
      const text = String(value ?? '').trim()
      if (form.reverseQueryEnabled === 1 && !text) {
        callback(new Error('请填写 AES 密钥'))
        return
      }
      if (form.reverseQueryEnabled === 1 && text && !isMaskedSecret(text) && text.length !== 32) {
        callback(new Error('AES 密钥须为 32 位字符'))
        return
      }
      callback()
    },
  }],
  reverseQueryMd5Key: [{ validator: (_rule, value, callback) => requireReverseField(value, '请填写 MD5 密钥', callback) }],
}

function requireReverseField(value: unknown, message: string, callback: (error?: Error) => void) {
  if (form.reverseQueryEnabled === 1 && !String(value ?? '').trim()) {
    callback(new Error(message))
    return
  }
  callback()
}

async function loadStats() {
  try {
    stats.value = await withdrawMerchantApi.getStats({
      account: query.account || undefined,
      agentId: query.agentId,
      status: query.status,
    })
  } catch {
    stats.value = null
  }
}

async function loadData() {
  loading.value = true
  try {
    const [res] = await Promise.all([withdrawMerchantApi.getList(query), loadStats()])
    list.value = res.records
    total.value = res.totalRow
  } finally {
    loading.value = false
  }
}

async function loadAgentOptions() {
  try {
    agentOptions.value = await agentApi.getOptions() || []
  } catch { /* 加载失败不影响主流程 */ }
}

async function loadGroupOptions() {
  try {
    groupOptions.value = await merchantGroupApi.getOptions() || []
  } catch { /* 加载失败不影响主流程 */ }
}

function onSearch() { query.pageNumber = 1; loadData() }

async function onExport() {
  exporting.value = true
  try {
    await withdrawMerchantApi.exportList(query)
  } finally {
    exporting.value = false
  }
}
function onReset() { Object.assign(query, { pageNumber: 1, pageSize: 20, account: '', agentId: undefined, status: undefined }); loadData() }
function onPageChange(page: number, size: number) { query.pageNumber = page; query.pageSize = size; loadData() }

async function openForm(row: Merchant | null) {
  isEdit.value = !!row
  dialogVisible.value = true
  if (row) {
    formLoading.value = true
    try {
      const detail = await withdrawMerchantApi.getDetail(row.id)
      assignFormFromDetail(detail)
    } finally {
      formLoading.value = false
    }
  } else {
    Object.assign(form, { ...EMPTY_FORM, id: null })
    autoForwardFixedText.value = ''
    rejectRules.value = []
    delayRules.value = []
  }
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  let payload: MerchantForm
  try {
    payload = buildSavePayload()
  } catch (error) {
    ElMessage.warning(error instanceof Error ? error.message : '金额格式不正确')
    return
  }
  saving.value = true
  try {
    if (isEdit.value && form.id) {
      await withdrawMerchantApi.update(form.id, payload)
    } else {
      await withdrawMerchantApi.create(payload)
    }
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } finally {
    saving.value = false
  }
}

async function handleDelete(row: Merchant) {
  await ElMessageBox.confirm(`确认删除代付商户「${row.merchantName}」？`, '删除确认', { type: 'warning' })
  await withdrawMerchantApi.delete(row.id)
  ElMessage.success('删除成功')
  loadData()
}

function formatChannelCodes(codes?: string[] | null) {
  return codes?.length ? codes.join(', ') : '-'
}

function buildApiInfoText(info: WithdrawMerchantApiInfo) {
  return [
    `商户号：${info.account}`,
    `商户名称：${info.merchantName}`,
    `API 密钥：${info.secretKey}`,
    `代付网关：${info.withdrawApiGateway}`,
    `下单地址：${info.orderUrl || '-'}`,
    `查询地址：${info.queryUrl || '-'}`,
    `平台 IP：${info.serverIp}`,
    `回调 IP：${info.callbackIp || info.serverIp}`,
    `通道编码：${formatChannelCodes(info.channelCodes)}`,
  ].join('\n')
}

function hasMoreActions(_row: Merchant) {
  return canViewApiInfo.value || canResetSecret.value || hasDfAdminAccess.value || canUpdate.value || canDelete.value || canLoginWhitelist.value
}

function handleRowCommand(command: string, row: Merchant) {
  if (command === 'apiInfo') {
    openApiInfoDialog(row.id)
  } else if (command === 'resetSecret') {
    void resetSecret(row)
  } else if (command === 'dfAdmin') {
    router.push({ path: '/withdraw/df-admins', query: { merchantId: String(row.id) } })
  } else if (command === 'resetPassword') {
    loginAccountRef.value?.openResetPassword(row.id, row.merchantName)
  } else if (command === 'loginWhitelist') {
    router.push({
      path: '/security/login-whitelists',
      query: { scopeType: 'merchant', scopeKey: row.account },
    })
  } else if (command === 'resetGoogle') {
    loginAccountRef.value?.resetGoogle(row.id, row.merchantName)
  } else if (command === 'delete') {
    handleDelete(row)
  }
}

async function openApiInfoDialog(merchantId: number) {
  apiInfoMerchantId.value = merchantId
  apiInfoDialogVisible.value = true
  apiInfo.value = null
  apiInfoLoading.value = true
  try {
    apiInfo.value = await withdrawMerchantApi.getApiInfo(merchantId)
  } finally {
    apiInfoLoading.value = false
  }
}

async function resetSecret(row: Merchant) {
  const key = await resetMerchantApiSecret('withdraw', row.id, row.merchantName)
  if (key) newSecretDialogRef.value?.open(key)
}

async function resetSecretFromInfo() {
  if (!apiInfo.value || !apiInfoMerchantId.value) return
  resettingSecret.value = true
  try {
    const key = await resetMerchantApiSecret('withdraw', apiInfoMerchantId.value, apiInfo.value.merchantName)
    if (key && apiInfo.value) apiInfo.value = { ...apiInfo.value, secretKey: key }
  } finally {
    resettingSecret.value = false
  }
}

async function copyAllApiInfo() {
  if (!apiInfo.value) return
  try {
    await navigator.clipboard.writeText(buildApiInfoText(apiInfo.value))
    ElMessage.success('对接信息已复制')
  } catch {
    ElMessage.error('复制失败')
  }
}

function openRemarkDialog(row: Merchant) {
  remarkTargetId.value = row.id
  remarkText.value = row.remark ?? ''
  remarkDialogVisible.value = true
}

async function handleSaveRemark() {
  remarkSaving.value = true
  try {
    await withdrawMerchantApi.updateRemark(remarkTargetId.value, remarkText.value || null)
    ElMessage.success('备注已更新')
    remarkDialogVisible.value = false
    loadData()
  } finally {
    remarkSaving.value = false
  }
}

onMounted(() => { loadData(); loadAgentOptions(); loadGroupOptions() })
</script>

<style scoped>
.summary-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}
.summary-item {
  min-width: 140px;
  padding: 10px 14px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
}
.summary-label { font-size: 12px; color: #334155; margin-bottom: 4px; }
.summary-value { font-size: 16px; font-weight: 600; color: #1e293b; }
.amount { color: #1e293b; font-weight: 600; }
.amount-green { color: #10b981; font-weight: 600; }
.today-amount { color: #60a5fa; font-weight: 600; }
.today-income { color: #10b981; font-weight: 600; }
.rate-good { color: #10b981; font-weight: 600; }
.rate-warn { color: #f59e0b; font-weight: 600; }
.rate-bad { color: #ef4444; font-weight: 600; }
.text-muted { color: #334155; }
.prepay-debt { color: #d97706; font-weight: 600; }
.form-hint { font-size: 12px; color: #334155; margin-top: 6px; line-height: 1.4; }

.withdraw-merchant-table :deep(.el-table .cell) {
  padding-left: 8px;
  padding-right: 8px;
}

.withdraw-merchant-table :deep(.merchant-op-col .cell) {
  padding-top: 8px;
  padding-bottom: 8px;
  overflow: visible;
}

.api-info-body { min-height: 120px; }
.api-info-rows { display: flex; flex-direction: column; gap: 12px; }
.api-info-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 13px;
}
.api-info-label {
  width: 80px;
  flex-shrink: 0;
  color: #334155;
  line-height: 24px;
}
.api-info-value {
  flex: 1;
  color: #1e293b;
  word-break: break-all;
  line-height: 24px;
}
.api-info-value.mono { font-family: 'Courier New', monospace; font-size: 12px; }
.api-info-value.secret { color: #b45309; }
.api-info-hint { margin: 16px 0 0; font-size: 12px; color: #334155; line-height: 1.5; }
.merchant-form-scroll { max-height: 70vh; overflow-y: auto; }
.reject-rules { width: 100%; display: flex; flex-direction: column; gap: 8px; }
.reject-rule {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.reject-rule-head { display: flex; align-items: center; gap: 4px; font-size: 13px; color: #1e293b; }
.reject-rule-row { display: flex; gap: 8px; }
.reject-rule-seconds { display: flex; align-items: center; gap: 8px; font-size: 13px; color: #334155; }
</style>

<style>
.dropdown-item-danger { color: #f87171 !important; }
</style>
