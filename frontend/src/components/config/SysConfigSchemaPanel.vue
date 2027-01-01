<template>
  <div v-loading="loading" class="schema-panel">
    <el-empty v-if="!loading && items.length === 0" description="暂无配置项" />

    <div v-for="item in sortedItems" :key="item.configKey" class="config-card">
      <div class="config-header">
        <div>
          <div class="config-title">{{ titleOf(item) }}</div>
          <div v-if="descOf(item)" class="config-desc">{{ descOf(item) }}</div>
        </div>
        <div v-if="canWrite" class="config-actions">
          <el-button size="small" :loading="savingKey === item.configKey" @click="saveItem(item)">保存</el-button>
          <el-button size="small" @click="resetItem(item)">恢复默认</el-button>
        </div>
      </div>

      <div class="config-body">
        <template v-if="item.sensitive === 1 && !canWrite">
          <span class="text-muted">******</span>
        </template>
        <template v-else-if="widgetOf(item) === 'switch'">
          <el-switch
            :model-value="draft[item.configKey] === 'true'"
            :disabled="!canWrite"
            @update:model-value="(v: boolean) => setDraft(item.configKey, String(v))"
          />
          <span class="switch-hint">{{ draft[item.configKey] === 'true' ? '开启' : '关闭' }}</span>
        </template>
        <template v-else-if="widgetOf(item) === 'number'">
          <el-input-number
            :model-value="numberDraft(item)"
            :disabled="!canWrite"
            :value-on-clear="null"
            v-bind="numberProps(item)"
            @update:model-value="(v: number | undefined) => setDraft(item.configKey, v != null ? String(v) : '')"
          />
          <span v-if="unitOf(item)" class="unit-hint">{{ unitOf(item) }}</span>
        </template>
        <template v-else-if="widgetOf(item) === 'radio'">
          <el-radio-group
            :model-value="draft[item.configKey]"
            :disabled="!canWrite"
            @update:model-value="(v: string | number | boolean | undefined) => setDraft(item.configKey, String(v ?? ''))"
          >
            <el-radio v-for="opt in optionsOf(item)" :key="String(opt.value)" :value="String(opt.value)">
              {{ opt.label }}
            </el-radio>
          </el-radio-group>
        </template>
        <template v-else-if="widgetOf(item) === 'select'">
          <el-select
            :model-value="draft[item.configKey]"
            :disabled="!canWrite"
            style="width: 240px"
            @update:model-value="(v: string) => setDraft(item.configKey, v)"
          >
            <el-option v-for="opt in optionsOf(item)" :key="`${opt.label}:${String(opt.value)}`" :label="opt.label" :value="String(opt.value)" />
          </el-select>
        </template>
        <template v-else-if="widgetOf(item) === 'textarea' || widgetOf(item) === 'json'">
          <div class="textarea-field">
            <el-input
              :model-value="draft[item.configKey]"
              type="textarea"
              :rows="textareaRowsOf(item)"
              :disabled="!canWrite"
              :maxlength="maxLengthOf(item)"
              show-word-limit
              :placeholder="placeholderOf(item)"
              @update:model-value="(v: string) => setDraft(item.configKey, v)"
            />
            <p v-if="templateHintOf(item)" class="template-hint">{{ templateHintOf(item) }}</p>
          </div>
        </template>
        <template v-else-if="widgetOf(item) === 'password'">
          <el-input
            :model-value="draft[item.configKey]"
            type="password"
            show-password
            :disabled="!canWrite"
            style="max-width: 420px"
            @update:model-value="(v: string) => setDraft(item.configKey, v)"
          />
        </template>
        <template v-else>
          <el-input
            :model-value="draft[item.configKey]"
            :disabled="!canWrite"
            :placeholder="placeholderOf(item)"
            style="max-width: 420px"
            @update:model-value="(v: string) => setDraft(item.configKey, v)"
          />
        </template>
        <el-button
          v-if="item.configKey === 'ai_review.model' && canTestAi"
          :loading="testingAi"
          @click="testAiConnection()"
        >测试连接</el-button>
        <el-button
          v-if="item.configKey === 'ai_review.review_model' && canTestAi"
          :loading="testingReviewAi"
          @click="testAiConnection('review')"
        >测试连接</el-button>
      </div>

      <div v-if="item.configKey === 'ai_review.auto_approve' && autoApproveConfidenceItem" class="config-body auto-confidence">
        <span class="required-label">AI 自动审单可信度</span>
        <el-input-number
          :model-value="numberDraft(autoApproveConfidenceItem)"
          :disabled="!canWrite"
          :value-on-clear="null"
          :min="85"
          :max="100"
          :step="1"
          :precision="0"
          placeholder="85-100"
          @update:model-value="(v: number | undefined) => setDraft(AUTO_APPROVE_CONFIDENCE_KEY, v != null ? String(v) : '')"
        />
        <span class="unit-hint">必填，85-100。达到此值才自动通过</span>
      </div>

      <div v-if="item.defaultValue != null && item.defaultValue !== ''" class="config-footer">
        默认值：<span class="mono">{{ item.defaultValue }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { sysConfigApi } from '@/api/config'
import { cashierAiApi } from '@/api/cashierAi'
import { validateTrc20Address } from '@/utils/financeValidation'
import { useAuthStore } from '@/stores/auth'
import type { SysConfig } from '@/types'

interface UiOption {
  label: string
  value: string | number | boolean
}

const props = defineProps<{
  items: SysConfig[]
  loading?: boolean
  canWrite?: boolean
  platform?: boolean
}>()

const emit = defineEmits<{
  (e: 'saved'): void
}>()

const draft = reactive<Record<string, string>>({})
const savingKey = ref('')
const testingAi = ref(false)
const testingReviewAi = ref(false)
const authStore = useAuthStore()
const canTestAi = computed(() => !props.platform && authStore.hasPermission('cashier.ai_rule.manage'))
const AUTO_APPROVE_CONFIDENCE_KEY = 'ai_review.auto_approve_min_confidence'

const autoApproveConfidenceItem = computed(() =>
  props.items.find(item => item.configKey === AUTO_APPROVE_CONFIDENCE_KEY) || null,
)

const sortedItems = computed(() => {
  const rows = [...props.items].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.configKey.localeCompare(b.configKey))
  if (!rows.some(item => item.configKey === 'ai_review.auto_approve')) return rows
  return rows.filter(item => item.configKey !== AUTO_APPROVE_CONFIDENCE_KEY)
})

