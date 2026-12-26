<template>
  <el-dialog
    :model-value="modelValue"
    title="骗子规则提炼"
    width="min(900px, 96vw)"
    :close-on-click-modal="false"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <p class="page-desc">汇总所选时间内已完成的骗子画像，提炼风控条件参数、截图审单规则和待开发条件。只给出建议，确认采用后才会保存。AI 调用可能需要几十秒。</p>
    <div class="suggest-toolbar">
      <el-date-picker
        v-model="range"
        type="daterange"
        value-format="YYYY-MM-DD"
        range-separator="至"
        start-placeholder="开始日期"
        end-placeholder="结束日期"
        :clearable="false"
        style="width: 280px"
      />
      <el-button type="primary" :loading="suggesting" @click="generate">开始提炼</el-button>
    </div>
    <div v-loading="suggesting" element-loading-text="正在根据骗子画像提炼规则建议，通常需要几十秒">
      <p v-if="result" class="import-count">
        {{ result.from }} 至 {{ result.to }}，使用模型 {{ result.model || '-' }}，本次参考 {{ result.profileCount }} 份画像。
      </p>
      <div v-if="tagEntries.length" class="tag-row">
        <el-tag v-for="item in tagEntries" :key="item.tag" size="small" type="info">{{ item.tag }} {{ item.count }}</el-tag>
      </div>

      <template v-if="result">
        <h3 class="group-title">风控条件参数</h3>
        <p v-if="!riskItems.length" class="text-muted">暂无此类建议</p>
        <div v-for="(item, index) in riskItems" :key="`risk-${item.ruleType}-${index}`" class="suggest-card">
          <div class="suggest-card-head">
            <strong>{{ item.label || item.ruleType }}</strong>
            <el-tag size="small" :type="item.currentEnabled ? 'success' : 'info'">{{ item.current == null ? '尚未配置' : (item.currentEnabled ? '当前启用' : '当前停用') }}</el-tag>
          </div>
          <p class="suggest-content">当前 → 建议：{{ paramText(item.current) }} → {{ paramText(item.params) }}</p>
          <p v-if="item.reason" class="suggest-reason">理由：{{ item.reason }}</p>
          <div v-if="item.profileIds?.length" class="suggest-orders">
            依据画像：
            <el-button v-for="id in item.profileIds" :key="id" text type="primary" size="small" @click="emit('open-profile', id)">{{ id }}</el-button>
          </div>
          <div class="suggest-actions">
            <el-button type="primary" size="small" @click="emit('adopt-risk', item, index)">采用</el-button>
            <el-button size="small" @click="ignoreRisk(index)">忽略</el-button>
          </div>
        </div>

        <h3 class="group-title">截图审单规则</h3>
        <p v-if="!ruleItems.length" class="text-muted">暂无此类建议</p>
        <div v-for="(item, index) in ruleItems" :key="`rule-${index}`" class="suggest-card">
          <div class="suggest-card-head">
            <strong>{{ item.title }}</strong>
            <el-tag size="small" type="info">{{ cashierAiAppLabel(item.app) }}</el-tag>
          </div>
          <p class="suggest-content">{{ item.content }}</p>
          <p v-if="item.reason" class="suggest-reason">理由：{{ item.reason }}</p>
          <div v-if="item.profileIds?.length" class="suggest-orders">
            依据画像：
            <el-button v-for="id in item.profileIds" :key="id" text type="primary" size="small" @click="emit('open-profile', id)">{{ id }}</el-button>
          </div>
          <div class="suggest-actions">
            <el-button type="primary" size="small" @click="emit('adopt-rule', item, index)">采用</el-button>
            <el-button size="small" @click="ignoreRule(index)">忽略</el-button>
          </div>
        </div>

        <h3 class="group-title">待开发风控条件</h3>
        <p class="page-desc">这些条件目前系统还不能直接配置，仅供参考，可反馈给开发。</p>
        <p v-if="!newItems.length" class="text-muted">暂无此类建议</p>
        <div v-for="(item, index) in newItems" :key="`new-${index}`" class="suggest-card">
          <strong>{{ item.title }}</strong>
          <p class="suggest-content">{{ item.description }}</p>
          <p v-if="item.reason" class="suggest-reason">理由：{{ item.reason }}</p>
          <div v-if="item.profileIds?.length" class="suggest-orders">
            依据画像：
            <el-button v-for="id in item.profileIds" :key="id" text type="primary" size="small" @click="emit('open-profile', id)">{{ id }}</el-button>
          </div>
          <div class="suggest-actions">
            <el-button size="small" @click="ignoreNew(index)">忽略</el-button>
          </div>
        </div>
      </template>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { cashierScamApi } from '@/api/cashierScam'
