<template>
  <el-dialog
    :model-value="modelValue"
    :title="title"
    width="480px"
    :close-on-click-modal="false"
    @update:model-value="emit('update:modelValue', $event)"
    @open="loadOptions"
  >
    <p class="hint">{{ hint || '未设置或线路停用时，新链接使用系统收银台域名。已经发出的链接不会变。' }}</p>
    <p v-if="disabledHint" class="hint">{{ disabledHint }}</p>
    <el-form label-width="72px">
      <el-form-item label="线路">
        <el-select v-model="choice" filterable style="width: 100%" :loading="loading">
          <el-option label="默认（系统收银台域名）" :value="0" />
          <el-option
            v-for="line in options"
            :key="line.id"
            :label="`${line.lineName}（${line.domain}）`"
            :value="line.id"
          />
        </el-select>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" :loading="saving" @click="confirm">保存</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { cashierLineApi } from '@/api/cashierLine'
import type { CashierLine } from '@/types'

const props = defineProps<{
  modelValue: boolean
  title?: string
  currentLineId?: number | null
  currentLineName?: string | null
  hint?: string
  saving?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [open: boolean]
  confirm: [lineId: number | null]
}>()

const options = ref<CashierLine[]>([])
const loading = ref(false)
const choice = ref(0)

const disabledHint = computed(() => {
  const id = props.currentLineId
  const name = props.currentLineName
  if (id == null || !name) return ''
  if (options.value.some(line => line.id === id)) return ''
  return `当前线路「${name}」已停用，新链接已使用系统收银台域名。保存为默认会清除这条线路。`
})

async function loadOptions() {
  loading.value = true
  try {
    options.value = await cashierLineApi.options() ?? []
    const current = props.currentLineId
    choice.value = current != null && options.value.some(line => line.id === current) ? current : 0
  } finally {
    loading.value = false
  }
}

function confirm() {
  emit('confirm', choice.value > 0 ? choice.value : null)
}
</script>

<style scoped>
.hint { margin: 0 0 12px; font-size: 13px; color: #334155; line-height: 1.5; }
</style>