watch(
  () => props.items,
  (rows) => {
    for (const row of rows) {
      draft[row.configKey] = row.configValue ?? ''
    }
  },
  { immediate: true, deep: true },
)

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function titleOf(item: SysConfig) {
  if (item.configKey === 'cashier.match_timeout_minutes') return '收银台订单过期时间'
  if (item.configKey === 'cashier.match.max_cancel_count') return '收银台换号次数上限'
  if (item.configKey === 'cashier.old_member_success_count') return '老会员成功次数门槛'
  if (item.configKey === 'cashier.forward_wait_seconds') return '未撮合等待秒数'
  if (item.configKey === 'cashier.auto_blacklist_unpaid_count') return '连续未付款自动拉黑'
  if (item.configKey === 'cashier.max_unfinished_orders') return '会员未完成订单上限'
  if (item.configKey === 'cashier.line_switch_unopened_minutes') return '未打开自动换线路'
  if (item.configKey === 'cashier.api_probe_alert_fail_rate') return 'API 线路不通告警比例'
  if (item.configKey === 'cashier.api_probe_alert_min_samples') return 'API 线路告警最少测速次数'
  if (item.configKey === 'ai_review.enabled') return 'AI 凭证分析'
  if (item.configKey === 'ai_review.auto_approve') return 'AI 自动审单'
  if (item.configKey === AUTO_APPROVE_CONFIDENCE_KEY) return 'AI 自动审单可信度'
  if (item.configKey === 'ai_review.base_url') return 'AI 服务地址'
  if (item.configKey === 'ai_review.api_key') return 'AI 服务密钥'
  if (item.configKey === 'ai_review.model') return 'AI 模型'
  if (item.configKey === 'ai_review.timeout_seconds') return 'AI 调用超时'
  if (item.configKey === 'ai_review.reasoning_effort') return 'AI 推理等级'
  if (item.configKey === 'ai_review.review_model') return 'AI 复审模型'
  if (item.configKey === 'ai_review.review_reasoning_effort') return 'AI 复审推理等级'
  if (item.configKey === 'ai_review.receipt_required_amount') return '大额回单核实金额'
  if (item.configKey === 'ai_review.amount_tolerance') return '凭证金额允许偏差'
  return item.configName || item.configKey
}

