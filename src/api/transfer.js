import { authRequest } from '../utils/request.js'

function normalizeLines(payload, fallbackText) {
  if (Array.isArray(payload?.lines) && payload.lines.length) {
    return payload.lines.map((line) => String(line ?? ''))
  }

  const lines = String(fallbackText || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  return lines.length ? lines : ['请输入要转链的内容']
}

export async function submitTransferRequest(payload) {
  const path = payload.type === 'short' ? '/transfer/short-link' : '/transfer/convert'
  const data = await authRequest(path, {
    method: 'POST',
    data: {
      content: payload.content
    }
  })

  const lines = normalizeLines(data, payload.content)

  if (data?.result_url) {
    lines.push('', `结果链接：${data.result_url}`)
  }

  return {
    lines
  }
}
