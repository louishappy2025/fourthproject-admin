import axios from 'axios'
import { ElMessage } from 'element-plus'
import { getApiBaseUrl } from '@/api/http'
import { trimOrderSearchParams } from '@/utils/query'
import { shiftBusinessDayParams } from '@/utils/settlement'

/** 导出请求参数：去掉分页与空值 */
export function toExportParams<T extends object>(query: T): Record<string, unknown> {
  const { pageNumber, pageSize, ...rest } = query as T & { pageNumber?: number; pageSize?: number }
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(trimOrderSearchParams(rest))) {
    if (v === '' || v === undefined || v === null) continue
    out[k] = v
  }
  return out
}

function parseFilename(disposition: string | undefined, fallback: string): string {
  if (!disposition) return fallback
  const utf8 = /filename\*=UTF-8''([^;\n]+)/i.exec(disposition)
  if (utf8) return decodeURIComponent(utf8[1])
  const plain = /filename="?([^";\n]+)"?/i.exec(disposition)
  return plain ? plain[1] : fallback
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

/** GET 导出 Excel（blob 响应，不走 JSON 拦截器） */
export async function downloadExcelExport(
  url: string,
  params: Record<string, unknown>,
  defaultFilename: string,
): Promise<void> {
  const token = localStorage.getItem('token')
  try {
    const res = await axios.get(url, {
      baseURL: getApiBaseUrl(),
      params: shiftBusinessDayParams(params),
      responseType: 'blob',
      timeout: 120_000,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    const ct = String(res.headers['content-type'] ?? '')
    if (ct.includes('application/json')) {
      const text = await (res.data as Blob).text()
      let msg = '导出失败'
      try {
        const j = JSON.parse(text) as { message?: string }
        if (j.message) msg = j.message
      } catch { /* ignore */ }
      ElMessage.error(msg)
      return
    }
    const filename = parseFilename(res.headers['content-disposition'] as string | undefined, defaultFilename)
    const blob = new Blob([res.data], {
      type: ct || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    triggerDownload(blob, filename)
    ElMessage.success('导出成功')
  } catch (err: unknown) {
    const ax = err as { response?: { status?: number; data?: Blob } }
    const data = ax.response?.data
    if (data instanceof Blob) {
      try {
        const text = await data.text()
        const j = JSON.parse(text) as { message?: string }
        ElMessage.error(j.message || '导出失败')
        return
      } catch { /* ignore */ }
    }
    const status = ax.response?.status
    if (status === 403) ElMessage.error('无权限执行此操作')
    else if (status === 401) ElMessage.error('登录已过期，请重新登录')
    else ElMessage.error('导出失败')
  }
}
