import { request } from '../utils/request.js'

const agreementTypeLabels = {
  user: '用户协议',
  privacy: '隐私政策',
  cookie: 'Cookie 政策'
}

function normalizeAgreement(payload = {}, fallbackType = 'user') {
  const type = String(payload?.type || fallbackType).trim() || fallbackType

  return {
    id: Number(payload?.id || 0),
    type,
    typeName: String(payload?.type_name || agreementTypeLabels[type] || '协议'),
    version: String(payload?.version || ''),
    title: String(payload?.title || agreementTypeLabels[type] || '协议详情'),
    summary: String(payload?.summary || ''),
    content: String(payload?.content || ''),
    status: Number(payload?.status || 0),
    isRequired: Number(payload?.is_required || 0),
    effectiveTime: String(payload?.effective_time || ''),
    publishedBy: String(payload?.published_by || ''),
    publishedAt: String(payload?.published_at || ''),
    createdAt: String(payload?.created_at || ''),
    updatedAt: String(payload?.updated_at || '')
  }
}

export async function fetchCurrentAgreement(type) {
  const data = await request('/user-agreements/current', {
    method: 'POST',
    data: {
      type: String(type || '').trim()
    }
  })

  return normalizeAgreement(data?.agreement, type)
}
