import { proofFileNames } from '@/api/pay'
import type { MatchProofImage } from '@/types'

function isImageBlob(blob: unknown): blob is Blob {
  return blob instanceof Blob && blob.size > 0 && blob.type !== 'application/json'
}

/** 只释放 blob 地址。图片域名上的直接地址不能 revoke。 */
export function revokeProofUrls(urls: string[]) {
  for (const url of urls) {
    if (url.startsWith('blob:')) URL.revokeObjectURL(url)
  }
}

/**
 * 详情优先用 matchProofImages：url 有值时直接展示，否则按文件名走 proof-image。
 * 列表没有 matchProofImages 时，仍按 matchProofPath 拆文件名取图。
 */
export async function loadProofDisplayUrls(options: {
  images?: MatchProofImage[] | null
  proofPath?: string | null
  fetchBlob: (file?: string) => Promise<unknown>
  /** 审单弹窗在没有文件名时仍请求第一张，兼容旧数据 */
  fallbackFirst?: boolean
}): Promise<string[]> {
  const fromImages = (options.images ?? [])
    .map((item) => ({
      file: item.file?.trim() || '',
      url: item.url?.trim() || '',
    }))
    .filter((item) => item.file || item.url)

  const items = fromImages.length
    ? fromImages
    : proofFileNames(options.proofPath).map((file) => ({ file, url: '' }))

  const targets = items.length ? items : (options.fallbackFirst ? [{ file: '', url: '' }] : [])
  if (!targets.length) return []

  const loaded = await Promise.all(targets.map(async (item) => {
    if (item.url) return item.url
    try {
      const blob = await options.fetchBlob(item.file || undefined)
      if (isImageBlob(blob)) return URL.createObjectURL(blob)
    } catch { /* 单张失败时继续展示其余凭证 */ }
    return ''
  }))
  return loaded.filter(Boolean)
}
