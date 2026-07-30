<template>
  <el-select
    :model-value="modelValue"
    filterable
    remote
    clearable
    reserve-keyword
    :disabled="!ownerType || ownerType === 'platform'"
    :loading="loading"
    :placeholder="placeholder"
    style="width: 200px"
    :remote-method="remoteSearch"
    @update:model-value="onSelect"
    @visible-change="onVisibleChange"
    @clear="onClear"
  >
    <el-option
      v-for="o in displayOptions"
      :key="o.id == null ? 'platform' : o.id"
      :label="o.name"
      :value="o.id as number"
      :disabled="o.id == null"
    />
  </el-select>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { billApi } from '@/api/bill'
import type { LedgerOwnerOption } from '@/types'

const props = defineProps<{
  modelValue?: number
  ownerType?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: number | undefined]
}>()

const loading = ref(false)
const options = ref<LedgerOwnerOption[]>([])
const selectedCache = ref<LedgerOwnerOption | null>(null)
let searchTimer: ReturnType<typeof setTimeout> | null = null
let requestSeq = 0

const placeholder = computed(() => {
  if (!props.ownerType) return '先选账户类型'
  if (props.ownerType === 'platform') return '平台（无需选所有者）'
  return '搜索所有者名称'
})

const displayOptions = computed(() => {
  const list = options.value.filter((o) => o.id != null)
  const selected = selectedCache.value
  if (selected?.id != null && !list.some((o) => o.id === selected.id)) {
    return [selected, ...list]
  }
  return list
})

async function fetchOptions(keyword?: string) {
  if (!props.ownerType || props.ownerType === 'platform') {
    options.value = []
    return
  }
  const seq = ++requestSeq
  loading.value = true
  try {
    const params: { ownerType: string; keyword?: string } = { ownerType: props.ownerType }
    if (keyword?.trim()) params.keyword = keyword.trim()
    const list = await billApi.getOwnerOptions(params)
    if (seq !== requestSeq) return
    options.value = list ?? []
  } catch {
    if (seq !== requestSeq) return
    options.value = []
  } finally {
    if (seq === requestSeq) loading.value = false
  }
}

function remoteSearch(keyword: string) {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    fetchOptions(keyword)
  }, 300)
}

function onVisibleChange(visible: boolean) {
  if (visible && props.ownerType && props.ownerType !== 'platform' && options.value.length === 0) {
    fetchOptions()
  }
}

function onSelect(value: number | undefined | null) {
  if (value == null) {
    selectedCache.value = null
    emit('update:modelValue', undefined)
    return
  }
  const hit = displayOptions.value.find((o) => o.id === value)
  selectedCache.value = hit ?? { id: value, name: String(value) }
  emit('update:modelValue', value)
}

function onClear() {
  selectedCache.value = null
  emit('update:modelValue', undefined)
}

watch(
  () => props.ownerType,
  (type, prev) => {
    options.value = []
    selectedCache.value = null
    if (prev !== undefined && type !== prev) {
      emit('update:modelValue', undefined)
    }
    if (type && type !== 'platform') {
      fetchOptions()
    }
  },
)
</script>
