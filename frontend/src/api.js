const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '')
const TOKEN_KEY = 'kickmate_token'

export const authToken = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: token => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

async function request(path, options = {}) {
  const token = authToken.get()
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(body.error || body.errors?.join(', ') || 'เกิดข้อผิดพลาด กรุณาลองใหม่')
    error.status = response.status
    error.details = body
    throw error
  }

  if (response.status === 204) return null
  return response.json()
}

export const authApi = {
  login: credentials => request('/api/auth/login', { method: 'POST', body: JSON.stringify(credentials) }),
  register: profile => request('/api/auth/register', { method: 'POST', body: JSON.stringify(profile) }),
  me: () => request('/api/auth/me'),
}

export const activitiesApi = {
  list: () => request('/api/activities'),
  get: id => request(`/api/activities/${id}`),
  create: activity => request('/api/activities', { method: 'POST', body: JSON.stringify(activity) }),
  update: (id, activity) => request(`/api/activities/${id}`, { method: 'PUT', body: JSON.stringify(activity) }),
  remove: id => request(`/api/activities/${id}`, { method: 'DELETE' }),
  participants: id => request(`/api/activities/${id}/participants`),
  join: id => request(`/api/activities/${id}/participants`, { method: 'POST', body: JSON.stringify({}) }),
  leave: id => request(`/api/activities/${id}/participants/me`, { method: 'DELETE' }),
  membership: id => request(`/api/activities/${id}/membership`),
  myActivities: () => request('/api/my/activities'),
  joinRequests: () => request('/api/my/join-requests'),
  reviewRequest: (activityId, requestId, action) => request(`/api/activities/${activityId}/join-requests/${requestId}`, { method: 'PATCH', body: JSON.stringify({ action }) }),
  report: (id, report) => request(`/api/activities/${id}/reports`, { method: 'POST', body: JSON.stringify(report) }),
}

export const messagesApi = {
  conversations: () => request('/api/conversations'),
  list: activityId => request(`/api/activities/${activityId}/messages`),
  send: (activityId, body, attachment = null) => request(`/api/activities/${activityId}/messages`, { method: 'POST', body: JSON.stringify({ body, attachment }) }),
  downloadAttachment: async id => {
    const response = await fetch(`${API_URL}/api/message-attachments/${id}`, { headers: { Authorization: `Bearer ${authToken.get()}` } })
    if (!response.ok) throw new Error('ดาวน์โหลดไฟล์ไม่สำเร็จ')
    return response.blob()
  },
}

export const notificationsApi = {
  list: () => request('/api/notifications'),
  read: id => request(`/api/notifications/${id}/read`, { method: 'PATCH', body: JSON.stringify({}) }),
  readAll: () => request('/api/notifications/read-all', { method: 'POST', body: JSON.stringify({}) }),
}

export function formToActivity(form, existing = {}) {
  return {
    title: form.title.trim(),
    description: form.description.trim() || 'กิจกรรมสำหรับเพื่อน ๆ ในวิทยาลัย มาเข้าร่วมด้วยกันได้เลย',
    sport: form.sport,
    place: form.location.trim(),
    date: form.date,
    time: `${form.startTime} – ${form.endTime} น.`,
    level: form.level,
    host: existing.host || 'คุณ',
    host_info: existing.host_info || 'นักศึกษาวิทยาลัยเทคนิค',
    total: Number(form.total),
    joined: existing.joined ?? 1,
    note: form.note.trim(),
    approval: Boolean(form.approval),
  }
}

export function activityToForm(activity) {
  const times = activity.time?.match(/(\d{1,2}:\d{2})\s*[–-]\s*(\d{1,2}:\d{2})/)
  return {
    sport: activity.sport || 'ฟุตบอล',
    title: activity.title || '',
    description: activity.description || '',
    date: activity.date || '',
    startTime: times?.[1] || '',
    endTime: times?.[2] || '',
    location: activity.place || '',
    total: Number(activity.total) || 2,
    level: activity.level || 'เล่นสนุก',
    note: activity.note || '',
    approval: Boolean(activity.approval),
  }
}

export function formatThaiDate(date, style = 'short') {
  if (!date) return 'ยังไม่ระบุวันที่'
  const parsed = new Date(`${date}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return date
  return new Intl.DateTimeFormat('th-TH', style === 'long'
    ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
    : { day: 'numeric', month: 'short' }).format(parsed)
}
