import { proofFileNames } from '@/api/pay'
import type { MatchProofImage } from '@/types'

export interface ProofDisplayEntry {
  file: string
  url: string
}

/** 图片域名直链超过这个时间还没出来，改走后台 proof-image。 */
export const PROOF_DIRECT_TIMEOUT_MS = 8000

function isImageBlob(blob: unknown): blob is Blob {
  return blob instanceof Blob && blob.size > 0 && blob.type !== 'application/json'
}

export function isDirectProofUrl(url: string) {
  return /^https?:\/\//i.test(url)
}

/** 只释放 blob 地址。图片域名上的直接地址不能 revoke。 */
export function revokeProofUrls(urls: string[]) {
  for (const url of urls) {
    if (url.startsWith('blob:')) URL.revokeObjectURL(url)
  }
}

export async function fetchProofBlobUrl(
  fetchBlob: (file?: string) => Promise<unknown>,
  file?: string,
): Promise<string> {
  try {
    const blob = await fetchBlob(file || undefined)
    if (isImageBlob(blob)) return URL.createObjectURL(blob)
  } catch { /* 单张失败时由调用方决定是否继续 */ }
  return ''
}

function proofTargets(options: {
  images?: MatchProofImage[] | null
  proofPath?: string | null
  fallbackFirst?: boolean
}) {
  const fromImages = (options.images ?? [])
    .map((item) => ({
      file: item.file?.trim() || '',
      url: item.url?.trim() || '',
    }))
    .filter((item) => item.file || item.url)

  const items = fromImages.length
    ? fromImages
    : proofFileNames(options.proofPath).map((file) => ({ file, url: '' }))

  return items.length ? items : (options.fallbackFirst ? [{ file: '', url: '' }] : [])
}

/**
 * 详情优先用 matchProofImages：url 有值时直接展示，否则按文件名走 proof-image。
 * 列表没有 matchProofImages 时，仍按 matchProofPath 拆文件名取图。
 */
export async function loadProofDisplayEntries(options: {
  images?: MatchProofImage[] | null
  proofPath?: string | null
  fetchBlob: (file?: string) => Promise<unknown>
  /** 审单弹窗在没有文件名时仍请求第一张，兼容旧数据 */
  fallbackFirst?: boolean
}): Promise<ProofDisplayEntry[]> {
  const targets = proofTargets(options)
  if (!targets.length) return []

  const loaded = await Promise.all(targets.map(async (item) => {
    if (item.url) return { file: item.file, url: item.url }
    const url = await fetchProofBlobUrl(options.fetchBlob, item.file)
    return url ? { file: item.file, url } : null
  }))
  return loaded.filter((item): item is ProofDisplayEntry => !!item)
}

export async function loadProofDisplayUrls(options: {
  images?: MatchProofImage[] | null
  proofPath?: string | null
  fetchBlob: (file?: string) => Promise<unknown>
  fallbackFirst?: boolean
}): Promise<string[]> {
  const entries = await loadProofDisplayEntries(options)
  return entries.map((item) => item.url)
}
