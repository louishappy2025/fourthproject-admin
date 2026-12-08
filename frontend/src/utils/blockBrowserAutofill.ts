const GUARD = 'data-autofill-guard'

function skipPage() {
  const path = window.location.pathname
  return path === '/login' || path === '/agent/login' || path.startsWith('/cashier/')
}

function isTextInput(input: HTMLInputElement) {
  const type = input.type || 'text'
  return type === 'text' || type === 'password' || type === 'email' || type === 'tel' || type === 'url' || type === 'search'
}

function guardInput(input: HTMLInputElement) {
  if (input.getAttribute(GUARD) === '1') return
  if (input.closest('.autofill-trap')) return
  if (!isTextInput(input)) return
  input.setAttribute(GUARD, '1')
  if (input.type === 'password') {
    input.autocomplete = 'new-password'
    if (!input.value) {
      input.readOnly = true
      const unlock = () => {
        input.readOnly = false
      }
      input.addEventListener('focus', unlock)
      input.addEventListener('pointerdown', unlock)
    }
    return
  }
  if (!input.autocomplete || input.autocomplete === 'on') {
    input.autocomplete = 'off'
  }
}

function guardForm(form: HTMLFormElement) {
  if (form.getAttribute(GUARD) === '1') return
  if (!form.querySelector('input[type="password"]')) return
  form.setAttribute(GUARD, '1')
  form.setAttribute('autocomplete', 'off')
  if (form.querySelector('.autofill-trap')) return
  const trap = document.createElement('div')
  trap.className = 'autofill-trap'
  trap.setAttribute('aria-hidden', 'true')
  trap.innerHTML = '<input type="text" tabindex="-1" autocomplete="username"><input type="password" tabindex="-1" autocomplete="current-password">'
  form.prepend(trap)
}

/** 登录页和收银台以外，阻止浏览器把保存的账号密码填进业务表单。 */
export function startBlockBrowserAutofill() {
  const scan = () => {
    if (skipPage()) return
    document.querySelectorAll('form').forEach(form => guardForm(form))
    document.querySelectorAll('input').forEach(input => {
      if (input instanceof HTMLInputElement) guardInput(input)
    })
  }
  const observer = new MutationObserver(() => scan())
  observer.observe(document.body, { childList: true, subtree: true })
  scan()
  return () => observer.disconnect()
}