function descOf(item: SysConfig) {
  if (
    item.configKey === 'cashier.session_expire_minutes'
    || item.configKey === 'cashier.match_timeout_minutes'
    || item.configKey === 'cashier.match.max_cancel_count'
    || item.configKey === 'cashier.old_member_success_count'
    || item.configKey === 'cashier.forward_wait_seconds'
    || item.configKey === 'cashier.auto_blacklist_unpaid_count'
    || item.configKey === 'cashier.max_unfinished_orders'
    || item.configKey === 'cashier.line_switch_unopened_minutes'
    || item.configKey === 'cashier.api_probe_alert_fail_rate'
    || item.configKey === 'cashier.api_probe_alert_min_samples'
    || item.configKey === 'ai_review.enabled'
    || item.configKey === 'ai_review.auto_approve'
    || item.configKey === AUTO_APPROVE_CONFIDENCE_KEY
    || item.configKey === 'ai_review.base_url'
    || item.configKey === 'ai_review.api_key'
    || item.configKey === 'ai_review.model'
    || item.configKey === 'ai_review.timeout_seconds'
    || item.configKey === 'ai_review.reasoning_effort'
    || item.configKey === 'ai_review.review_model'
    || item.configKey === 'ai_review.review_reasoning_effort'
    || item.configKey === 'ai_review.receipt_required_amount'
    || item.configKey === 'ai_review.amount_tolerance'
    || item.configKey === 'alipay_receipt.enabled'
    || item.configKey === 'alipay_receipt.gmail_address'
    || item.configKey === 'alipay_receipt.gmail_app_password'
    || item.configKey === 'alipay_receipt.auto_approve'
    || item.configKey === 'alipay_receipt.amount_tolerance'
    || item.configKey === 'alipay_receipt.recommend'
    || item.configKey === 'security.login_lock_minutes'
    || item.configKey === 'security.login_account_max_failures'
  ) {
    return templateHintOf(item)
  }
  return item.description || ''
}

function widgetOf(item: SysConfig) {
  if (
    item.configKey === 'cashier.match.max_cancel_count'
    || item.configKey === 'cashier.old_member_success_count'
    || item.configKey === 'cashier.auto_blacklist_unpaid_count'
    || item.configKey === 'cashier.max_unfinished_orders'
    || item.configKey === 'cashier.line_switch_unopened_minutes'
    || item.configKey === 'cashier.api_probe_alert_fail_rate'
    || item.configKey === 'cashier.api_probe_alert_min_samples'
    || item.configKey === 'ai_review.timeout_seconds'
    || item.configKey === 'ai_review.receipt_required_amount'
    || item.configKey === 'ai_review.amount_tolerance'
    || item.configKey === AUTO_APPROVE_CONFIDENCE_KEY
    || item.configKey === 'alipay_receipt.amount_tolerance'
  ) return 'number'
  if (item.configKey === 'ai_review.api_key') return 'password'
  if (item.configKey === 'ai_review.enabled' || item.configKey === 'ai_review.auto_approve') return 'switch'
  if (item.configKey === 'ai_review.reasoning_effort' || item.configKey === 'ai_review.review_reasoning_effort') return 'select'
  return item.uiWidget || 'text'
}

const AI_REASONING_EFFORT_OPTIONS: UiOption[] = [
  { label: '模型默认', value: '' },
  { label: 'low', value: 'low' },
  { label: 'medium', value: 'medium' },
  { label: 'high', value: 'high' },
]

