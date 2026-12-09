<template>
  <div class="tier-editor">
    <div v-for="(row, index) in rows" :key="index" class="tier-row">
      <el-select v-model="row.kind" size="small" class="tier-kind">
        <el-option label="固定金额" value="fixed" />
        <el-option label="金额范围" value="range" />
      </el-select>
      <el-input v-if="row.kind === 'fixed'" v-model="row.amount" size="small" placeholder="金额" />
      <template v-else>
        <el-input v-model="row.minAmount" size="small" placeholder="最低" />
        <span class="tier-sep">~</span>
        <el-input v-model="row.maxAmount" size="small" placeholder="最高" />
      </template>
      <el-input v-model="row.ratePct" size="small" class="tier-rate" placeholder="费率%，空=默认" />
      <el-button text type="danger" size="small" :disabled="rows.length <= 1" @click="remove(index)">删除</el-button>
    </div>
    <el-button size="small" :disabled="rows.length >= 50" @click="add">添加档位</el-button>
    <p v-if="hint" class="tier-hint">{{ hint }}</p>
  </div>
</template>

<script setup lang="ts">
import { emptyAmountTierDraft, type AmountTierDraft } from '@/utils/amountLimit'

const rows = defineModel<AmountTierDraft[]>({ required: true })

defineProps<{
  hint?: string
}>()

function add() {
  if (rows.value.length >= 50) return
  rows.value.push(emptyAmountTierDraft())
}

function remove(index: number) {
  if (rows.value.length <= 1) return
  rows.value.splice(index, 1)
}
</script>

<style scoped>
.tier-editor { width: 100%; }
.tier-row { display: flex; align-items: center; gap: 6px; margin-bottom: 6px; }
.tier-kind { width: 108px; flex-shrink: 0; }
.tier-rate { width: 132px; flex-shrink: 0; }
.tier-sep { color: #334155; flex-shrink: 0; }
.tier-hint { margin: 4px 0 0; font-size: 12px; color: #334155; line-height: 1.4; }
</style>
