<template>
  <router-view />
</template>

<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useTenantStore } from '@/stores/tenant'
import { todayDateText } from '@/utils/today'

const route = useRoute()

function applyTitle() {
  document.title = route.name === 'Home' ? todayDateText() : '收银台'
}

watch(() => route.name, applyTitle)

onMounted(() => {
  applyTitle()
  void useTenantStore().resolveByDomain().then(applyTitle)
})
</script>