function optionsOf(item: SysConfig): UiOption[] {
  const parsed = parseJson<UiOption[]>(item.uiOptions, [])
  if (parsed.length > 0) return parsed
  if (item.configKey === 'ai_review.reasoning_effort' || item.configKey === 'ai_review.review_reasoning_effort') {
    return AI_REASONING_EFFORT_OPTIONS
  }
  return parsed
}

function propsOf(item: SysConfig): Record<string, unknown> {
  return parseJson<Record<string, unknown>>(item.uiProps, {})
}

function numberDraft(item: SysConfig) {
  const raw = draft[item.configKey]
  if (raw == null || String(raw).trim() === '') {
    return item.configKey === AUTO_APPROVE_CONFIDENCE_KEY ? undefined : 0
  }
  const n = Number(raw)
  return Number.isFinite(n) ? n : (item.configKey === AUTO_APPROVE_CONFIDENCE_KEY ? undefined : 0)
}

function isAutoApproveConfidence(value: string) {
  if (!/^\d+$/.test(value.trim())) return false
  const n = Number(value)
  return Number.isInteger(n) && n >= 85 && n <= 100
}

function numberProps(item: SysConfig) {
  if (item.configKey === 'ai_review.timeout_seconds') {
    return { min: 10, max: 240, step: 1 }
  }
  if (item.configKey === AUTO_APPROVE_CONFIDENCE_KEY) {
    return { min: 85, max: 100, step: 1, precision: 0, placeholder: '85-100' }
  }
  if (item.configKey === 'ai_review.receipt_required_amount' || item.configKey === 'alipay_receipt.amount_tolerance') {
    return { min: 0, step: 0.01, precision: 2 }
  }
  if (item.configKey === 'ai_review.amount_tolerance') {
    return { min: 0, max: 10, step: 0.01, precision: 2 }
  }
  const p = propsOf(item)
  const fallbackMin = item.configKey === 'cashier.auto_blacklist_unpaid_count'
    || item.configKey === 'cashier.max_unfinished_orders'
    || item.configKey === 'cashier.line_switch_unopened_minutes'
    || item.configKey === 'cashier.api_probe_alert_fail_rate'
    || item.configKey === 'cashier.api_probe_alert_min_samples'
    ? 0
    : item.configKey === 'ai_review.timeout_seconds'
      ? 10
      : item.configKey === 'cashier.match.max_cancel_count' || item.configKey === 'cashier.old_member_success_count'
        ? 1
        : undefined
  const fallbackMax = item.configKey === 'cashier.auto_blacklist_unpaid_count'
    || item.configKey === 'cashier.max_unfinished_orders'
    || item.configKey === 'cashier.api_probe_alert_fail_rate'
    ? 100
    : item.configKey === 'ai_review.timeout_seconds'
      ? 300
      : undefined
  const step = numberOf(p.step) ?? 1
  const decimals = String(step).split('.')[1]?.length ?? 0
  return {
    min: numberOf(p.min) ?? fallbackMin,
    max: numberOf(p.max) ?? fallbackMax,
    step,
    ...(decimals > 0 ? { precision: decimals } : {}),
  }
}

function numberOf(v: unknown): number | undefined {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v)
    return Number.isFinite(n) ? n : undefined
  }
  return undefined
}

function unitOf(item: SysConfig) {
  const unit = propsOf(item).unit
  if (typeof unit === 'string' && unit) return unit
  if (item.configKey === 'cashier.auto_blacklist_unpaid_count' || item.configKey === 'cashier.max_unfinished_orders') return '笔'
  if (item.configKey === 'ai_review.timeout_seconds') return '秒'
  if (
    item.configKey === 'ai_review.receipt_required_amount'
    || item.configKey === 'ai_review.amount_tolerance'
    || item.configKey === 'alipay_receipt.amount_tolerance'
  ) return '元'
  return ''
}

function maxLengthOf(item: SysConfig) {
  const max = propsOf(item).maxlength
  return typeof max === 'number' ? max : undefined
}

