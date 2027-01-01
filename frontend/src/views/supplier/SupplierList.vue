<template>
  <div class="page-container">
    <div class="page-title-bar">
      <h2>支付供应商</h2>
      <div class="page-title-bar-actions">
        <span v-if="globalSettleTime" class="settle-hint">全局每日 {{ globalSettleTime }} 结算</span>
        <el-button v-if="canSetSettleTime" @click="openGlobalSettleTime">全局结算时间</el-button>
        <el-button v-if="canSettle" :loading="settlingAll" @click="handleSettleAll">全部结算</el-button>
        <el-button v-if="canExport" :loading="exporting" @click="onExport">导出 Excel</el-button>
        <el-button v-if="canWrite" type="primary" :icon="Plus" @click="openForm(null)">新增供应商</el-button>
      </div>
    </div>

    <SearchBar :model="query as Record<string, unknown>" @search="onSearch" @reset="onReset">
      <el-form-item label="供应商名称">
        <el-input v-model="query.supplierName" placeholder="请输入" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 100px">
          <el-option label="启用" :value="1" />
          <el-option label="禁用" :value="0" />
        </el-select>
      </el-form-item>
      <el-form-item label="回调类型">
        <el-select v-model="query.callbackType" placeholder="全部" clearable filterable style="width: 200px">
          <el-option v-for="t in callbackTypes" :key="t.code" :label="t.label" :value="t.code" />
        </el-select>
      </el-form-item>
    </SearchBar>

    <div v-if="stats" class="summary-row">
      <div class="summary-item">
        <div class="summary-label">供应商数</div>
        <div class="summary-value">{{ stats.total }}</div>
      </div>
      <div class="summary-item">
        <div class="summary-label">预付汇总</div>
        <div class="summary-value amount">{{ formatCnyYuan(stats.totalPrepayCny) }}</div>
      </div>
      <div class="summary-item">
        <div class="summary-label">余额汇总</div>
        <div class="summary-value amount-green">{{ formatCnyYuan(stats.totalBalance) }}</div>
      </div>
      <div class="summary-item">
        <div class="summary-label">差额汇总</div>
        <div class="summary-value" :class="stats.totalDifference < 0 ? 'amount-red' : 'amount'">{{ formatCnyYuan(stats.totalDifference) }}</div>
      </div>
    </div>

    <div class="table-card">
      <PageTable :data="list" :total="total" :loading="loading" :page="query.pageNumber" :size="query.pageSize" @page-change="onPageChange">
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="供应商名称" prop="supplierName" min-width="140" show-overflow-tooltip />
        <el-table-column label="服务名称" prop="serviceName" min-width="100" show-overflow-tooltip />
        <el-table-column label="商户标识" prop="merchantIdentifier" min-width="130" show-overflow-tooltip>
          <template #default="{ row }"><span class="mono-text">{{ row.merchantIdentifier }}</span></template>
        </el-table-column>
        <el-table-column label="预付" min-width="110" align="right">
          <template #default="{ row }">
            <span v-if="row.prepayCny != null" class="amount">{{ formatCnyYuan(row.prepayCny) }}</span>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="余额" prop="balance" min-width="100" align="right">
          <template #default="{ row }">
            <span v-if="row.balance != null" class="amount-green">{{ formatCnyYuan(row.balance) }}</span>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="授信" min-width="130" align="right">
          <template #default="{ row }">
            <span v-if="creditLimitMode(row.creditLimit) === 'unlimited'" class="text-muted">不限制</span>
            <template v-else>
              {{ formatCnyYuan(row.creditLimit) }}
              <el-tag :type="creditLimitMode(row.creditLimit) === 'guarantee' ? 'warning' : 'info'" size="small" style="margin-left: 4px">
                {{ creditLimitMode(row.creditLimit) === 'guarantee' ? '担保' : '预付' }}
              </el-tag>
            </template>
          </template>
        </el-table-column>
        <el-table-column label="差额" min-width="110" align="right">
          <template #default="{ row }">
            <span v-if="row.difference != null" :class="row.difference < 0 ? 'amount-red' : 'amount'">{{ formatCnyYuan(row.difference) }}</span>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="回调类型" prop="callbackType" min-width="120">
          <template #default="{ row }">
            <span>{{ row.callbackTypeName || callbackTypeLabel(row.callbackType) }}</span>
            <el-tag v-if="row.callbackType === 'mock_pay'" type="warning" size="small" style="margin-left: 4px">测试</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="回调超时(分)" prop="callbackTimeoutMinutes" min-width="110" align="center" />
        <el-table-column label="状态" min-width="80" align="center">
          <template #default="{ row }">
            <el-switch v-if="canWrite" v-model="row.status" :active-value="1" :inactive-value="0" @change="toggleStatus(row)" />
            <el-tag v-else :type="row.status ? 'success' : 'danger'" size="small">{{ row.status ? '启用' : '禁用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createdAt" min-width="160" />
        <el-table-column label="操作" min-width="360" fixed="right">
          <template #default="{ row }">
            <el-tooltip v-if="canSyncBalance && row.callbackType === 'huangchao_pay'" content="皇朝余额接口使用后台登录账号密码，暂不支持同步" placement="top">
              <span><el-button text type="info" size="small" disabled>同步余额</el-button></span>
            </el-tooltip>
            <el-tooltip v-else-if="canSyncBalance && row.callbackType === 'aipowerpay'" content="AIPowerPay 暂不支持同步余额" placement="top">
              <span><el-button text type="info" size="small" disabled>同步余额</el-button></span>
            </el-tooltip>
            <el-button v-else-if="canSyncBalance" text type="primary" size="small" :loading="row._syncing" @click="handleSyncBalance(row)">同步余额</el-button>
            <el-button v-if="canAdjustPrepay" text type="primary" size="small" @click="openAdjustDialog(row)">调额</el-button>
            <el-button v-if="canSettle" text type="primary" size="small" :loading="settlingId === row.id" @click="handleSettle(row)">结算</el-button>
            <el-button v-if="canSetSettleTime" text type="primary" size="small" @click="openSettleTime(row)">结算时间</el-button>
            <el-button v-if="canWrite" text type="warning" size="small" @click="openForm(row)">编辑</el-button>
            <el-button v-if="canSetSecretKey" text type="info" size="small" @click="openSecretKeyDialog(row)">改密钥</el-button>
            <el-button v-if="canWrite" text type="danger" size="small" @click="handleDelete(row)">删除</el-button>
            <span v-if="!canWrite && !canSyncBalance && !canAdjustPrepay && !canSetSecretKey && !canSettle && !canSetSettleTime" class="text-muted">—</span>
          </template>
        </el-table-column>
      </PageTable>
    </div>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑支付供应商' : '新增支付供应商'" width="600px" :close-on-click-modal="false">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="110px" autocomplete="off" @submit.prevent>
        <div class="autofill-trap" aria-hidden="true">
          <input type="text" tabindex="-1" autocomplete="username" />
          <input type="password" tabindex="-1" autocomplete="current-password" />
        </div>
        <el-form-item label="供应商名称" prop="supplierName">
          <el-input v-model="form.supplierName" placeholder="请输入" autocomplete="off" />
        </el-form-item>
        <el-form-item label="服务名称">
          <el-input v-model="form.serviceName" placeholder="请输入" autocomplete="off" />
        </el-form-item>
        <el-form-item label="商户标识">
          <el-input
            v-model="form.merchantIdentifier"
            :placeholder="merchantIdentifierPlaceholder"
            autocomplete="off"
            name="pay-supplier-merchant-id"
            :readonly="blockAutofill"
            @focus="blockAutofill = false"
          />
        </el-form-item>
        <el-form-item v-if="!isEdit" label="密钥" prop="secretKey">
          <el-input
            v-model="form.secretKey"
            :placeholder="isMockPay ? '如 success、success:10、fail、none' : '请输入'"
            show-password
            autocomplete="new-password"
            name="pay-supplier-secret"
            :readonly="blockAutofill"
            @focus="blockAutofill = false"
          />
        </el-form-item>
        <el-form-item v-else label="密钥">
          <span class="text-muted" style="font-size:12px">密钥保存后不再显示。如需更换，请使用「改密钥」。</span>
        </el-form-item>
        <el-form-item label="提单地址">
          <el-input v-model="form.orderSubmitUrl" placeholder="请输入" autocomplete="off" />
        </el-form-item>
        <el-form-item label="查询地址">
          <el-input v-model="form.queryStatusUrl" placeholder="请输入" autocomplete="off" />
        </el-form-item>
        <el-form-item label="余额查询地址">
          <el-input v-model="form.balanceQueryUrl" placeholder="请输入" autocomplete="off" />
        </el-form-item>
        <el-form-item label="回调地址">
          <el-input v-model="form.callbackUrl" placeholder="请输入" autocomplete="off" />
        </el-form-item>
        <el-form-item label="回调类型">
          <el-select v-model="form.callbackType" style="width: 100%" :loading="loadingCallbackTypes" placeholder="请选择">
            <el-option v-for="t in formCallbackTypes" :key="t.code" :label="t.label" :value="t.code" />
          </el-select>
          <p v-if="!loadingCallbackTypes && callbackTypes.length === 0" class="form-hint">当前系统币种没有可用的回调类型。</p>
          <p v-else-if="callbackTypeOutsideCurrency" class="form-hint">该回调类型与当前系统币种不一致。不修改回调类型仍可保存；改成其他类型时须与系统币种一致。</p>
        </el-form-item>
        <el-alert
          v-if="isHuangchaoPay"
          type="info"
          :closable="false"
          show-icon
          class="mock-pay-alert"
          title="皇朝（huangchao_pay）配置"
        >
          <ul class="mock-pay-hints">
            <li><strong>商户标识</strong>填三方商户号 mchId，<strong>密钥</strong>填 MD5 密钥</li>
            <li>下单/查单地址由运营填写（文档示例 <code>/api/pay/create_order</code>、<code>/api/pay/query_order</code>）</li>
            <li>回调地址留空时自动补全为 <code>/api/thirdparty/pay/huangchao_pay/callback</code>，不要附加查询参数</li>
            <li>通道三方产品编号填 productId（如 8000 支付宝、8001 微信）。金额按分提交</li>
            <li>余额接口凭证是后台登录账号密码，与下单密钥不同，<strong>暂不支持同步余额</strong></li>
          </ul>
        </el-alert>
        <el-alert
          v-if="isAipowerPay"
          type="info"
          :closable="false"
          show-icon
          class="mock-pay-alert"
          title="AIPowerPay（aipowerpay）配置"
        >
          <ul class="mock-pay-hints">
            <li><strong>商户标识</strong>填 appKey，<strong>密钥</strong>填 secretKey。下单和查单用 Basic 认证，回调用 HMAC-SHA256，共用这对凭证</li>
            <li>下单地址填 <code>{host}/payment/gateway/order/createVirtualOrder</code>，查单地址填 <code>{host}/payment/gateway/order</code>（系统自动追加平台订单号）</li>
            <li>测试 host 为 <code>https://testapi.aipowerpay.com</code>，生产为 <code>https://api.aipowerpay.com</code></li>
            <li>通道三方产品编号填已报备的站点域名，如 <code>https://shop.example.com</code>。走钱包时写成 <code>站点域名|钱包代码</code>，如 <code>https://shop.example.com|APPLE_PAY</code></li>
            <li>实物商品追加 <code>|PHYSICAL</code>，如 <code>https://shop.example.com|PHYSICAL</code> 或 <code>https://shop.example.com|KLARNA|PHYSICAL</code>。该通道要求商户下单带齐收货邮箱、电话、地址、城市、州、国家和邮编，发货后再回传物流单号</li>
            <li>币种使用系统结算币种。支付失败回调不改订单。整单退款在代收订单详情发起，通道确认后订单自动冲正。支付通道页可按时间查询该通道的上游订单。<strong>不支持同步余额</strong></li>
          </ul>
        </el-alert>
        <el-alert
          v-if="isShenlongPay"
          type="info"
          :closable="false"
          show-icon
          class="mock-pay-alert"
          title="圣龙（shenlong_pay）配置"
        >
          <ul class="mock-pay-hints">
            <li><strong>商户标识</strong>填商户号 mchId，<strong>密钥</strong>填 MD5 密钥</li>
            <li>下单填 <code>{siteurl}/Pay_SG.html</code>，查单填 <code>{siteurl}/Pay_Query.html</code>，余额填 <code>{siteurl}/Pay_Querybalance.html</code>（余额单位：元）</li>
            <li>通道三方产品编号填 wayCode（如 901，咨询圣龙客服）。回调地址留空自动生成 <code>/api/thirdparty/pay/shenlong_pay/success-callback</code>，早期登记的 <code>/callback</code> 仍可用</li>
            <li>回调为 POST JSON，state=1 为成功、2 为失败，应答大写 <code>SUCCESS</code></li>
            <li>签名：非空且非 "0" 的字段 ASCII 排序后 MD5 小写，后缀 <code>key=密钥</code></li>
          </ul>
        </el-alert>
        <el-alert
          v-if="isXinghuiPay"
          type="info"
          :closable="false"
          show-icon
          class="mock-pay-alert"
          title="星汇代收（xinghui_pay）配置"
        >
          <ul class="mock-pay-hints">
            <li>协议与圣龙相同，仅网关不同。<strong>商户标识</strong>填星汇分配的商户号 mchId，<strong>密钥</strong>填 MD5 密钥</li>
            <li>下单填 <code>https://kx40rugk.gkudjggujdheja.com/Pay_SG</code>，查单填 <code>https://kx40rugk.gkudjggujdheja.com/Pay_Query</code>，余额填 <code>https://kx40rugk.gkudjggujdheja.com/Pay_Querybalance</code>（均不带 .html；余额单位：元）</li>
            <li>通道三方产品编号填 wayCode（向星汇客服获取）。金额按分提交</li>
            <li>回调地址留空自动生成 <code>/api/thirdparty/pay/xinghui_pay/success-callback</code>，回调金额（分）会与订单金额核对。state=1 成功、2 失败，应答大写 <code>SUCCESS</code></li>
          </ul>
        </el-alert>
        <el-alert
          v-if="isPnPay"
          type="info"
          :closable="false"
          show-icon
          class="mock-pay-alert"
          title="PN 代收（pn_pay，Jeepay 协议）配置"
        >
          <ul class="mock-pay-hints">
            <li><strong>商户标识</strong>按 <code>mchNo|appId</code> 填写（竖线分隔，如 <code>M1621873433953|60cc09bce4b0f1c0b83761c9</code>）</li>
            <li><strong>密钥</strong>填 Jeepay 商户私钥</li>
            <li>下单填 <code>http://8.134.92.170:9003/api/pay/unifiedOrder</code>，查单填 <code>http://8.134.92.170:9003/api/pay/query</code></li>
            <li>通道三方产品编号填 wayCode（如 <code>ALI_QR</code>、<code>WX_NATIVE</code>、<code>ALI_WAP</code>、<code>WX_H5</code>，以 Jeepay 后台为准）</li>
            <li>签名：非空参数 ASCII 排序 + <code>&amp;key=密钥</code> → MD5 大写。回调为 POST form-urlencoded，state=2 为成功，应答小写 <code>success</code></li>
          </ul>
        </el-alert>
        <el-alert
          v-if="isJinboPay"
          type="info"
          :closable="false"
          show-icon
          class="mock-pay-alert"
          title="金博代收（jinbo_pay）配置"
        >
          <ul class="mock-pay-hints">
            <li><strong>商户标识</strong>填金博分配的 mchId，<strong>密钥</strong>填签名密钥</li>
            <li>下单填 <code>https://api.jinbopay.xyz/api/pay/order</code>，查单填 <code>https://api.jinbopay.xyz/api/pay/query</code>，余额填 <code>https://api.jinbopay.xyz/api/mch/balance</code>（余额单位：分，系统自动除以 100 转元）</li>
            <li>通道三方产品编号填 wayCode（如 901，以金博后台为准）</li>
            <li>签名：非空参数 ASCII 排序 + <code>&amp;key=密钥</code> → MD5 小写（32 位）</li>
            <li>回调端点自动生成为 <code>/api/thirdparty/pay/jinbo_pay/success-callback</code>，需告知金博配置此地址。回调 POST JSON，state=1 为成功，应答大写 <code>SUCCESS</code></li>
          </ul>
        </el-alert>
        <el-alert
          v-if="isXinghePay"
          type="info"
          :closable="false"
          show-icon
          class="mock-pay-alert"
          title="星河支付（xinghe_pay）配置"
        >
          <ul class="mock-pay-hints">
            <li><strong>商户标识</strong>填星河分配的 mchNo，<strong>密钥</strong>填签名密钥</li>
            <li>下单填 <code>https://api.xhzhifu.com/open/pay/createOrder</code>，查单填 <code>https://api.xhzhifu.com/open/pay/query</code>，余额填 <code>https://api.xhzhifu.com/open/pay/queryBalance</code>（余额单位：分，系统自动除以 100 转元）</li>
            <li>通道三方产品编号填 productId（星河分配的产品编码）</li>
            <li>签名：非空参数 ASCII 排序 + <code>&amp;key=密钥</code> → MD5 大写（32 位）</li>
            <li>回调端点自动生成为 <code>/api/thirdparty/pay/xinghe_pay/callback</code>（POST form-urlencoded，state=2 为成功，应答小写 <code>success</code>），需在星河后台配置此公网地址</li>
          </ul>
        </el-alert>
        <el-alert
          v-if="isDidiPay"
          type="info"
          :closable="false"
          show-icon
          class="mock-pay-alert"
          title="滴滴代收（didi_pay）配置"
        >
          <ul class="mock-pay-hints">
            <li>协议与星河相同。<strong>商户标识</strong>填滴滴分配的 mchNo，<strong>密钥</strong>填签名密钥</li>
            <li>下单填 <code>{滴滴网关}/open/pay/createOrder</code>，查单填 <code>{滴滴网关}/open/pay/query</code>，余额填 <code>{滴滴网关}/open/pay/queryBalance</code>（余额单位：分，系统自动除以 100 转元）</li>
            <li>通道三方产品编号填滴滴分配的代收 productId。金额按分提交</li>
            <li>商户传了付款人姓名、收货信息时原样透传。回调地址留空自动生成 <code>/api/thirdparty/pay/didi_pay/callback</code>，回调金额（分）会与订单金额核对</li>
            <li>签名：非空参数 ASCII 排序 + <code>&amp;key=密钥</code> → MD5 大写（32 位）。回调 POST form-urlencoded，state=2 成功、3 失败，应答小写 <code>success</code></li>
          </ul>
        </el-alert>
        <el-alert
          v-if="isMockPay"
          type="warning"
          :closable="false"
          show-icon
          class="mock-pay-alert"
          title="模拟代收（mock_pay）仅供测试"
        >
          <ul class="mock-pay-hints">
            <li><strong>密钥 secretKey</strong>：<code>success</code> / <code>success:10</code>（延迟秒数）自动回调成功；<code>fail</code> / <code>fail:3</code> 回调失败；<code>none</code> 不自动回调</li>
            <li><strong>回调地址</strong>：留空，系统自动生成 <code>/api/thirdparty/pay/mock_pay/callback</code></li>
            <li><strong>回调 IP 白名单</strong>：必须留空，否则本机回调会被拦截</li>
            <li>提单/查询等 URL 可留空；生产环境请勿将真实商户路由到此通道</li>
          </ul>
        </el-alert>
        <el-form-item label="回调超时(分)">
          <el-input-number v-model="form.callbackTimeoutMinutes" :min="1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="回调IP白名单">
          <el-input v-model="form.callbackIpWhitelist" placeholder="多个 IP 英文逗号分隔，留空不校验" />
        </el-form-item>
        <el-form-item label="回调监控">
          <el-input v-model="form.callbackMonitor" type="textarea" :rows="2" placeholder="JSON 配置（可选）" />
        </el-form-item>
        <el-form-item label="飞机群ID">
          <el-input-number v-model="form.airplaneGroupId" :controls="false" style="width: 100%" />
        </el-form-item>
        <el-form-item label="单号前缀">
          <el-input v-model="form.singlePrefix" placeholder="可选" />
        </el-form-item>
        <el-form-item label="授信">
          <el-input-number
            v-model="form.creditLimit"
            :precision="2"
            :step="100"
            :controls="false"
            style="width: 100%"
          />
          <p class="form-hint">{{ creditLimitHint }}</p>
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="form.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="禁用" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>

    <!-- 修改密钥弹窗 -->
    <el-dialog v-model="secretKeyDialogVisible" title="修改供应商密钥" width="480px" :close-on-click-modal="false">
      <el-form ref="secretKeyFormRef" :model="secretKeyForm" :rules="secretKeyRules" label-width="110px">
        <el-form-item label="新密钥" prop="secretKey">
          <el-input v-model="secretKeyForm.secretKey" placeholder="请输入新密钥" show-password clearable />
        </el-form-item>
        <el-form-item label="谷歌验证码" prop="googleCode">
          <el-input v-model="secretKeyForm.googleCode" maxlength="6" placeholder="当前账号的 6 位验证码" autocomplete="off" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="secretKeyDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="savingSecretKey" @click="handleUpdateSecretKey">确认修改</el-button>
      </template>
    </el-dialog>
    <!-- 调额（prepayCny） -->
    <el-dialog v-model="adjustDialogVisible" title="供应商预付调额" width="400px" :close-on-click-modal="false">
      <p class="form-hint" style="margin-bottom: 12px">
        调整预付金额。正数增加，负数减少；不写入资金账本（与 Bot +/- 同源）。
      </p>
      <el-form ref="adjustFormRef" :model="adjustForm" label-width="90px">
        <el-form-item label="供应商">
          <span>{{ adjustTargetName }}</span>
        </el-form-item>
        <el-form-item label="调额金额" prop="amount" :rules="[{ required: true, message: '请输入金额' }]">
          <el-input-number v-model="adjustForm.amount" :step="100" :precision="2" style="width: 100%" placeholder="正数增加，负数减少" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="adjustForm.remark" placeholder="如：补充预付款" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="adjustDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="adjustSaving" @click="handleAdjust">确认调额</el-button>
      </template>
    </el-dialog>

    <SettleTimeDialog
      v-model="settleTimeVisible"
      title="供应商自动结算"
      hint="到达设定时间后，系统会向该供应商绑定的 Telegram 群发送当日结算报告。与全局结算时间互相独立，可同时生效。报告里的总手续费是上游通道成本，不是商户手续费；跑量汇总为成功订单金额，入账汇总为金额减去通道成本。"
      :fetch-time="fetchSettleTime"
      :save-time="saveSettleTime"
    />

    <SettleTimeDialog
      v-model="globalSettleVisible"
      title="全局自动结算"
      hint="到达设定时间后，系统会向全部启用中的代收供应商发送结算报告。与单个供应商的结算时间互相独立，可同时生效。未配置飞机群的供应商会跳过。报告里的总手续费是上游通道成本，不是商户手续费；跑量汇总为成功订单金额，入账汇总为金额减去通道成本。"
      :fetch-time="fetchGlobalSettleTime"
      :save-time="saveGlobalSettleTime"
      @saved="onGlobalSettleSaved"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import SearchBar from '@/components/common/SearchBar.vue'
import PageTable from '@/components/common/PageTable.vue'
import SettleTimeDialog from '@/components/common/SettleTimeDialog.vue'
import { paySupplierApi } from '@/api/supplier'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import type { CallbackTypeOption, Supplier, SupplierForm, SupplierQuery, PayEntityStats } from '@/types'
import { formatBackendCnyYuan, formatCnyYuan } from '@/utils/amountFormat'
import { parseSettleCount, parseSettleTime } from '@/utils/settleTime'
import { callbackTypeOptionLabel, normalizeCallbackTypes, withCurrentCallbackType } from '@/utils/callbackType'

const { canWrite, hasPermission } = useTenantBusinessWrite()
const canSyncBalance = computed(() => canWrite.value && hasPermission('pay.supplier.sync_balance'))
const canAdjustPrepay = computed(() => canWrite.value && hasPermission('pay.supplier.adjust_balance'))
const canSetSecretKey = computed(() => canWrite.value && hasPermission('pay.supplier.set_secret_key'))
const canSettle = computed(() => canWrite.value && hasPermission('pay.supplier.settle'))
const canSetSettleTime = computed(() => canWrite.value && hasPermission('pay.supplier.set_settle_time'))
const canExport = computed(() => hasPermission('pay.supplier.export'))
const exporting = ref(false)
const list = ref<Supplier[]>([])
const total = ref(0)
const loading = ref(false)
const stats = ref<PayEntityStats | null>(null)
const dialogVisible = ref(false)
const saving = ref(false)
const isEdit = ref(false)
const formRef = ref<FormInstance>()
const query = reactive<SupplierQuery>({ pageNumber: 1, pageSize: 20 })

const secretKeyDialogVisible = ref(false)
const savingSecretKey = ref(false)
const secretKeyFormRef = ref<FormInstance>()
const secretKeyTargetId = ref<number>(0)
const secretKeyForm = reactive({ secretKey: '', googleCode: '' })
const secretKeyRules: FormRules = {
  secretKey: [{ required: true, message: '请输入新密钥', trigger: 'blur' }],
  googleCode: [
    { required: true, message: '请输入谷歌验证码', trigger: 'blur' },
    { pattern: /^\d{6}$/, message: '请输入 6 位数字验证码', trigger: 'blur' },
  ],
}

// callbackType 可用值应从后端动态获取（见 frontend_integration.md §1.2）
const CALLBACK_TYPE_LABELS: Record<string, string> = {
  mock_pay: 'mock_pay（模拟代收·仅测试）',
  abpay: 'abpay（AB支付）',
  huangchao_pay: 'huangchao_pay（皇朝）',
  aipowerpay: 'aipowerpay（AIPowerPay）',
  shenlong_pay: 'shenlong_pay（圣龙）',
  xinghui_pay: 'xinghui_pay（星汇代收）',
  pn_pay: 'pn_pay（PN 代收）',
  jinbo_pay: 'jinbo_pay（金博代收）',
  xinghe_pay: 'xinghe_pay（星河支付）',
  didi_pay: 'didi_pay（滴滴代收）',
  tianze_pay: 'tianze_pay（天泽）',
  default: 'default（测试/未配置）',
}

function creditLimitMode(limit?: number | null): 'unlimited' | 'prepaid' | 'guarantee' {
  if (limit == null || limit === 0) return 'unlimited'
  return limit < 0 ? 'guarantee' : 'prepaid'
}

const EMPTY_FORM: SupplierForm = {
  supplierName: '', serviceName: '', merchantIdentifier: '',
  secretKey: '', orderSubmitUrl: '', queryStatusUrl: '', balanceQueryUrl: '', callbackUrl: '',
  callbackType: '', callbackIpWhitelist: '', callbackMonitor: '',
  callbackTimeoutMinutes: 60, airplaneGroupId: null, singlePrefix: '', creditLimit: 0, status: 1,
}

const form = reactive<SupplierForm>({ ...EMPTY_FORM })
const blockAutofill = ref(true)

const callbackTypes = ref<CallbackTypeOption[]>([])
const loadingCallbackTypes = ref(false)

function callbackTypeLabel(code?: string | null): string {
  return callbackTypeOptionLabel(code, callbackTypes.value, CALLBACK_TYPE_LABELS)
}
const isMockPay = computed(() => form.callbackType === 'mock_pay')
const isHuangchaoPay = computed(() => form.callbackType === 'huangchao_pay')
const isAipowerPay = computed(() => form.callbackType === 'aipowerpay')
const isShenlongPay = computed(() => form.callbackType === 'shenlong_pay')
const isXinghuiPay = computed(() => form.callbackType === 'xinghui_pay')
const isPnPay = computed(() => form.callbackType === 'pn_pay')
const isJinboPay = computed(() => form.callbackType === 'jinbo_pay')
const isXinghePay = computed(() => form.callbackType === 'xinghe_pay')
const isDidiPay = computed(() => form.callbackType === 'didi_pay')
const formCallbackTypes = computed(() => withCurrentCallbackType(
  callbackTypes.value,
  form.callbackType,
  callbackTypeLabel(form.callbackType),
))
const callbackTypeOutsideCurrency = computed(() =>
  !!form.callbackType && !callbackTypes.value.some((item) => item.code === form.callbackType),
)
const merchantIdentifierPlaceholder = computed(() => {
  if (isPnPay.value) return 'mchNo|appId，如 M1621873433953|60cc09bce4b0f1c0b83761c9'
  if (isAipowerPay.value) return 'appKey'
  if (isXinghePay.value || isDidiPay.value) return 'mchNo'
  if (isJinboPay.value || isShenlongPay.value || isXinghuiPay.value || isHuangchaoPay.value) return 'mchId'
  return '请输入'
})

watch(() => form.callbackType, (type) => {
  if (type !== 'mock_pay') return
  form.callbackUrl = ''
  form.callbackIpWhitelist = ''
})

const creditLimitHint = computed(() => {
  const mode = creditLimitMode(form.creditLimit)
  if (mode === 'unlimited') return '0 = 不限制（默认）。差额（预付 − 余额）降至授信时将自动停用供应商。'
  if (mode === 'guarantee') return '负值 = 担保模式：差额降至该阈值时禁止拉单并自动停用。'
  return '正值 = 纯预付模式：差额降至该阈值时禁止拉单并自动停用。'
})

const rules: FormRules = {
  supplierName: [{ required: true, message: '请输入供应商名称' }],
  secretKey: [{ required: true, message: '请输入密钥', trigger: 'blur' }],
}

async function loadStats() {
  try {
    stats.value = await paySupplierApi.getStats({
      supplierName: query.supplierName || undefined,
      status: query.status,
    })
  } catch {
    stats.value = null
  }
}

async function loadData() {
  loading.value = true
  try {
    const [res] = await Promise.all([paySupplierApi.getList(query), loadStats()])
    list.value = res.records
    total.value = res.totalRow
  } finally { loading.value = false }
}

function onSearch() { query.pageNumber = 1; loadData() }
function onReset() { Object.assign(query, { pageNumber: 1, pageSize: 20, supplierName: '', status: undefined, callbackType: undefined }); loadData() }

async function onExport() {
  exporting.value = true
  try {
    await paySupplierApi.exportList(query)
  } finally {
    exporting.value = false
  }
}
function onPageChange(p: number, s: number) { query.pageNumber = p; query.pageSize = s; loadData() }

async function openForm(row: Supplier | null) {
  isEdit.value = !!row
  if (row) {
    const detail = await paySupplierApi.getDetail(row.id)
    Object.assign(form, { ...EMPTY_FORM, ...detail, id: detail.id, secretKey: '' })
  } else {
    Object.assign(form, {
      ...EMPTY_FORM,
      id: null,
      callbackType: callbackTypes.value[0]?.code ?? '',
    })
  }
  dialogVisible.value = true
  blockAutofill.value = true
}

async function handleSave() {
  if (!form.callbackType?.trim()) {
    ElMessage.warning('当前系统币种没有可用的回调类型')
    return
  }
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    if (isEdit.value && form.id) {
      const { secretKey: _sk, ...payload } = form
      await paySupplierApi.update(form.id, payload)
    } else {
      await paySupplierApi.create(form)
    }
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } finally { saving.value = false }
}

async function toggleStatus(row: Supplier) {
  await paySupplierApi.updateStatus(row.id, { status: row.status })
  ElMessage.success('状态已更新')
}

function openSecretKeyDialog(row: Supplier) {
  secretKeyTargetId.value = row.id
  secretKeyForm.secretKey = ''
  secretKeyForm.googleCode = ''
  secretKeyDialogVisible.value = true
}

async function handleUpdateSecretKey() {
  const valid = await secretKeyFormRef.value?.validate().catch(() => false)
  if (!valid) return
  savingSecretKey.value = true
  try {
    await paySupplierApi.updateSecretKey(secretKeyTargetId.value, {
      secretKey: secretKeyForm.secretKey,
      googleCode: secretKeyForm.googleCode.trim(),
    })
    ElMessage.success('密钥已更新')
    secretKeyDialogVisible.value = false
  } finally { savingSecretKey.value = false }
}

async function handleSyncBalance(row: Supplier & { _syncing?: boolean }) {
  row._syncing = true
  try {
    const balance = await paySupplierApi.syncBalance(row.id)
    row.balance = balance
    if (row.prepayCny != null) {
      row.difference = Number(row.prepayCny) - Number(balance)
    }
    ElMessage.success(`余额已同步：${formatBackendCnyYuan(Number(balance))}`)
    loadStats()
  } finally { row._syncing = false }
}

const adjustDialogVisible = ref(false)
const adjustSaving = ref(false)
const adjustTargetId = ref(0)
const adjustTargetName = ref('')
const adjustForm = reactive({ amount: 0, remark: '' })

function openAdjustDialog(row: Supplier) {
  adjustTargetId.value = row.id
  adjustTargetName.value = row.supplierName
  Object.assign(adjustForm, { amount: 0, remark: '' })
  adjustDialogVisible.value = true
}

async function handleAdjust() {
  adjustSaving.value = true
  try {
    const updated = await paySupplierApi.adjustBalance(adjustTargetId.value, {
      amount: adjustForm.amount,
      remark: adjustForm.remark || undefined,
    })
    ElMessage.success(`调额成功，预付：${formatCnyYuan(updated.prepayCny)}`)
    adjustDialogVisible.value = false
    const idx = list.value.findIndex(s => s.id === updated.id)
    if (idx >= 0) list.value[idx] = { ...list.value[idx], ...updated }
    loadStats()
  } finally { adjustSaving.value = false }
}

const settlingAll = ref(false)
const settlingId = ref<number | null>(null)
const settleTimeVisible = ref(false)
const settleTimeSupplierId = ref(0)
const globalSettleVisible = ref(false)
const globalSettleTime = ref('')

function fetchSettleTime() {
  return paySupplierApi.getSettleConfig(settleTimeSupplierId.value)
}

function saveSettleTime(time: string) {
  return paySupplierApi.setSettleConfig(settleTimeSupplierId.value, { time })
}

function openSettleTime(row: Supplier) {
  settleTimeSupplierId.value = row.id
  settleTimeVisible.value = true
}

function fetchGlobalSettleTime() {
  return paySupplierApi.getAutoSettleConfig()
}

function saveGlobalSettleTime(time: string) {
  return paySupplierApi.setAutoSettleConfig({ time })
}

function openGlobalSettleTime() {
  globalSettleVisible.value = true
}

function onGlobalSettleSaved(time: string) {
  globalSettleTime.value = time
}

async function loadGlobalSettleTime() {
  try {
    globalSettleTime.value = parseSettleTime(await paySupplierApi.getAutoSettleConfig())
  } catch {
    globalSettleTime.value = ''
  }
}

async function handleSettle(row: Supplier) {
  try {
    await ElMessageBox.confirm(
      `确定对供应商「${row.supplierName}」执行今日结算？将用当前余额冲减预付并清零余额，并向绑定的 Telegram 群发送报告（未配群则只做账务）。报告中：跑量汇总=成功订单金额合计；入账汇总=供应商净入账（金额−通道成本）；总手续费=上游通道成本，不是商户手续费。`,
      '确认结算',
      { type: 'warning', confirmButtonText: '确认结算' },
    )
  } catch {
    return
  }
  settlingId.value = row.id
  try {
    const updated = await paySupplierApi.settle(row.id)
    ElMessage.success('结算完成')
    if (updated?.id) {
      const idx = list.value.findIndex(s => s.id === updated.id)
      if (idx >= 0) list.value[idx] = { ...list.value[idx], ...updated }
      loadStats()
    } else {
      loadData()
    }
  } finally {
    settlingId.value = null
  }
}

async function handleSettleAll() {
  try {
    await ElMessageBox.confirm(
      '确定对所有启用中的代收供应商执行今日结算？将用各供应商当前余额冲减预付并清零余额；已配群的会发送结算报告。报告中：跑量汇总=成功订单金额合计；入账汇总=供应商净入账（金额−通道成本）；总手续费=上游通道成本，不是商户手续费。',
      '全部结算',
      { type: 'warning', confirmButtonText: '确认结算' },
    )
  } catch {
    return
  }
  settlingAll.value = true
  try {
    const count = parseSettleCount(await paySupplierApi.settleAll())
    ElMessage.success(count > 0 ? `已完成 ${count} 个供应商的结算` : '结算完成')
    loadData()
  } finally {
    settlingAll.value = false
  }
}

async function handleDelete(row: Supplier) {
  await ElMessageBox.confirm(`确认删除支付供应商「${row.supplierName}」？`, '删除确认', { type: 'warning' })
  await paySupplierApi.delete(row.id)
  ElMessage.success('删除成功')
  loadData()
}

async function loadCallbackTypes() {
  loadingCallbackTypes.value = true
  try {
    const res = normalizeCallbackTypes(await paySupplierApi.getCallbackTypes())
    callbackTypes.value = res
    if (!form.callbackType && res.length) form.callbackType = res[0].code
  } catch {
    callbackTypes.value = []
  } finally { loadingCallbackTypes.value = false }
}

onMounted(() => { loadData(); loadCallbackTypes(); loadGlobalSettleTime() })
</script>

<style scoped>
.autofill-trap {
  position: absolute;
  width: 0;
  height: 0;
  overflow: hidden;
  opacity: 0;
  pointer-events: none;
}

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
.mono-text { font-family: 'Courier New', monospace; font-size: 12px; color: #334155; }
.text-muted { color: #334155; font-size: 13px; }
.amount { color: #1e293b; font-weight: 600; }
.amount-green { color: #10b981; font-weight: 600; }
.amount-red { color: #ef4444; font-weight: 600; }
.form-hint { margin: 4px 0 0; font-size: 12px; color: #334155; line-height: 1.4; }
.mock-pay-alert { margin-bottom: 16px; }
.mock-pay-hints { margin: 8px 0 0; padding-left: 18px; font-size: 13px; line-height: 1.6; }
.mock-pay-hints code { font-size: 12px; }
.settle-hint { font-size: 13px; color: #334155; }
</style>
