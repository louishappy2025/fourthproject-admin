<template>
  <el-dialog
    :model-value="modelValue"
    title="代收商户对接信息"
    width="620px"
    :close-on-click-modal="false"
    @update:model-value="$emit('update:modelValue', $event)"
    @open="onOpen"
  >
    <div v-loading="loading" class="api-info-body">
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
            <span class="api-info-label">开户密码</span>
            <span class="api-info-value mono secret">{{ apiInfo.loginPassword || '尚未设置' }}</span>
          </div>
          <div class="api-info-row">
            <span class="api-info-label">代收网关</span>
            <span class="api-info-value mono">{{ apiInfo.payApiGateway }}</span>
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
        <p class="api-info-hint">商户需将回调 IP 加入白名单；下单时 productId 传通道编码。收银台请走同一下单地址，传 payMode=cashier 与 userId，支付链接在返回的 payData。</p>
      </template>
    </div>
    <template #footer>
      <el-button @click="$emit('update:modelValue', false)">关闭</el-button>
      <el-button type="primary" :disabled="!apiInfo" @click="copyAllApiInfo">一键复制</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { payMerchantApi } from '@/api/merchant'
import type { PayMerchantApiInfo } from '@/types'

const props = defineProps<{
  modelValue: boolean
  merchantId: number
}>()

defineEmits<{
  (e: 'update:modelValue', v: boolean): void
}>()

const loading = ref(false)
const apiInfo = ref<PayMerchantApiInfo | null>(null)

function formatChannelCodes(codes?: string[] | null) {
  return codes?.length ? codes.join(', ') : '-'
}

function buildApiInfoText(info: PayMerchantApiInfo) {
  return [
    `商户号：${info.account}`,
    `商户名称：${info.merchantName}`,
    `API 密钥：${info.secretKey}`,
    `开户密码：${info.loginPassword || '尚未设置'}`,
    `代收网关：${info.payApiGateway}`,
    `下单地址：${info.orderUrl || '-'}`,
    `查询地址：${info.queryUrl || '-'}`,
    `平台 IP：${info.serverIp}`,
    `回调 IP：${info.callbackIp || info.serverIp}`,
    `通道编码：${formatChannelCodes(info.channelCodes)}`,
    '收银台：同一下单地址，增加 payMode=cashier、userId；支付链接字段为 payData',
  ].join('\n')
}

async function onOpen() {
  if (!props.merchantId) return
  apiInfo.value = null
  loading.value = true
  try {
    apiInfo.value = await payMerchantApi.getApiInfo(props.merchantId)
  } finally {
    loading.value = false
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
</script>

<style scoped>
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
  color: #64748b;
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
.api-info-hint { margin: 16px 0 0; font-size: 12px; color: #94a3b8; line-height: 1.5; }
</style>
