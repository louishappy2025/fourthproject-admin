<template>
  <el-form-item label="限额模式">
    <el-select v-model="amountType" style="width: 100%">
      <el-option label="区间" value="range" />
      <el-option label="固定额度" value="fixed" />
      <el-option v-if="allowTiered" label="分档" value="tiered" />
    </el-select>
  </el-form-item>
  <template v-if="amountType === 'fixed'">
    <el-form-item label="固定额度">
      <el-input v-model="fixedText" placeholder="如 100, 200, 500" />
      <p class="form-hint">金额必须与其中某一档完全一致。多个额度用逗号或空格分隔。</p>
    </el-form-item>
  </template>
  <el-form-item v-else-if="amountType === 'tiered'" label="金额档位">
    <AmountTierEditor v-model="tiers" :hint="tierHint" />
  </el-form-item>
  <template v-else>
    <el-form-item label="最低限额">
      <el-input v-model="minAmount" placeholder="如: 100.00（留空不限）" />
    </el-form-item>
    <el-form-item label="最高限额">
      <el-input v-model="maxAmount" placeholder="如: 50000.00（留空不限）" />
      <p class="form-hint">{{ rangeHint }}</p>
    </el-form-item>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import AmountTierEditor from '@/components/common/AmountTierEditor.vue'
import type { AmountTierDraft } from '@/utils/amountLimit'

const amountType = defineModel<string | null | undefined>('amountType', { default: 'range' })
const minAmount = defineModel<number | string | null | undefined>('minAmount')
const maxAmount = defineModel<number | string | null | undefined>('maxAmount')
const fixedText = defineModel<string>('fixedText', { default: '' })
const tiers = defineModel<AmountTierDraft[]>('tiers', { default: () => [] })

const props = defineProps<{
  kind: 'channel' | 'product'
  allowTiered?: boolean
}>()

const tierHint = '1~50 档。固定金额不能重复，范围不能重叠（两端都含）。下单金额必须命中某一档。费率按百分比填写，留空表示该档不设费率，下单时再用商户费率。'

const rangeHint = computed(() =>
  props.kind === 'channel'
    ? '金额须落在最低和最高之间才会参与选路，留空表示这一侧不限。全部通道都不覆盖则拒单。'
    : '金额超出范围时下单会被拒绝，留空表示这一侧不限。',
)
</script>

<style scoped>
.form-hint { margin: 4px 0 0; font-size: 12px; color: #334155; line-height: 1.4; }
</style>
