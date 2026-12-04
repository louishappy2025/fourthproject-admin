<template>
  <el-select
    :model-value="modelValue"
    filterable
    remote
    reserve-keyword
    :remote-method="remoteSearch"
    :loading="loading"
    placeholder="请搜索并选择商户"
    style="width: 100%"
    @update:model-value="onAccountChange"
    @visible-change="onDropdownVisible"
  >
    <el-option
      v-for="m in merchantOptions"
      :key="m.account"
      :label="optionLabel(m)"
      :value="m.account"
    />
  </el-select>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { payMerchantApi, withdrawMerchantApi } from '@/api/merchant'
import { useAuthStore } from '@/stores/auth'
import { formatBackendCny, formatBackendUsdt } from '@/utils/amountFormat'
import { withMoney } from '@/utils/settlement'
import type { Merchant, MerchantOption, MerchantSelectInfo } from '@/types'

const props = withDefaults(defineProps<{
  modelValue: string
  merchantType: 'pay' | 'withdraw'
  /** 还预付款等场景：选项中展示欠款/余额 */
  showFinanceInfo?: boolean
}>(), {
  showFinanceInfo: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  change: [merchant: MerchantSelectInfo | null]
}>()

const authStore = useAuthStore()
const loading = ref(false)
const merchantOptions = ref<MerchantOption[]>([])

function toSelectInfo(m: Pick<MerchantOption, 'account' | 'merchantName' | 'balance' | 'prepayUsdt' | 'prepayCny' | 'usdtMarkup'>): MerchantSelectInfo {
  return {
    account: m.account,
    merchantName: m.merchantName,
    balance: m.balance,
    prepayUsdt: m.prepayUsdt,
    prepayCny: m.prepayCny,
    usdtMarkup: Number(m.usdtMarkup ?? 0),
  }
}

function merchantFromRecord(m: Merchant): MerchantOption {
  return {
    id: m.id,
    account: m.account,
    merchantName: m.merchantName,
    agentName: m.agentName,
    status: m.status,
    balance: m.balance,
    prepayUsdt: m.prepayUsdt,
    prepayCny: m.prepayCny,
    usdtMarkup: m.usdtMarkup,
  }
}

function optionLabel(m: MerchantOption): string {
  const base = `${m.account} · ${m.merchantName}`
  if (!props.showFinanceInfo) return base
  const balance = formatBackendCny(m.balance ?? 0)
  if (props.merchantType === 'pay') {
    const prepay = formatBackendCny(m.prepayCny ?? 0)
    return `${base}（预付 ${withMoney(prepay)} / 余额 ${withMoney(balance)}）`
  }
  const debt = formatBackendUsdt(m.prepayUsdt ?? 0)
  return `${base}（欠款 ${debt} U / 余额 ${withMoney(balance)}）`
}

function canRemoteSearch(): boolean {
  return props.merchantType === 'pay'
    ? authStore.hasPermission('pay.merchant.view')
    : authStore.hasPermission('withdraw.merchant.view')
}

async function loadOptions() {
  loading.value = true
  try {
    const api = props.merchantType === 'pay' ? payMerchantApi : withdrawMerchantApi
    merchantOptions.value = await api.getOptions() || []
  } catch {
    merchantOptions.value = []
  } finally {
    loading.value = false
  }
}

async function remoteSearch(query: string) {
  const keyword = query.trim()
  if (!keyword) {
    await loadOptions()
    return
  }
  if (!canRemoteSearch()) {
    const lower = keyword.toLowerCase()
    merchantOptions.value = merchantOptions.value.filter(m =>
      m.account.toLowerCase().includes(lower) || m.merchantName.toLowerCase().includes(lower),
    )
    return
  }
  loading.value = true
  try {
    const api = props.merchantType === 'pay' ? payMerchantApi : withdrawMerchantApi
    const res = await api.getList({ account: keyword, pageNumber: 1, pageSize: 20, status: 1 })
    merchantOptions.value = (res.records ?? []).map(merchantFromRecord)
  } catch {
    merchantOptions.value = []
  } finally {
    loading.value = false
  }
}

async function resolveSelected(account: string): Promise<MerchantSelectInfo | null> {
  const cached = merchantOptions.value.find(m => m.account === account)
  if (cached) {
    const hasFinance = !props.showFinanceInfo
      || cached.balance != null
      || cached.prepayUsdt != null
      || cached.prepayCny != null
    if (cached.usdtMarkup != null || hasFinance) return toSelectInfo(cached)
  }
  try {
    const api = props.merchantType === 'pay' ? payMerchantApi : withdrawMerchantApi
    const res = await api.getList({ account, pageNumber: 1, pageSize: 1, status: 1 })
    const full = res.records?.find(r => r.account === account)
    if (full) return toSelectInfo(merchantFromRecord(full))
  } catch { /* ignore */ }
  return cached ? toSelectInfo(cached) : null
}

async function onAccountChange(account: string) {
  emit('update:modelValue', account)
  if (!account) {
    emit('change', null)
    return
  }
  emit('change', await resolveSelected(account))
}

function onDropdownVisible(visible: boolean) {
  if (visible && !merchantOptions.value.length) loadOptions()
}

watch(
  () => props.merchantType,
  () => {
    emit('update:modelValue', '')
    emit('change', null)
    merchantOptions.value = []
    loadOptions()
  },
  { immediate: true },
)
</script>
