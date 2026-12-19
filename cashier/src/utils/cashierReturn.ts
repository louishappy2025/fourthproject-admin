const CASHIER_RETURN_KEY = 'cashier-return-path'

function cashierPathOf(pathname: string, search = ''): string | null {
  const match = pathname.match(/\/cashier\/[^/]+/)
  if (!match) return null
  return `${match[0]}${search}`
}

/** 记下当前收银台地址。打开支付宝后如果页面被换掉，回来还能找回订单页。 */
export function rememberCashierPage() {
  const path = cashierPathOf(window.location.pathname, window.location.search)
  if (!path) return
  try {
    sessionStorage.setItem(CASHIER_RETURN_KEY, path)
  } catch {
    /* ignore quota */
  }
}

/** 当前不在收银台页时，回到刚才的订单页。 */
export function restoreCashierPage() {
  if (cashierPathOf(window.location.pathname)) {
    rememberCashierPage()
    return
  }
  let saved = ''
  try {
    saved = sessionStorage.getItem(CASHIER_RETURN_KEY) || ''
  } catch {
    return
  }
  if (!saved.startsWith('/cashier/')) return
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '')
  window.location.replace(`${base}${saved}`)
}

/** 打开支付宝或付款链接时不要替换当前收银台页。 */
export function openPayTarget(url: string) {
  const href = url.trim()
  if (!href) return
  rememberCashierPage()
  const link = document.createElement('a')
  link.href = href
  link.rel = 'noopener noreferrer'
  if (/^https?:\/\//i.test(href)) link.target = '_blank'
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
}