function placeholderOf(item: SysConfig) {
  const ph = propsOf(item).placeholder
  if (typeof ph === 'string') return ph
  if (item.configKey === 'ai_review.review_model') return 'gpt-6.2-sol'
  if (item.configKey === 'tenant.maintenance.message') {
    return '留空使用默认：系统正在维护中，暂停服务，请稍后再试'
  }
  if (item.configKey === 'platform.maintenance.message') {
    return '留空使用默认：平台正在维护中，暂停服务，请稍后再试'
  }
  return '请输入配置值'
}

function textareaRowsOf(item: SysConfig) {
  if (widgetOf(item) === 'json') return 6
  if (item.configKey === 'usdt_recharge_notify_template' || item.configKey === 'usdt_bot_reply_template') return 5
  return 3
}

function templateHintOf(item: SysConfig): string {
  if (item.configKey === 'usdt_recharge_notify_template') {
    return '占位符：{orderNo} {usdtAmount} {effectiveRate} {cnyAmount} {walletAddress}；未配置时使用系统默认格式'
  }
  if (item.configKey === 'usdt_bot_reply_template') {
    return '占位符：{walletAddress} {walletPrefix} {walletSuffix}；用于 Telegram 机器人 /usdt 命令回复'
  }
  if (item.configKey === 'tenant.maintenance.message') {
    return '系统维护模式开启后，商户 API 与收银台下单接口返回 503 时展示此文案；留空则使用系统默认提示'
  }
  if (item.configKey === 'platform.maintenance.message') {
    return '平台维护模式开启后，除超管外所有入口返回 503 时展示此文案；留空则使用系统默认提示'
  }
  if (item.configKey === 'withdraw.order.auto_forward_max_amount') {
    return '超过该金额的代付订单不再自动转发，改为等待运营手动选路；留空或 0 表示不限制。总开关 withdraw.order.auto_forward_enabled 关闭时本项无效'
  }
  if (item.configKey === 'order.auto_fail_on_upstream_failure') {
    return '开启后，上游同步下单/手动转发/回调失败时自动将订单标为失败并通知商户（代付同时退款）；关闭则停留在转发失败，由运营手动处置'
  }
  if (item.configKey === 'cashier.session_expire_minutes') {
    return '收银台链接有效期（分钟），从商户下单起算。只约束填写姓名和等待匹配阶段；已生成代收单后不再按此判过期'
  }
  if (item.configKey === 'cashier.match_timeout_minutes') {
    return '收银台订单过期时间（分钟）。撮合与转通道统一使用：撮合从撮合成功起算，到期释放代付、代收过期；转通道从下单成功起算，到期未支付则代收过期。不受链接有效期截断'
  }
  if (item.configKey === 'cashier.match.max_cancel_count') {
    return '代付单被收银台换号取消的最大次数。超过后不再参与收银台撮合，仍可手动转发。数值设得很大时等于不限制，默认 3'
  }
  if (item.configKey === 'cashier.old_member_success_count') {
    return '收银台外层：累计代收成功次数达到该值视为老会员，否则为新会员。两类会员分别按代收产品上的匹配顺序尝试。最小为 1'
  }
  if (item.configKey === 'cashier.forward_wait_seconds') {
    return '未撮合到代付单时先等待并每秒重试，到期后继续下一步。外层按产品上的匹配顺序，标准模式再向通道下单，内层再试码商收款号。商户开启空单开关的内层支付宝产品，没有码商收款号时再向通道下单。0 表示不等待，最大 300'
  }
  if (item.configKey === 'cashier.auto_blacklist_unpaid_count') {
    return '同一付款方最近连续这么多笔已结束的收银台订单都是超时或取消时，再次点开始支付会被自动拉黑，并提示联系客服。代收成功会打断连续次数，审核失败不计入。填 0 关闭。删除黑名单或解除拉黑后，从当时重新计数'
  }
  if (item.configKey === 'cashier.max_unfinished_orders') {
    return '同一会员同时持有的未完成收银台链接和订单达到这个数时，商户再下单会直接失败，不再返回链接。计入未过期且还没付款的链接、待付款、待审核和异常订单。超过「未打开自动换线路」时间仍没打开的链接不算。填 0 不限制'
  }
  if (item.configKey === 'cashier.line_switch_unopened_minutes') {
    return '同一会员上次在某条线路拿到的收银台链接，超过这么多分钟仍未打开，下次下单自动换一条启用线路。0 表示关闭。没有会员标识时不切换。只影响新订单'
  }
  if (item.configKey === 'cashier.api_probe_alert_fail_rate') {
    return '某条 API 线路最近 10 分钟测速不通的比例达到这个百分数时，往告警飞机群发消息。同一线路 30 分钟内只发一次。0 表示关闭。未配置告警飞机群时不发'
  }
  if (item.configKey === 'cashier.api_probe_alert_min_samples') {
    return '最近 10 分钟某条 API 线路的测速次数少于此值时不告警，避免个别会员网络差误报'
  }
  if (item.configKey === 'security.login_lock_minutes') {
    return 'IP 被临时锁定的时长（分钟）。同一账号因密码或谷歌验证码累计错误被锁定时，锁定时长也用这个值'
  }
  if (item.configKey === 'security.login_account_max_failures') {
    return '同一账号累计这么多次密码或谷歌验证码错误后锁定该账号，不区分来源 IP。锁定时长与「登录失败锁定时长」相同。换 IP 继续尝试也会被拦住'
  }
  if (item.configKey === 'alipay_receipt.enabled') {
    return '开启后每 15 秒增量拉取新邮件。正常大约 15～30 秒内核对出结果，积压时大约 2 分钟。先按付款人姓名找订单（忽略空格和间隔点），金额最后核对；银行卡回单金额可以含 0.1% 手续费（最低 0.10 元）；卡号尾号对得上时不比较银行名称。唯一命中待审核订单时，按下一开关决定是否自动审核通过。已经审核完成或同一流水号重复发送的，回单说明里会写明原因。开启并填写邮箱后，收银台异常页才会展示该邮箱'
  }
  if (item.configKey === 'alipay_receipt.gmail_address') {
    return '付款方在支付宝申请电子回单时填写的接收邮箱，须是 Gmail。服务器需要能访问 imap.gmail.com'
  }
  if (item.configKey === 'alipay_receipt.gmail_app_password') {
    return 'Google 账号开启两步验证后生成的 16 位应用专用密码。已保存的密码显示为 ***，不修改请保持原样再保存'
  }
  if (item.configKey === 'alipay_receipt.auto_approve') {
    return '回单只命中一笔待审核订单时是否自动审核通过。通过后会在订单备注末尾追加流水号、付款人、金额和付款时间。付款人一致但收款账号、收款人、银行、账户类型、付款时间或金额不一致，且只对应一笔订单时，也会把该订单标为异常并推送进审单列表。核对通过但本开关关闭、或自动审核失败时，订单同样进入审单列表。和人工同时点审核时，先完成的生效，后到的会提示刷新。关闭后只留下核对记录，不自动通过，也不自动标异常'
  }
  if (item.configKey === 'alipay_receipt.amount_tolerance') {
    return '回单金额允许比订单金额少的差额（元）。支付宝付款有优惠时实付会变少；其他信息都一致、少付不超过该值，且凭证 AI 识别出的优惠正好等于少付金额时仍算一致，订单按订单金额入账，备注写明少了多少。凭证没识别到优惠、或未开启 AI 凭证分析时不放宽。0 表示金额须完全一致。银行卡回单的转账手续费不受此项影响，始终允许'
  }
  if (item.configKey === 'alipay_receipt.recommend') {
    return '开启后，需要上传凭证的收银台付款页会提示会员申请支付宝电子回单并发送到上方邮箱，方便加快审核。须同时开启回单自动核对并填写邮箱才生效。推荐发送回单不能代替上传付款截图'
  }
  if (item.configKey === 'ai_review.enabled') {
    return '开启后会员上传付款凭证时由 AI 识别截图，并与订单金额、收款人、时间等核对，结果显示在审单页供审核参考。须同时填写 AI 服务地址、密钥和模型才生效'
  }
  if (item.configKey === 'ai_review.auto_approve') {
    return '须先开启「AI 凭证分析」，并填写「AI 自动审单可信度」。开启后核对全部通过、可信度达标且满足 AI 风控条件的订单自动通过；其余交人工审核，不会要求会员上传回单。订单金额达到「大额回单核实金额」时，即使核对通过也要求上传回单。AI 不会驳回订单'
  }
  if (item.configKey === AUTO_APPROVE_CONFIDENCE_KEY) {
    return '开启「AI 自动审单」前必须填写，85-100 的整数。AI 可信度达到此值且核对全部通过的订单才自动通过；低于此值的交人工审核。自动审单开启期间不能清空'
  }
  if (item.configKey === 'ai_review.base_url') {
    return 'OpenAI 兼容接口地址，须为 https 公网地址，填到 /v1 为止，如 https://api.openai.com/v1。内网或本机地址会被拒绝。地址、密钥、模型都填写后 AI 凭证分析才生效'
  }
  if (item.configKey === 'ai_review.api_key') {
    return 'AI 服务的 API Key。已保存的密钥显示为 ***，不修改请保持原样再保存'
  }
  if (item.configKey === 'ai_review.model') {
    return '支持识图的模型名称，如 gpt-4o、gpt-6-luna、qwen-vl-max。保存地址、密钥和模型后，可用「测试连接」确认可用；若填写了复审模型，测试连接会同时检测复审模型'
  }
  if (item.configKey === 'ai_review.timeout_seconds') {
    return '单次调用 AI 服务的超时时间，范围 10 到 240 秒。超时后自动重试，共 3 次'
  }
  if (item.configKey === 'ai_review.reasoning_effort') {
    return '主审模型的推理等级，等级越高越仔细，也越慢、费用越高。只对 OpenAI 官方接口生效，模型不支持时会自动忽略。选「模型默认」表示不指定等级'
  }
  if (item.configKey === 'ai_review.review_model') {
    return '主审结论为「发现问题」时，再用此模型复审一次，并以复审结果为准，自动审单也按复审结果处理。「需人工核实」直接交人工审核。与主审使用同一服务地址和密钥。留空或与主审模型相同则不复审。截图已被其他订单用过时不复审。保存后可用「测试连接」只检测复审模型'
  }
  if (item.configKey === 'ai_review.review_reasoning_effort') {
    return '复审模型的推理等级，规则与「AI 推理等级」相同'
  }
  if (item.configKey === 'ai_review.receipt_required_amount') {
    return 'AI 核对通过且风控条件都满足时，订单金额达到此值也不直接通过，改为要求会员上传支付宝电子回单，以回单上的真实付款金额为准。未开启支付宝回单时交人工审核。0 表示关闭'
  }
  if (item.configKey === 'ai_review.amount_tolerance') {
    return 'AI 核对凭证时，实付金额比订单金额多或少不超过此值视为一致，同时不超过订单金额的 10%。0 表示金额须完全一致。转银行卡的转账手续费不受此项影响，始终允许。订单仍按订单金额入账'
  }
  if (item.configKey === 'cashier.base_url') {
    return '收银台 H5 域名根路径，用于拼接付款链接（商户下单响应 payData）。与本后台同项目时填后台域名，如 https://admin.example.com'
  }
  if (item.configKey === 'cashier.split_enabled') {
    return '收银台撮合拆单总开关；还须同时开启对应代收商户的拆单开关才会拆单'
  }
  if (item.configKey === 'withdraw.order.share_enabled') {
    return '开启后，本系统未转发的代付单可供收银台撮合使用'
  }
  return ''
}

