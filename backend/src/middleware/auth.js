import { pool } from '../db/pool.js'
import { asyncHandler } from './asyncHandler.js'
import { verifyToken } from '../utils/auth.js'

export const requireAuth = asyncHandler(async (request, response, next) => {
  const [scheme, token] = (request.headers.authorization || '').split(' ')
  if (scheme !== 'Bearer' || !token) {
    return response.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' })
  }

  try {
    const payload = verifyToken(token)
    const result = await pool.query('SELECT id, name, student_id, email FROM users WHERE id = $1', [payload.sub])
    if (!result.rows.length) return response.status(401).json({ error: 'ไม่พบบัญชีผู้ใช้นี้' })
    request.user = result.rows[0]
    next()
  } catch {
    return response.status(401).json({ error: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง' })
  }
})
