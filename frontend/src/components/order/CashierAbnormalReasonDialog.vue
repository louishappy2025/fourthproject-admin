<template>
  <el-dialog
    v-model="visible"
    title="标记异常"
    width="480px"
    :close-on-click-modal="false"
    append-to-body
    @closed="onClosed"
  >
    <p class="hint">异常说明会展示给付款方，请勿填写内部信息。订单仍为待审核，之后仍可通过或驳回。</p>
    <el-form label-position="top">
      <el-form-item label="异常原因" required>
        <el-autocomplete
          v-model="reason"
          :fetch-suggestions="queryReasons"
          placeholder="请选择或输入异常原因"
          style="width: 100%"
          trigger-on-focus
          clearable
          :maxlength="200"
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
import { ref } from 'vue'
import { ElMessage } from 'element-plus'

const ABNORMAL_REASON_OPTIONS = [
  '上传回单不正确，请联系客服提供正确回单',
  '转账金额不对,请联系客服',
  '胡乱上传凭证',
  '收款账号或收款人与收款信息不符',
] as const

const visible = ref(false)
const reason = ref('')
let resolveFn: ((value: string | null) => void) | null = null
let settled = false

function queryReasons(query: string, cb: (items: { value: string }[]) => void) {
  const q = query.trim()
  const list = ABNORMAL_REASON_OPTIONS
    .filter(item => !q || item.includes(q))
    .map(value => ({ value }))
  cb(list)
}

function prompt(initial?: string): Promise<string | null> {
  reason.value = initial?.trim() || ''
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
    ElMessage.warning('请选择或输入异常原因')
    return
  }
  if (value.length > 200) {
    ElMessage.warning('异常说明不能超过200个字')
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
