import { defineStore } from 'pinia'
import { ref } from 'vue'
import { enumsApi, type EnumItem, type EnumsMap } from '@/api/enums'

export const useEnumsStore = defineStore('enums', () => {
  const map = ref<EnumsMap>({})
  const loaded = ref(false)

  /** 登录后调用一次，全量加载并缓存所有枚举 */
  async function load() {
    if (loaded.value) return
    try {
      map.value = await enumsApi.getAll()
      loaded.value = true
    } catch {
      // 枚举加载失败不阻断主流程，各页面可 fallback 到硬编码
    }
  }

  /** 获取指定枚举类型的选项列表 */
  function getOptions(type: string): EnumItem[] {
    return map.value[type] ?? []
  }

  function reset() {
    map.value = {}
    loaded.value = false
  }

  return { map, loaded, load, getOptions, reset }
})
