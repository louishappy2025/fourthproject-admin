export function isHttpLink(value?: string | null) {
  return /^https?:\/\//i.test((value ?? '').trim())
}
