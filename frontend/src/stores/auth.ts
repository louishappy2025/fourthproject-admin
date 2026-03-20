import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { AdminUser } from '@/types'
import { authApi } from '@/api/auth'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string>(localStorage.getItem('token') || '')
  const user = ref<AdminUser | null>(null)

  const isLoggedIn = computed(() => !!token.value)

  function setToken(newToken: string) {
    token.value = newToken
    localStorage.setItem('token', newToken)
  }

  function clearAuth() {
    token.value = ''
    user.value = null
    localStorage.removeItem('token')
  }

  async function fetchUserInfo() {
    try {
      user.value = await authApi.me()
    } catch {
      clearAuth()
    }
  }

  async function login(username: string, password: string) {
    const resp = await authApi.login({ username, password })
    setToken(resp.token)
    await fetchUserInfo()
  }

  function logout() {
    clearAuth()
  }

  return { token, user, isLoggedIn, setToken, clearAuth, fetchUserInfo, login, logout }
})
