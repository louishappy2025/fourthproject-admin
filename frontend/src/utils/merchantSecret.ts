import { ElMessage, ElMessageBox } from 'element-plus'
import { payMerchantApi, withdrawMerchantApi } from '@/api/merchant'

function errorMessage(err: unknown) {
  const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
  return typeof msg === 'string' && msg ? msg : '重置失败'
}

/** 确认后重置商户 API 密钥。取消返回 null，成功返回新密钥。 */
export async function resetMerchantApiSecret(
  side: 'pay' | 'withdraw',
  id: number,
  name: string,
): Promise<string | null> {
  try {
    await ElMessageBox.confirm(
      `将为「${name}」生成新的 API 密钥，旧密钥立即失效。用旧密钥签名的请求会返回签名错误。请先与商户约定切换时间。`,
      '重置 API 密钥',
      { type: 'warning', confirmButtonText: '确认重置', cancelButtonText: '取消' },
    )
  } catch {
    return null
  }
  try {
    const res = side === 'pay'
      ? await payMerchantApi.resetSecretKey(id)
      : await withdrawMerchantApi.resetSecretKey(id)
    return res.secretKey
  } catch (err) {
    ElMessage.error(errorMessage(err))
    return null
  }
}
