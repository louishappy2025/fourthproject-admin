import { ElMessage } from 'element-plus'

export async function copyText(text?: string | null) {
  const value = text?.trim()
  if (!value) return
  try {
    await navigator.clipboard.writeText(value)
    ElMessage.success('已复制')
  } catch {
    ElMessage.error('复制失败')
  }
}