import { cashierAiAppLabel } from '@/utils/cashierAi'
import { addCalendarDays, businessToday } from '@/utils/settlement'
import type {
  CashierScamNewConditionSuggestion,
  CashierScamReviewRuleSuggestion,
  CashierScamRiskParamSuggestion,
  CashierScamRuleSuggestResult,
} from '@/types'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  'adopt-risk': [item: CashierScamRiskParamSuggestion, index: number]
  'adopt-rule': [item: CashierScamReviewRuleSuggestion, index: number]
  'open-profile': [id: number]
}>()

const range = ref<[string, string]>(defaultRange())
const suggesting = ref(false)
const result = ref<CashierScamRuleSuggestResult | null>(null)
const riskItems = ref<CashierScamRiskParamSuggestion[]>([])
const ruleItems = ref<CashierScamReviewRuleSuggestion[]>([])
const newItems = ref<CashierScamNewConditionSuggestion[]>([])

const tagEntries = computed(() => {
  const counts = result.value?.tagCounts || {}
  return Object.entries(counts)
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count)
})

function ymd(date: { year: number; month: number; day: number }) {
  return `${date.year}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`
}

function defaultRange(): [string, string] {
  const end = businessToday()
  return [ymd(addCalendarDays(end, -29)), ymd(end)]
}

function daysBetween(from: string, to: string) {
  const start = Date.parse(`${from}T00:00:00`)
  const end = Date.parse(`${to}T00:00:00`)
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0
  return Math.round((end - start) / 86400000) + 1
}

function paramText(params?: Record<string, unknown> | null) {
  if (!params) return '未配置'
  const entries = Object.entries(params)
  if (!entries.length) return '未配置'
  return entries.map(([key, value]) => `${key}：${Array.isArray(value) ? value.join('、') : String(value)}`).join('；')
}

async function generate() {
  const [from, to] = range.value || []
  if (!from || !to) {
    ElMessage.warning('请选择统计日期')
    return
  }
  if (from > to) {
    ElMessage.warning('开始日期不能晚于结束日期')
    return
  }
  if (daysBetween(from, to) > 92) {
    ElMessage.warning('统计时间范围最多 92 天')
    return
  }
  suggesting.value = true
  try {
    const next = await cashierScamApi.suggestRules({ from, to })
    result.value = next
    riskItems.value = [...(next.riskParams || [])]
    ruleItems.value = [...(next.reviewRules || [])]
    newItems.value = [...(next.newConditions || [])]
    if (!riskItems.value.length && !ruleItems.value.length && !newItems.value.length) {
      ElMessage.success('这段时间没有可提炼的规则建议')
    }
  } finally {
    suggesting.value = false
  }
}

function ignoreRisk(index: number) { riskItems.value.splice(index, 1) }
function ignoreRule(index: number) { ruleItems.value.splice(index, 1) }
function ignoreNew(index: number) { newItems.value.splice(index, 1) }

function removeAdoptedRisk(index: number) { ignoreRisk(index) }
function removeAdoptedRule(index: number) { ignoreRule(index) }

watch(() => props.modelValue, (visible) => {
  if (!visible) return
  if (!range.value?.[0] || !range.value?.[1]) range.value = defaultRange()
})

defineExpose({ removeAdoptedRisk, removeAdoptedRule })
</script>

<style scoped>
.page-desc { margin: 0 0 12px; font-size: 13px; color: #475569; line-height: 1.6; }
.suggest-toolbar { display: flex; gap: 8px; margin-bottom: 12px; }
.import-count { margin: 0 0 12px; font-size: 13px; color: #334155; }
.tag-row { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
.group-title { margin: 16px 0 8px; font-size: 14px; color: #1e293b; }
.text-muted { color: #334155; font-size: 13px; }
.suggest-card {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 12px 14px;
  margin-bottom: 10px;
}
.suggest-card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.suggest-content,
.suggest-reason {
  margin: 0 0 6px;
  font-size: 13px;
  color: #334155;
  line-height: 1.6;
  white-space: pre-wrap;
}
.suggest-orders {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 8px;
  font-size: 13px;
  color: #475569;
}
.suggest-actions { display: flex; gap: 8px; }
</style>
