import { Router } from 'express'
import { pool } from '../db/pool.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { requireAuth } from '../middleware/auth.js'
import { createToken, hashPassword, publicUser, verifyPassword } from '../utils/auth.js'
import { validateLoginPayload, validateRegisterPayload } from '../utils/validation.js'

const router = Router()

router.post('/register', asyncHandler(async (request, response) => {
  const { name, studentId, email, password, errors } = validateRegisterPayload(request.body || {})
  if (errors.length) return response.status(400).json({ errors })

  const existing = await pool.query('SELECT email, student_id FROM users WHERE email = $1 OR student_id = $2', [email, studentId])
  if (existing.rows.length) {
    const error = existing.rows[0].email === email ? 'อีเมลนี้ถูกใช้งานแล้ว' : 'รหัสนักศึกษานี้ถูกใช้งานแล้ว'
    return response.status(409).json({ error })
  }

  const passwordHash = await hashPassword(password)
  const result = await pool.query(
    `INSERT INTO users (name, student_id, email, password_hash)
     VALUES ($1, $2, $3, $4) RETURNING id, name, student_id, email`,
    [name, studentId, email, passwordHash],
  )
  const user = result.rows[0]
  response.status(201).json({ token: createToken(user), user: publicUser(user) })
}))

router.post('/login', asyncHandler(async (request, response) => {
  const { identifier, password, error } = validateLoginPayload(request.body || {})
  if (error) return response.status(400).json({ error })

  const result = await pool.query(
    'SELECT * FROM users WHERE LOWER(email) = $1 OR LOWER(student_id) = $1 LIMIT 1',
    [identifier],
  )
  const user = result.rows[0]
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return response.status(401).json({ error: 'อีเมล รหัสนักศึกษา หรือรหัสผ่านไม่ถูกต้อง' })
  }
  response.json({ token: createToken(user), user: publicUser(user) })
}))

router.get('/me', requireAuth, (request, response) => {
  response.json({ user: publicUser(request.user) })
})

export default router
