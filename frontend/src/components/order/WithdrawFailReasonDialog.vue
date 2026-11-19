<template>
  <el-dialog
    v-model="visible"
    title="标记失败"
    width="480px"
    :close-on-click-modal="false"
    append-to-body
    @closed="onClosed"
  >
    <p class="hint">{{ hint }}</p>
    <el-form label-position="top">
      <el-form-item label="失败原因" required>
        <el-autocomplete
          v-model="reason"
          :fetch-suggestions="queryReasons"
          placeholder="请选择或输入失败原因"
          style="width: 100%"
          trigger-on-focus
          clearable
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="cancel">取消</el-button>
      <el-button type="primary" @click="confirm">确认标记</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'

const FAIL_REASON_OPTIONS = [
  '支付风险中断',
  '支付中断,多次打款失败',
  '风控黑名单拦截',
  '支付宝账号无效，请核实无误后重新提交',
  '商户要求驳回',
] as const

const visible = ref(false)
const reason = ref('')
const childOrder = ref(false)
let resolveFn: ((value: string | null) => void) | null = null
let settled = false

const hint = computed(() => childOrder.value
  ? '将退还余额，不会通知商户。商户通知由父单统一负责。操作不可逆。刚转发至三方的订单，5 分钟内不可强制标记失败。'
  : '将通知商户并退还余额，操作不可逆。刚转发至三方的订单，5 分钟内不可强制标记失败。')

function queryReasons(query: string, cb: (items: { value: string }[]) => void) {
  const q = query.trim()
  const list = FAIL_REASON_OPTIONS
    .filter(item => !q || item.includes(q))
    .map(value => ({ value }))
  cb(list)
}

function prompt(options?: { child?: boolean }): Promise<string | null> {
  reason.value = ''
  childOrder.value = !!options?.child
  settled = false
  visible.value = true
  return new Promise((resolve) => {
    resolveFn = resolve
  })
}

function settle(value: string | null) {
  if (settled) return
  settled = true
  resolveFn?.(value)
  resolveFn = null
}

function confirm() {
  const value = reason.value.trim()
  if (!value) {
    ElMessage.warning('请选择或输入失败原因')
    return
  }
  visible.value = false
  settle(value)
}

function cancel() {
  visible.value = false
  settle(null)
}

function onClosed() {
  settle(null)
}

defineExpose({ prompt })
</script>

<style scoped>
.hint {
  margin: 0 0 16px;
  color: var(--el-text-color-regular);
  font-size: 13px;
  line-height: 1.6;
}
</style>
