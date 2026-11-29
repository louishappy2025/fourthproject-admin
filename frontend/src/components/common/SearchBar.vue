<template>
  <div ref="barRef" class="search-bar">
    <el-form :model="model" inline @submit.prevent="onSearch">
      <slot />
      <el-form-item>
        <el-button type="primary" :icon="Search" @click="onSearch">搜索</el-button>
        <el-button :icon="Refresh" @click="onReset">重置</el-button>
        <slot name="actions" />
      </el-form-item>
    </el-form>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { Search, Refresh } from '@element-plus/icons-vue'

defineProps<{ model: Record<string, unknown> }>()
const emit = defineEmits<{
  (e: 'search'): void
  (e: 'reset'): void
}>()

const barRef = ref<HTMLElement | null>(null)
let observer: MutationObserver | null = null

/** 根据 EP 实际 DOM 状态，给 wrapper 加/移 is-active 类 */
function syncActiveState() {
  if (!barRef.value) return

  // el-select：EP 2.13.6 中 placeholder 与 selected-item 是同一元素，
  // 通过 is-transparent 类切换角色：有该类 = 显示占位符（无值），无该类 = 显示选中值（有值）
  barRef.value.querySelectorAll<HTMLElement>('.el-select__wrapper').forEach(wrapper => {
    const placeholder = wrapper.querySelector('.el-select__placeholder')
    const hasValue = !!placeholder && !placeholder.classList.contains('is-transparent')
    wrapper.classList.toggle('is-active', hasValue)
  })

  // el-input（排除日期组件内部）
  barRef.value.querySelectorAll<HTMLElement>('.el-input__wrapper').forEach(wrapper => {
    if (wrapper.closest('.el-date-editor')) return
    const inner = wrapper.querySelector<HTMLInputElement>('.el-input__inner')
    wrapper.classList.toggle('is-active', !!inner?.value)
  })

  // el-date-editor（daterange）
  barRef.value.querySelectorAll<HTMLElement>('.el-date-editor').forEach(editor => {
    const inputs = editor.querySelectorAll<HTMLInputElement>('.el-range-input')
    const hasValue = Array.from(inputs).some(i => !!i.value)
    editor.classList.toggle('is-active', hasValue)
  })
}

onMounted(() => {
  nextTick(() => {
    syncActiveState()

    if (!barRef.value) return

    // MutationObserver 监听 EP 内部 class 变化（如 is-transparent 的添加/移除）
    // 只观察 attribute/class 变化和子元素变化，不监听 is-active 本身（避免循环）
    observer = new MutationObserver((mutations) => {
      // 过滤掉自己加的 is-active 变化，避免循环
      const relevant = mutations.some(m => {
        if (m.type === 'attributes' && m.attributeName === 'class') {
          const el = m.target as HTMLElement
          // 只关心 EP 内部的变化，不关心 wrapper 本身
          return !el.classList.contains('el-select__wrapper')
            && !el.classList.contains('el-input__wrapper')
            && !el.classList.contains('el-date-editor')
        }
        return m.type === 'childList'
      })
      if (relevant) syncActiveState()
    })

    observer.observe(barRef.value, {
      subtree: true,
      attributes: true,
      attributeFilter: ['class'],
      childList: true,
    })
  })
})

onBeforeUnmount(() => {
  observer?.disconnect()
})

function onSearch() { emit('search') }
function onReset() {
  emit('reset')
  nextTick(syncActiveState)
}
</script>

<style scoped>
.search-bar {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 16px 20px 4px;
  margin-bottom: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}

:deep(.el-form--inline .el-form-item) {
  margin-bottom: 12px;
  margin-right: 12px;
}

:deep(.el-input__wrapper),
:deep(.el-select__wrapper) {
  background: #ffffff !important;
  box-shadow: 0 0 0 1px #d1d5db inset !important;
  border-radius: 6px !important;
  transition: box-shadow 0.15s !important;
}

:deep(.el-date-editor) {
  background: #ffffff !important;
  box-shadow: 0 0 0 1px #d1d5db inset !important;
  border-radius: 6px !important;
  transition: box-shadow 0.15s !important;
}

:deep(.el-input__wrapper:hover),
:deep(.el-select__wrapper:hover),
:deep(.el-date-editor:hover) {
  box-shadow: 0 0 0 1px #93c5fd inset !important;
}

/* 压制 el-select 获焦时 EP 的蓝色 focus ring */
:deep(.el-select__wrapper.is-focused) {
  box-shadow: 0 0 0 1.5px #3b82f6 inset !important;
}

/* el-select 占位符（无值）→ 灰色；选中值 → 深色 */
:deep(.el-select__placeholder.is-transparent) {
  color: #64748b !important;
  font-weight: 400 !important;
}

:deep(.el-select__placeholder:not(.is-transparent)) {
  color: #1e293b !important;
  font-weight: 400 !important;
}

/* 有值时的高亮 */
:deep(.el-input__wrapper.is-active) {
  box-shadow: 0 0 0 1.5px #3b82f6 inset !important;
  background-color: #f0f7ff !important;
}

:deep(.el-input__wrapper.is-active .el-input__inner) {
  color: #1e40af !important;
  font-weight: 500;
}

:deep(.el-date-editor.is-active) {
  box-shadow: 0 0 0 1.5px #3b82f6 inset !important;
  background-color: #f0f7ff !important;
}

:deep(.el-date-editor.is-active .el-range-input) {
  color: #1e40af !important;
  font-weight: 500;
}

:deep(.el-input__inner) {
  color: #1e293b !important;
  font-size: 13px;
}

:deep(.el-input__inner::placeholder),
:deep(.el-range-input::placeholder) {
  color: #64748b !important;
}

:deep(.el-select__placeholder) {
  font-size: 13px;
}

:deep(.el-form-item__label) {
  color: #334155;
  font-size: 13px;
}

@media (max-width: 768px) {
  .search-bar {
    padding: 12px 12px 4px;
  }

  :deep(.el-form--inline) {
    display: flex;
    flex-direction: column;
  }

  :deep(.el-form--inline .el-form-item) {
    margin-right: 0;
    width: 100%;
  }

  :deep(.el-form--inline .el-form-item .el-form-item__content) {
    width: 100%;
  }

  :deep(.el-form--inline .el-input),
  :deep(.el-form--inline .el-select),
  :deep(.el-form--inline .el-date-editor),
  :deep(.el-form--inline .el-input-number) {
    width: 100% !important;
    max-width: 100%;
  }

  :deep(.el-form--inline .el-form-item:last-child .el-form-item__content) {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
}
</style>
