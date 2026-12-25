<template>
  <span class="payer-name-blacklist">
    <span :class="{ 'is-flagged': flagged }">{{ name || '-' }}</span>
    <span v-if="flagged" class="payer-name-blacklist-tip">{{ tip }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  name?: string | null
  flagged?: boolean | null
  userIds?: string[] | null
}>()

const flagged = computed(() => props.flagged === true)
const tip = computed(() => {
  const ids = (props.userIds ?? []).map(item => item.trim()).filter(Boolean)
  return ids.length ? `同名用户已拉黑：${ids.join('、')}` : '同名用户已拉黑'
})
</script>

<style scoped>
.payer-name-blacklist {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
}
.payer-name-blacklist .is-flagged {
  color: #dc2626;
  font-weight: 650;
}
.payer-name-blacklist-tip {
  color: #dc2626;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.35;
}
</style>
