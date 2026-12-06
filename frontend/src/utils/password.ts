/** BCrypt 只取前 72 字节，与接口「密码长度不能超过 72 个字节」一致 */
export const PASSWORD_MAX_BYTES = 72
export const PASSWORD_TOO_LONG_MESSAGE = '密码长度不能超过 72 个字节'

export function exceedsPasswordBytes(value: unknown) {
  const text = typeof value === 'string' ? value : ''
  if (!text) return false
  return new TextEncoder().encode(text).length > PASSWORD_MAX_BYTES
}

export function rejectLongPassword(value: unknown, callback: (error?: Error) => void) {
  if (exceedsPasswordBytes(value)) {
    callback(new Error(PASSWORD_TOO_LONG_MESSAGE))
    return true
  }
  return false
}
