<template>
  <p>{{ todayText }}</p>
</template>

<script setup lang="ts">
import { todayDateText } from '@/utils/today'

const todayText = todayDateText()
</script>
