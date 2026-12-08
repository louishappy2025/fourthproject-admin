<template>
  <el-config-provider :locale="zhCn">
    <router-view />
  </el-config-provider>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import { useTenantStore } from '@/stores/tenant'
import { startBlockBrowserAutofill } from '@/utils/blockBrowserAutofill'

const tenantStore = useTenantStore()
let stopAutofillGuard: (() => void) | null = null
onMounted(() => {
  tenantStore.resolveByDomain()
  stopAutofillGuard = startBlockBrowserAutofill()
})
onUnmounted(() => {
  stopAutofillGuard?.()
})
</script>