function setDraft(key: string, value: string) {
  draft[key] = value
}

async function persistConfig(configKey: string, configValue: string) {
  const payload = { configKey, configValue }
  if (props.platform) await sysConfigApi.savePlatform(payload)
  else await sysConfigApi.saveTenant(payload)
}

async function saveItem(item: SysConfig) {
  const value = draft[item.configKey] ?? ''
  if (item.configKey === 'usdt_wallet_address') {
    const err = validateTrc20Address(value)
    if (err) {
      ElMessage.warning(err)
      return
    }
  }
  if (item.configKey === AUTO_APPROVE_CONFIDENCE_KEY) {
    const confidence = value.trim()
    if (confidence && !isAutoApproveConfidence(confidence)) {
      ElMessage.warning('AI 自动审单可信度须为 85-100 的整数')
      return
    }
    if (!confidence && draft['ai_review.auto_approve'] === 'true') {
      ElMessage.warning('AI 自动审单已开启，「AI 自动审单可信度」不能为空；如需清空请先关闭 AI 自动审单')
      return
    }
  }
  savingKey.value = item.configKey
  try {
    if (item.configKey === 'ai_review.auto_approve' && autoApproveConfidenceItem.value) {
      const confidence = (draft[AUTO_APPROVE_CONFIDENCE_KEY] ?? '').trim()
      const turningOn = draft[item.configKey] === 'true'
      if (confidence && !isAutoApproveConfidence(confidence)) {
        ElMessage.warning('AI 自动审单可信度须为 85-100 的整数')
        return
      }
      if (turningOn && !confidence) {
        const alreadyOn = props.items.find(row => row.configKey === 'ai_review.auto_approve')?.configValue === 'true'
        ElMessage.warning(alreadyOn
          ? 'AI 自动审单已开启，「AI 自动审单可信度」不能为空；如需清空请先关闭 AI 自动审单'
          : '请先填写并保存「AI 自动审单可信度」（85-100），再开启 AI 自动审单')
        return
      }
      if (turningOn) {
        await persistConfig(AUTO_APPROVE_CONFIDENCE_KEY, confidence)
        await persistConfig(item.configKey, draft[item.configKey] ?? '')
      } else {
        await persistConfig(item.configKey, draft[item.configKey] ?? '')
        if (confidence || autoApproveConfidenceItem.value.configValue) {
          await persistConfig(AUTO_APPROVE_CONFIDENCE_KEY, confidence)
        }
      }
    } else {
      await persistConfig(item.configKey, draft[item.configKey] ?? '')
    }
    ElMessage.success('保存成功')
    emit('saved')
  } finally {
    savingKey.value = ''
  }
}

