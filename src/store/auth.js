import { reactive } from 'vue'

const TOKEN_STORAGE_KEY = 'transfer_link_token'
const USER_STORAGE_KEY = 'transfer_link_user'

function readStorage(key) {
  if (typeof window === 'undefined') {
    return ''
  }

  return window.localStorage.getItem(key) || ''
}

function readUser() {
  const raw = readStorage(USER_STORAGE_KEY)
  if (!raw) {
    return null
  }

  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export const authStore = reactive({
  token: readStorage(TOKEN_STORAGE_KEY),
  user: readUser()
})

export const authActions = {
  setAuth(payload = {}) {
    const token = String(payload.token || '').trim()
    const user = payload.user && typeof payload.user === 'object' ? payload.user : null

    authStore.token = token
    authStore.user = user

    if (typeof window !== 'undefined') {
      if (token) {
        window.localStorage.setItem(TOKEN_STORAGE_KEY, token)
      } else {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY)
      }

      if (user) {
        window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user))
      } else {
        window.localStorage.removeItem(USER_STORAGE_KEY)
      }
    }
  },
  setUser(user = null) {
    authStore.user = user

    if (typeof window !== 'undefined') {
      if (user) {
        window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user))
      } else {
        window.localStorage.removeItem(USER_STORAGE_KEY)
      }
    }
  },
  clearAuth() {
    authStore.token = ''
    authStore.user = null

    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY)
      window.localStorage.removeItem(USER_STORAGE_KEY)
    }
  }
}

export function isAuthenticated() {
  return Boolean(authStore.token)
}
