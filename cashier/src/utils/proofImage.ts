/** 与后端凭证校验一致：只认文件头，不认扩展名或 Content-Type。 */
export const PROOF_IMAGE_HEIC_MESSAGE =
  '暂不支持 HEIC 格式的照片，请直接上传付款页面的手机截图，或在相册中将照片转为 JPG 后上传'
export const PROOF_IMAGE_VIDEO_MESSAGE = '请上传付款截图图片，不支持上传视频'
export const PROOF_IMAGE_UNKNOWN_MESSAGE =
  '无法识别该图片格式，请直接上传付款页面的手机截图（jpg、png、webp 格式）'

const HEIF_BRANDS = new Set(['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'])

export async function isProofImageFile(file: File): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  return detectProofExtension(head) != null
}

export async function unsupportedProofMessage(file: File): Promise<string> {
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer())
  if (head.length >= 12 && head[4] === 0x66 && head[5] === 0x74 && head[6] === 0x79 && head[7] === 0x70) {
    const brand = String.fromCharCode(head[8], head[9], head[10], head[11])
    return HEIF_BRANDS.has(brand) ? PROOF_IMAGE_HEIC_MESSAGE : PROOF_IMAGE_VIDEO_MESSAGE
  }
  if (head.length >= 4 && head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) {
    return PROOF_IMAGE_VIDEO_MESSAGE
  }
  return PROOF_IMAGE_UNKNOWN_MESSAGE
}

export async function isProofVideoFile(file: File): Promise<boolean> {
  return (await unsupportedProofMessage(file)) === PROOF_IMAGE_VIDEO_MESSAGE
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
  let bitmap: ImageBitmap | null = null
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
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
    const compressed = new File([blob], `${base}.jpg`, { type: 'image/jpeg', lastModified: Date.now() })
    return compressed.size > 0 ? compressed : file
  } catch {
    return file
  } finally {
    bitmap?.close()
  }
}

/**
 * 相册里常见 HEIC。后端只收 jpg/png/webp，Safari 能解码就转成 jpeg。
 * 解不了返回 null，调用方再提示格式不对。
 */
export async function transcodeProofToJpeg(file: File): Promise<File | null> {
  let bitmap: ImageBitmap | null = null
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const longEdge = Math.max(bitmap.width, bitmap.height)
    if (!longEdge) return null
    const scale = longEdge > COMPRESS_MAX_EDGE ? COMPRESS_MAX_EDGE / longEdge : 1
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(bitmap, 0, 0, width, height)
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/jpeg', COMPRESS_QUALITY)
    })
    if (!blob || blob.size <= 0) return null
    const base = file.name.replace(/\.[^.]+$/, '') || 'proof'
    const jpeg = new File([blob], `${base}.jpg`, { type: 'image/jpeg', lastModified: Date.now() })
    return jpeg.size > 0 ? jpeg : null
  } catch {
    return null
  } finally {
    bitmap?.close()
  }
}

/** 选图后立刻读进内存。相册引用稍后可能失效，空内容或读失败返回 null。 */
export async function copyProofFile(file: File): Promise<File | null> {
  try {
    const bytes = await file.arrayBuffer()
    if (bytes.byteLength === 0) return null
    return new File([bytes], file.name || 'proof', { type: file.type })
  } catch {
    return null
  }
}
