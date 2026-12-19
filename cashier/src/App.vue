<template>
  <router-view />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { todayDateText } from '@/utils/today'
import { restoreCashierPage } from '@/utils/cashierReturn'

const route = useRoute()

function applyTitle() {
  document.title = route.name === 'Home' ? todayDateText() : '收银台'
}

watch(() => route.name, applyTitle)

onMounted(() => {
  restoreCashierPage()
  applyTitle()
  window.addEventListener('pageshow', restoreCashierPage)
})
onUnmounted(() => {
  window.removeEventListener('pageshow', restoreCashierPage)
})
</script>
