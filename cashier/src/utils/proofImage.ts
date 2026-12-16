/** 与后端凭证校验一致：只认文件头，不认扩展名或 Content-Type。 */
export const PROOF_IMAGE_TYPE_MESSAGE = '仅支持 jpg、png、webp 格式的图片'

export async function isProofImageFile(file: File): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  return detectProofExtension(head) != null
}

function detectProofExtension(h: Uint8Array): '.jpg' | '.png' | '.webp' | null {
  const n = h.length
  if (n >= 3 && h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff) return '.jpg'
  if (
    n >= 8
    && h[0] === 0x89
    && h[1] === 0x50
    && h[2] === 0x4e
    && h[3] === 0x47
    && h[4] === 0x0d
    && h[5] === 0x0a
    && h[6] === 0x1a
    && h[7] === 0x0a
  ) return '.png'
  if (
    n >= 12
    && h[0] === 0x52
    && h[1] === 0x49
    && h[2] === 0x46
    && h[3] === 0x46
    && h[8] === 0x57
    && h[9] === 0x45
    && h[10] === 0x42
    && h[11] === 0x50
  ) return '.webp'
  return null
}

/** 长边不超过 1600，JPEG 质量 0.8，目标大约 1MB。已经够小则保持原图。 */
const COMPRESS_MAX_EDGE = 1600
const COMPRESS_QUALITY = 0.8
const COMPRESS_TARGET_BYTES = 1024 * 1024

export async function prepareProofImage(file: File): Promise<File> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    return file
  }
  try {
    const longEdge = Math.max(bitmap.width, bitmap.height)
    if (!longEdge) return file
    if (longEdge <= COMPRESS_MAX_EDGE && file.size <= COMPRESS_TARGET_BYTES) return file
    const scale = longEdge > COMPRESS_MAX_EDGE ? COMPRESS_MAX_EDGE / longEdge : 1
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(bitmap, 0, 0, width, height)
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/jpeg', COMPRESS_QUALITY)
    })
    if (!blob || blob.size <= 0) return file
    if (blob.size >= file.size && longEdge <= COMPRESS_MAX_EDGE) return file
    const base = file.name.replace(/\.[^.]+$/, '') || 'proof'
    return new File([blob], `${base}.jpg`, { type: 'image/jpeg', lastModified: Date.now() })
  } finally {
    bitmap.close()
  }
}
