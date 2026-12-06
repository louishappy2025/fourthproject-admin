<template>
  <el-dialog
    v-model="visible"
    title="谷歌激活码"
    width="420px"
    :close-on-click-modal="false"
    append-to-body
    @closed="onClosed"
  >
    <p v-if="username" class="who">账号：{{ username }}</p>
    <p class="warn">请线下转交本人。关闭后无法再次查看，过期或遗失需重新签发。</p>
    <div class="code">{{ code }}</div>
    <p v-if="expiresAt" class="expire">有效期至 {{ expiresAt }}</p>
    <template #footer>
      <el-button @click="copyText(code)">复制激活码</el-button>
      <el-button type="primary" @click="visible = false">我已记录</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { copyText } from '@/utils/clipboard'

const visible = ref(false)
const code = ref('')
const expiresAt = ref('')
const username = ref('')
let closed: (() => void) | null = null

function open(payload: { activationCode: string; expiresAt?: string; username?: string }) {
  code.value = payload.activationCode
  expiresAt.value = payload.expiresAt || ''
  username.value = payload.username || ''
  visible.value = true
  return new Promise<void>(resolve => {
    closed = resolve
  })
}

function onClosed() {
  const done = closed
  closed = null
  done?.()
}

defineExpose({ open })
</script>

<style scoped>
.who { margin: 0 0 8px; color: #334155; font-size: 13px; }
.warn { margin: 0 0 12px; color: #b45309; font-size: 13px; line-height: 1.5; }
.code {
  font-family: 'Courier New', monospace;
  font-size: 28px;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-align: center;
  color: #0f172a;
  padding: 12px 0;
}
.expire { margin: 0; text-align: center; color: #64748b; font-size: 12px; }
</style>
