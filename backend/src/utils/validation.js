import { allowedEmailDomains, emailPattern, studentIdPattern } from '../config.js'

export function isAllowedEmail(email) {
  return emailPattern.test(email) && allowedEmailDomains.has(email.split('@').at(-1))
}

export function validateRegisterPayload(body) {
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const studentId = typeof body.studentId === 'string' ? body.studentId.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''
  const errors = []

  if (name.length < 2 || name.length > 50) errors.push('ชื่อต้องมีความยาว 2-50 ตัวอักษร')
  if (!studentIdPattern.test(studentId)) errors.push('รหัสนักศึกษาต้องมี 4-20 ตัว และใช้ตัวอักษร ตัวเลข หรือขีดกลาง')
  if (!isAllowedEmail(email)) errors.push('กรุณาใช้อีเมล @gmail.com หรือ @loeitech.ac.th')
  if (password.length < 8 || password.length > 72) errors.push('รหัสผ่านต้องมีความยาว 8-72 ตัวอักษร')
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) errors.push('รหัสผ่านต้องมีตัวอักษรและตัวเลขอย่างน้อยอย่างละ 1 ตัว')
  if (/\s/.test(password)) errors.push('รหัสผ่านต้องไม่มีช่องว่าง')

  return { name, studentId, email, password, errors }
}

export function validateLoginPayload(body) {
  const identifier = typeof body.identifier === 'string' ? body.identifier.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''

  if (!identifier || !password) {
    return { identifier, password, error: 'กรุณากรอกอีเมล/รหัสนักศึกษา และรหัสผ่าน' }
  }
  if (identifier.includes('@') && !isAllowedEmail(identifier)) {
    return { identifier, password, error: 'กรุณาใช้อีเมล @gmail.com หรือ @loeitech.ac.th' }
  }
  if (!identifier.includes('@') && !studentIdPattern.test(identifier)) {
    return { identifier, password, error: 'รูปแบบรหัสนักศึกษาไม่ถูกต้อง' }
  }
  if (password.length < 8 || password.length > 72) {
    return { identifier, password, error: 'รหัสผ่านต้องมีความยาว 8-72 ตัวอักษร' }
  }

  return { identifier, password, error: null }
}

export function validateActivityPayload(payload, options = {}) {
  const isUpdate = options.update === true
  const errors = []
  const activity = {}

  const stringFields = [
    'title',
    'description',
    'sport',
    'place',
    'date',
    'time',
    'level',
    'host',
    'host_info',
    'note',
  ]

  for (const field of stringFields) {
    if (Object.prototype.hasOwnProperty.call(payload, field)) {
      const value = payload[field]
      if (value === undefined || value === null || typeof value !== 'string' || !value.trim()) {
        if (!['host_info', 'note', 'host'].includes(field)) {
          errors.push(`${field} is required and must be a non-empty string`)
        } else {
          activity[field] = ''
        }
      } else {
        activity[field] = value.trim()
      }
    } else if (!isUpdate && !['host_info', 'note', 'host'].includes(field)) {
      errors.push(`${field} is required`)
    }
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'approval')) {
    if (typeof payload.approval !== 'boolean') errors.push('approval must be a boolean')
    else activity.approval = payload.approval
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'total')) {
    const total = Number(payload.total)
    if (!Number.isInteger(total) || total < 0) {
      errors.push('total must be a non-negative integer')
    } else {
      activity.total = total
    }
  } else if (!isUpdate) {
    errors.push('total is required')
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'joined')) {
    const joined = Number(payload.joined)
    if (!Number.isInteger(joined) || joined < 0) {
      errors.push('joined must be a non-negative integer')
    } else {
      activity.joined = joined
    }
  }

  return { activity, errors }
}

export function parsePositiveInt(value, label = 'id') {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return { value: null, error: `Invalid ${label}` }
  }
  return { value: parsed, error: null }
}

export function validateMessagePayload(body) {
  const text = typeof body.body === 'string' ? body.body.trim() : ''
  const attachment = body.attachment

  if (!text && !attachment) {
    return { body: text, attachment: null, error: 'กรุณาพิมพ์ข้อความหรือเลือกไฟล์' }
  }
  if (text.length > 2000) {
    return { body: text, attachment: null, error: 'ข้อความต้องไม่เกิน 2,000 ตัวอักษร' }
  }

  let attachmentData = null
  if (attachment) {
    const name = typeof attachment.name === 'string' ? attachment.name.trim().slice(0, 180) : ''
    const type = typeof attachment.type === 'string' ? attachment.type.trim().slice(0, 100) : 'application/octet-stream'
    const base64 = typeof attachment.data === 'string' ? attachment.data : ''
    if (!name || !base64) {
      return { body: text, attachment: null, error: 'ข้อมูลไฟล์แนบไม่ถูกต้อง' }
    }
    const buffer = Buffer.from(base64, 'base64')
    if (!buffer.length || buffer.length > 5 * 1024 * 1024) {
      return { body: text, attachment: null, error: 'ไฟล์แนบต้องมีขนาดไม่เกิน 5 MB' }
    }
    attachmentData = { name, type, buffer }
  }

  return { body: text, attachment: attachmentData, error: null }
}

export function validateReportPayload(body) {
  const reason = typeof body.reason === 'string' ? body.reason.trim() : ''
  const detail = typeof body.detail === 'string' ? body.detail.trim() : ''

  if (!reason || reason.length > 100) {
    return { reason, detail, error: 'กรุณาเลือกเหตุผลในการรายงาน' }
  }
  if (detail.length > 500) {
    return { reason, detail, error: 'รายละเอียดต้องไม่เกิน 500 ตัวอักษร' }
  }

  return { reason, detail, error: null }
}
