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
