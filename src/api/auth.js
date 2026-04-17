import { authActions } from '../store/auth.js'
import { authRequest, request } from '../utils/request.js'

function normalizeAuthPayload(payload = {}) {
  return {
    token: String(payload.token || '').trim(),
    tokenType: String(payload.token_type || 'Bearer'),
    expiresAt: String(payload.expires_at || ''),
    user: payload.user && typeof payload.user === 'object' ? payload.user : null
  }
}

function buildQrExpiresText(expiresIn) {
  const seconds = Math.max(0, Number(expiresIn || 0))
  const minutes = Math.max(1, Math.ceil(seconds / 60))
  return `二维码有效期 ${minutes} 分钟`
}

function buildQrHint(status) {
  if (status === 'scanned') {
    return '已扫码，请在星返APP里确认本次登录'
  }

  if (status === 'expired') {
    return '二维码已过期，请刷新后重新生成'
  }

  if (status === 'logged_in') {
    return '登录成功，正在进入转链工作台'
  }

  return '请使用星返APP扫码后，在手机端确认登录'
}

export async function loginWithPassword(payload) {
  const data = await request('/auth/login', {
    method: 'POST',
    data: {
      account: payload.account,
      password: payload.password,
      remember: payload.remember0
    }
  })

  const auth = normalizeAuthPayload(data)
  authActions.setAuth(auth)

  return auth
}

export async function sendLoginSmsCode(payload) {
  const data = await request('/auth/sms-code', {
    method: 'POST',
    data: {
      mobile: payload.mobile
    }
  })

  return {
    success: Boolean(data?.success),
    message: String(data?.message || ''),
    retryAfter: Number(data?.retry_after || 60),
    expiresIn: Number(data?.expires_in || 0),
    debugCode: String(data?.debug_code || '')
  }
}

export async function loginWithSms(payload) {
  const data = await request('/auth/sms-login', {
    method: 'POST',
    data: {
      mobile: payload.mobile,
      sms_code: payload.smsCode,
      remember: payload.remember
    }
  })

  const auth = normalizeAuthPayload(data)
  authActions.setAuth(auth)

  return auth
}

export async function fetchScanLoginQr() {
  const data = await request('/auth/qr-login', {
    method: 'POST',
    data: {}
  })

  const qrImageUrl = String(data?.qr_image_data_url || '').trim()

  if (!qrImageUrl) {
    throw new Error('服务端未返回二维码图片')
  }

  return {
    ticket: String(data?.ticket_id || ''),
    pollToken: String(data?.poll_token || ''),
    qrImageUrl,
    expiresText: buildQrExpiresText(data?.expires_in),
    hint: buildQrHint(data?.status),
    expiresIn: Number(data?.expires_in || 0)
  }
}

export async function checkScanLoginStatus(ticket, pollToken, remember = true) {
  const data = await request('/auth/qr-login/status', {
    method: 'POST',
    data: {
      ticket_id: String(ticket || ''),
      poll_token: String(pollToken || ''),
      remember: Boolean(remember)
    }
  })
  const auth = data?.auth ? normalizeAuthPayload(data.auth) : null

  if (auth?.token) {
    authActions.setAuth(auth)
  }

  return {
    status: String(data?.status || 'pending'),
    expiresText: buildQrExpiresText(data?.expires_in),
    hint: buildQrHint(data?.status),
    auth
  }
}

export async function fetchCurrentUser() {
  const data = await authRequest('/me', {
    method: 'POST',
    data: {}
  })
  const user = data?.user && typeof data.user === 'object' ? data.user : null
  authActions.setUser(user)
  return user
}

export async function logout() {
  try {
    await authRequest('/auth/logout', {
      method: 'POST',
      data: {}
    })
  } finally {
    authActions.clearAuth()
  }
}
