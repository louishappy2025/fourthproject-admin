<template>
  <el-dialog v-model="visible" title="新 API 密钥" width="520px" :close-on-click-modal="false" append-to-body>
    <el-alert type="warning" title="旧密钥已失效。请当场复制并告知商户。" :closable="false" show-icon />
    <p class="secret mono">{{ secretKey }}</p>
    <template #footer>
      <el-button @click="visible = false">关闭</el-button>
      <el-button type="primary" @click="copy">复制密钥</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'

const visible = ref(false)
const secretKey = ref('')

function open(key: string) {
  secretKey.value = key
  visible.value = true
}

async function copy() {
  try {
    await navigator.clipboard.writeText(secretKey.value)
    ElMessage.success('已复制')
  } catch {
    ElMessage.error('复制失败')
  }
}

defineExpose({ open })
</script>

<style scoped>
.secret {
  margin: 16px 0 0;
  padding: 12px;
  background: #f8fafc;
  border-radius: 8px;
  word-break: break-all;
  font-size: 13px;
}
.mono { font-family: 'Courier New', monospace; }
</style>
