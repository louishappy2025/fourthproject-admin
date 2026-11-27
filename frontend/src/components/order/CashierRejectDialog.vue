<template>
  <el-dialog
    v-model="visible"
    title="审核驳回"
    width="480px"
    :close-on-click-modal="false"
    append-to-body
    @closed="onClosed"
  >
    <p class="hint">{{ hint }}</p>
    <el-form label-position="top">
      <el-form-item label="驳回原因" required>
        <el-autocomplete
          v-model="reason"
          :fetch-suggestions="queryReasons"
          placeholder="请选择或输入驳回原因，展示给付款方"
          style="width: 100%"
          trigger-on-focus
          clearable
          :maxlength="200"
        />
      </el-form-item>
      <el-form-item label="内部备注">
        <el-input
          v-model="remark"
          type="textarea"
          :rows="2"
          maxlength="200"
          show-word-limit
          placeholder="仅后台可见，可不填"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="cancel">取消</el-button>
      <el-button type="danger" @click="confirm">确认驳回</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'

export interface CashierRejectInput {
  reason: string
  remark?: string
}

const REJECT_REASON_OPTIONS = [
  '回单涉嫌P图',
  '收款人未收到款项',
  '乱上传回单',
  '收款账号或收款人与收款信息不符',
] as const

const DEFAULT_HINT = '驳回后代收单失败，对应代付单恢复为可撮合。驳回原因会展示给付款方，内部备注只在后台订单详情中可见。'

const visible = ref(false)
const hint = ref(DEFAULT_HINT)
const reason = ref('')
const remark = ref('')
let resolveFn: ((value: CashierRejectInput | null) => void) | null = null
let settled = false

function queryReasons(query: string, cb: (items: { value: string }[]) => void) {
  const q = query.trim()
  cb(REJECT_REASON_OPTIONS.filter(item => !q || item.includes(q)).map(value => ({ value })))
}

function prompt(nextHint?: string): Promise<CashierRejectInput | null> {
  hint.value = nextHint?.trim() || DEFAULT_HINT
  reason.value = ''
  remark.value = ''
  settled = false
  visible.value = true
  return new Promise((resolve) => {
    resolveFn = resolve
  })
}

function settle(value: CashierRejectInput | null) {
  if (settled) return
  settled = true
  resolveFn?.(value)
  resolveFn = null
}

function confirm() {
  const nextReason = reason.value.trim()
  if (!nextReason) {
    ElMessage.warning('请选择或输入驳回原因')
    return
  }
  if (nextReason.length > 200) {
    ElMessage.warning('驳回原因不能超过200个字')
    return
  }
  const nextRemark = remark.value.trim()
  visible.value = false
  settle({ reason: nextReason, remark: nextRemark || undefined })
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
