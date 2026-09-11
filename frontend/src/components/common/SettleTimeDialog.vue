<template>
  <el-dialog
    :model-value="modelValue"
    :title="title"
    width="420px"
    :close-on-click-modal="false"
    @update:model-value="$emit('update:modelValue', $event)"
    @open="onOpen"
  >
    <p class="hint">{{ hint }}</p>
    <el-form v-loading="loading" label-width="90px">
      <el-form-item label="结算时间">
        <el-time-picker
          v-model="formTime"
          format="HH:mm"
          value-format="HH:mm"
          placeholder="如 22:00"
          style="width: 100%"
          clearable
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="$emit('update:modelValue', false)">取消</el-button>
      <el-button :loading="saving" @click="handleClear">取消自动结算</el-button>
      <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { parseSettleTime } from '@/utils/settleTime'

const props = withDefaults(defineProps<{
  modelValue: boolean
  title: string
  hint?: string
  fetchTime: () => Promise<unknown>
  saveTime: (time: string) => Promise<unknown>
}>(), {
  hint: '到达设定时间后，系统会向绑定的 Telegram 群发送当日结算报告。清空时间并保存可取消自动结算。',
})

const emit = defineEmits<{
  (e: 'update:modelValue', v: boolean): void
  (e: 'saved', time: string): void
}>()

const loading = ref(false)
const saving = ref(false)
const formTime = ref<string | null>(null)

async function onOpen() {
  loading.value = true
  try {
    formTime.value = parseSettleTime(await props.fetchTime()) || null
  } finally {
    loading.value = false
  }
}

async function persist(time: string) {
  saving.value = true
  try {
    await props.saveTime(time)
    emit('saved', time)
    emit('update:modelValue', false)
    ElMessage.success(time ? `已设置每日 ${time} 自动结算` : '已取消自动结算')
  } finally {
    saving.value = false
  }
}

async function handleSave() {
  await persist(formTime.value || '')
}

async function handleClear() {
  await persist('')
}
</script>

<style scoped>
.hint { margin: 0 0 12px; font-size: 13px; color: #64748b; line-height: 1.5; }
</style>
