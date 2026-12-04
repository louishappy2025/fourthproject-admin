export interface PayeeExt {
  bankCode?: string | null
  accountType?: string | null
  idType?: string | null
  idNo?: string | null
  phone?: string | null
  email?: string | null
}

const PAYEE_EXT_KEYS = ['bankCode', 'accountType', 'idType', 'idNo', 'phone', 'email'] as const

/** 从代付详情 requestPayload 里取出境外收款扩展信息。没有有效字段时返回 null */
export function parsePayeeExt(payload?: string | null): PayeeExt | null {
  if (!payload?.trim()) return null
  try {
    const data = JSON.parse(payload) as { payeeExt?: PayeeExt | null }
    const ext = data?.payeeExt
    if (!ext || typeof ext !== 'object') return null
    const present = PAYEE_EXT_KEYS.some((key) => {
      const value = ext[key]
      return value != null && String(value).trim() !== ''
    })
    return present ? ext : null
  } catch {
    return null
  }
}
