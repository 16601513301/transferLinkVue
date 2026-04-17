import { authActions, authStore } from '../store/auth.js'

const fallbackApiBaseUrl = 'http://127.0.0.1:8884'

export const API_BASE_URL = String(
  import.meta.env.VITE_API_BASE_URL || fallbackApiBaseUrl
).replace(/\/+$/, '')

function buildUrl(path) {
  if (/^https?:\/\//i.test(path)) {
    return path
  }

  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`
}

function unwrapPayload(payload) {
  if (payload && typeof payload === 'object' && 'data' in payload) {
    return payload.data
  }

  return payload
}

function resolveErrorMessage(payload, status) {
  if (payload && typeof payload === 'object') {
    if (typeof payload.error === 'string' && payload.error.trim()) {
      return payload.error
    }

    if (typeof payload.message === 'string' && payload.message.trim()) {
      return payload.message
    }
  }

  if (status === 401) {
    return '登录已失效，请重新登录'
  }

  return `请求失败（${status}）`
}

export async function request(path, options = {}) {
  const {
    method = 'GET',
    data,
    headers = {},
    token,
    signal
  } = options

  const finalHeaders = {
    Accept: 'application/json',
    ...headers
  }

  if (data !== undefined && !(data instanceof FormData) && !finalHeaders['Content-Type']) {
    finalHeaders['Content-Type'] = 'application/json'
  }

  if (token) {
    finalHeaders.Authorization = `Bearer ${token}`
  }

  const response = await fetch(buildUrl(path), {
    method,
    headers: finalHeaders,
    body:
      data === undefined
        ? undefined
        : data instanceof FormData
          ? data
          : JSON.stringify(data),
    signal
  })

  const rawText = await response.text()
  let payload = null

  if (rawText) {
    try {
      payload = JSON.parse(rawText)
    } catch {
      payload = null
    }
  }

  if (!response.ok) {
    const error = new Error(resolveErrorMessage(payload, response.status))
    error.status = response.status
    throw error
  }

  return unwrapPayload(payload)
}

export async function authRequest(path, options = {}) {
  if (!authStore.token) {
    throw new Error('请先登录')
  }

  try {
    return await request(path, {
      ...options,
      token: authStore.token
    })
  } catch (error) {
    if (error?.status === 401) {
      authActions.clearAuth()
    }

    throw error
  }
}
