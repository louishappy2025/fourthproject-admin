<template>
  <router-view />
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useTenantStore } from '@/stores/tenant'

onMounted(() => {
  document.title = '收银台'
  void useTenantStore().resolveByDomain()
})
</script>
