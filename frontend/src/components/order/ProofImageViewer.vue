<template>
  <el-image-viewer
    v-if="visible"
    :url-list="urls"
    :initial-index="index"
    :z-index="5000"
    hide-on-click-modal
    @close="visible = false"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue'

const visible = ref(false)
const urls = ref<string[]>([])
const index = ref(0)

function open(list: string[], current?: string) {
  const next = list.filter(Boolean)
  if (!next.length) return
  urls.value = next
  const found = current ? next.indexOf(current) : 0
  index.value = found >= 0 ? found : 0
  visible.value = true
}

function close() {
  visible.value = false
}

defineExpose({ open, close })
</script>