async function testAiConnection(target?: 'review') {
  const loading = target === 'review' ? testingReviewAi : testingAi
  loading.value = true
  try {
    const result = await cashierAiApi.testConnection(target)
    const elapsed = result.elapsedMs != null ? `（${result.elapsedMs} 毫秒）` : ''
    if (result.ok) ElMessage.success(`${result.message || '连接成功'}${elapsed}`)
    else ElMessage.error(result.message || '连接失败')
  } finally {
    loading.value = false
  }
}

async function resetItem(item: SysConfig) {
  await ElMessageBox.confirm(`确认将「${item.configName || item.configKey}」恢复默认值？`, '重置确认', { type: 'warning' })
  if (props.platform) await sysConfigApi.resetPlatform(item.configKey)
  else await sysConfigApi.resetTenant(item.configKey)
  ElMessage.success('已恢复默认值')
  emit('saved')
}
</script>

<style scoped>
.schema-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.config-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 20px 24px;
}

.config-header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.config-title {
  font-size: 15px;
  font-weight: 600;
  color: #1e293b;
}

.config-desc {
  margin-top: 6px;
  font-size: 13px;
  color: #334155;
  line-height: 1.5;
}

.config-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}

.config-body {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.config-footer {
  margin-top: 12px;
  font-size: 12px;
  color: #334155;
}

.switch-hint,
.unit-hint {
  font-size: 13px;
  color: #334155;
}

.auto-confidence {
  margin-top: 14px;
}

.required-label {
  font-size: 13px;
  font-weight: 600;
  color: #1e293b;
}

.required-label::after {
  content: ' *';
  color: #dc2626;
}

.text-muted {
  color: #334155;
}

.textarea-field {
  flex: 1;
  min-width: 280px;
  max-width: 640px;
}

.template-hint {
  margin: 8px 0 0;
  font-size: 12px;
  color: #334155;
  line-height: 1.5;
}
</style>
