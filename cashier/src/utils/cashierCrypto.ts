/**
 * 收银台接口加密：RSA-OAEP 包裹 AES-256-GCM。
 * 公钥和编号由构建环境注入。未配置时请求保持明文，后台在强制加密打开前仍接受。
 */
const KID = String(import.meta.env.VITE_CASHIER_CRYPTO_KID ?? '').trim()
const PUBLIC_KEY_B64 = String(import.meta.env.VITE_CASHIER_CRYPTO_PUBLIC_KEY ?? '').replace(/\s+/g, '')

export function cashierCryptoEnabled() {
  return Boolean(KID && PUBLIC_KEY_B64 && globalThis.crypto?.subtle)
}

let clockOffset = 0
let sessionPromise: Promise<{ aes: CryptoKey; keyHeader: string }> | null = null

export function noteCashierServerTime(value: string | null | undefined) {
  const server = Number(value)
  if (!Number.isFinite(server) || server <= 0) return
  clockOffset = server - Date.now()
}

export function cashierRequestPath(url?: string | null): string | null {
  if (!url) return null
  let path = url
  try {
    if (/^https?:\/\//i.test(url)) path = new URL(url).pathname
  } catch {
    return null
  }
  path = path.split('?')[0]
  const at = path.indexOf('/api/public/cashier')
  if (at < 0) return null
  const rel = path.slice(at)
  if (rel === '/api/public/cashier/ping' || rel.endsWith('/ping')) return null
  return rel
}

function bytesToB64(bytes: Uint8Array) {
  let binary = ''
  const size = 0x8000
  for (let i = 0; i < bytes.length; i += size) {
    binary += String.fromCharCode(...bytes.subarray(i, i + size))
  }
  return btoa(binary)
}

function unb64(value: string) {
  const binary = atob(value)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i)
  return out
}

function newNonce() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID().replace(/-/g, '')
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, item => item.toString(16).padStart(2, '0')).join('')
}

async function session() {
  if (!sessionPromise) {
    sessionPromise = createSession().catch(err => {
      sessionPromise = null
      throw err
    })
  }
  return sessionPromise
}

async function createSession() {
  const rsa = await crypto.subtle.importKey(
    'spki',
    unb64(PUBLIC_KEY_B64),
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt'],
  )
  const raw = crypto.getRandomValues(new Uint8Array(32))
  const aes = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
  const wrapped = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, rsa, raw)
  return { aes, keyHeader: `${KID}.${bytesToB64(new Uint8Array(wrapped))}` }
}

async function seal(aes: CryptoKey, text: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, new TextEncoder().encode(text))
  return { iv: bytesToB64(iv), data: bytesToB64(new Uint8Array(data)) }
}

export async function cashierCryptoHeaders(method: string, path: string) {
  const current = await session()
  const meta = await seal(current.aes, JSON.stringify({
    ts: Date.now() + clockOffset,
    nonce: newNonce(),
    method: method.toUpperCase(),
    path,
  }))
  return {
    'X-Cashier-Key': current.keyHeader,
    'X-Cashier-Meta': `${meta.iv}.${meta.data}`,
  }
}

export async function sealCashierJson(plain: string) {
  const current = await session()
  return seal(current.aes, plain)
}

export async function openCashierEnvelope(envelope: { iv?: string; data?: string; contentType?: string }) {
  if (!envelope.iv || !envelope.data) throw new Error('请求无法识别，请刷新页面后重试')
  const current = await session()
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: unb64(envelope.iv) },
    current.aes,
    unb64(envelope.data),
  )
  const bytes = new Uint8Array(plain)
  const type = envelope.contentType?.trim() || ''
  if (type && !type.includes('json')) return new Blob([bytes], { type })
  const text = new TextDecoder().decode(bytes)
  if (!text) return null
  return JSON.parse(text) as unknown
}

export async function cashierFetch(baseUrl: string, path: string, init: { method?: string; json?: unknown; keepalive?: boolean } = {}) {
  const method = (init.method || 'GET').toUpperCase()
  const cleanPath = path.split('?')[0]
  const headers: Record<string, string> = {}
  let body: string | undefined
  if (cashierCryptoEnabled()) {
    Object.assign(headers, await cashierCryptoHeaders(method, cleanPath))
    if (init.json !== undefined) {
      headers['Content-Type'] = 'application/json'
      body = JSON.stringify(await sealCashierJson(JSON.stringify(init.json)))
    }
  } else if (init.json !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(init.json)
  }
  const base = baseUrl.replace(/\/+$/, '')
  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    body,
    keepalive: init.keepalive,
    cache: 'no-store',
  })
  noteCashierServerTime(res.headers.get('X-Cashier-Time'))
  if (res.headers.get('X-Cashier-Enc') !== '1') {
    const type = res.headers.get('Content-Type') || ''
    if (type.includes('json') || type.startsWith('text/')) {
      const parsed = await res.json().catch(() => null) as { message?: string; code?: string } | null
      if (!res.ok) {
        const error = new Error(parsed?.message || '请求失败') as Error & { response?: { status: number; data: unknown } }
        error.response = { status: res.status, data: parsed }
        throw error
      }
      return parsed
    }
    const buf = await res.arrayBuffer()
    if (!res.ok) throw new Error('请求失败')
    return new Blob([buf], { type: type || 'application/octet-stream' })
  }
  const envelope = await res.json() as { iv?: string; data?: string; contentType?: string }
  const opened = await openCashierEnvelope(envelope)
  if (!res.ok) {
    const parsed = opened && typeof opened === 'object' ? opened as { message?: string } : null
    const error = new Error(parsed?.message || '请求失败') as Error & { response?: { status: number; data: unknown } }
    error.response = { status: res.status, data: opened }
    throw error
  }
  return opened
}
