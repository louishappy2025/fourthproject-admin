<template>
  <el-dialog
    v-model="visible"
    title="上传凭证"
    width="480px"
    :close-on-click-modal="false"
    append-to-body
    @closed="onClosed"
  >
    <p class="hint">代会员上传转账凭证。提交后订单进入待审核。仅支持 jpg、png、webp，按文件内容识别，改扩展名无效。最多 5 张，每张不超过 10MB，请上传原图。</p>
    <input
      ref="inputRef"
      class="file-input"
      type="file"
      accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
      multiple
      @change="onPick"
    >
    <el-button @click="inputRef?.click()">选择图片</el-button>
    <ul v-if="items.length" class="proof-list">
      <li v-for="item in items" :key="item.id">
        <img :src="item.url" alt="">
        <span>{{ item.file.name }}</span>
        <el-button text type="danger" @click="remove(item.id)">移除</el-button>
      </li>
    </ul>
    <template #footer>
      <el-button @click="cancel">取消</el-button>
      <el-button type="primary" :disabled="!items.length" @click="confirm">确认上传</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { isProofImageFile, PROOF_IMAGE_TYPE_MESSAGE } from '@/utils/proofImage'

const PROOF_MAX_BYTES = 10 * 1024 * 1024
const PROOF_MAX_COUNT = 5

interface ProofItem {
  id: number
  file: File
  url: string
}

const visible = ref(false)
const inputRef = ref<HTMLInputElement | null>(null)
const items = ref<ProofItem[]>([])
let seq = 0
let resolveFn: ((value: File[] | null) => void) | null = null
let settled = false

function clearItems() {
  for (const item of items.value) URL.revokeObjectURL(item.url)
  items.value = []
}

function prompt(): Promise<File[] | null> {
  clearItems()
  settled = false
  visible.value = true
  return new Promise((resolve) => {
    resolveFn = resolve
  })
}

function settle(value: File[] | null) {
  if (settled) return
  settled = true
  resolveFn?.(value)
  resolveFn = null
}

function onPick(ev: Event) {
  const input = ev.target as HTMLInputElement
  const picked = Array.from(input.files || [])
  input.value = ''
  if (!picked.length) return
  void acceptPicked(picked)
}

async function acceptPicked(picked: File[]) {
  const room = PROOF_MAX_COUNT - items.value.length
  if (room <= 0) {
    ElMessage.warning('最多上传 5 张凭证图片')
    return
  }
  const batch = picked.slice(0, room)
  if (picked.length > room) ElMessage.warning('最多上传 5 张凭证图片')
  for (const file of batch) {
    if (!await isProofImageFile(file)) {
      ElMessage.warning(PROOF_IMAGE_TYPE_MESSAGE)
      continue
    }
    if (file.size > PROOF_MAX_BYTES) {
      ElMessage.warning('凭证图片大小不能超过 10MB')
      continue
    }
    items.value.push({ id: ++seq, file, url: URL.createObjectURL(file) })
  }
}

function remove(id: number) {
  const index = items.value.findIndex(item => item.id === id)
  if (index < 0) return
  URL.revokeObjectURL(items.value[index].url)
  items.value.splice(index, 1)
}

function confirm() {
  if (!items.value.length) {
    ElMessage.warning('请选择凭证图片')
    return
  }
  const files = items.value.map(item => item.file)
  settle(files)
  visible.value = false
}

function cancel() {
  visible.value = false
  settle(null)
}

function onClosed() {
  settle(null)
  clearItems()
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
.file-input {
  display: none;
}
.proof-list {
  list-style: none;
  margin: 12px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.proof-list li {
  display: flex;
  align-items: center;
  gap: 8px;
}
.proof-list img {
  width: 48px;
  height: 48px;
  object-fit: cover;
  border-radius: 4px;
  background: #f1f5f9;
}
.proof-list span {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  word-break: break-all;
}
</style>
