import cors from 'cors'
import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import express from 'express'
import pg from 'pg'

const { Pool } = pg
const app = express()
const port = process.env.PORT || 3000
const databaseUrl = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/kickmate'
const jwtSecret = process.env.JWT_SECRET || 'kickmate-development-secret-change-in-production'
const jwtExpiresInSeconds = Number(process.env.JWT_EXPIRES_IN_SECONDS) || 60 * 60 * 24 * 7
const scrypt = promisify(scryptCallback)
const allowedEmailDomains = new Set(['gmail.com', 'loeitech.ac.th'])
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const studentIdPattern = /^[A-Za-z0-9-]{4,20}$/

function isAllowedEmail(email) {
  return emailPattern.test(email) && allowedEmailDomains.has(email.split('@').at(-1))
}

const pool = new Pool({
  connectionString: databaseUrl,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
})

function validateActivityPayload(payload, options = {}) {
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
        if (!['host_info', 'note'].includes(field)) {
          errors.push(`${field} is required and must be a non-empty string`)
        } else {
          activity[field] = ''
        }
      } else {
        activity[field] = value.trim()
      }
    } else if (!isUpdate && !['host_info', 'note'].includes(field)) {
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

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
}

function publicUser(user) {
  return { id: user.id, name: user.name, studentId: user.student_id, email: user.email }
}

function createToken(user) {
  const now = Math.floor(Date.now() / 1000)
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url')
  const unsignedToken = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: String(user.id), email: user.email, iat: now, exp: now + jwtExpiresInSeconds })}`
  const signature = createHmac('sha256', jwtSecret).update(unsignedToken).digest('base64url')
  return `${unsignedToken}.${signature}`
}

function verifyToken(token) {
  const [header, payload, signature] = token.split('.')
  if (!header || !payload || !signature) throw new Error('Invalid token')
  const expected = createHmac('sha256', jwtSecret).update(`${header}.${payload}`).digest()
  const received = Buffer.from(signature, 'base64url')
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) throw new Error('Invalid token')
  const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
  if (!decoded.sub || decoded.exp <= Math.floor(Date.now() / 1000)) throw new Error('Expired token')
  return decoded
}

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const derivedKey = await scrypt(password, salt, 64)
  return `${salt}:${derivedKey.toString('hex')}`
}

async function verifyPassword(password, storedHash) {
  const [salt, key] = (storedHash || '').split(':')
  if (!salt || !key) return false
  const storedKey = Buffer.from(key, 'hex')
  const derivedKey = await scrypt(password, salt, storedKey.length)
  return timingSafeEqual(storedKey, derivedKey)
}

const requireAuth = asyncHandler(async (request, response, next) => {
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

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      student_id TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS activities (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      sport TEXT NOT NULL,
      place TEXT NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      level TEXT NOT NULL,
      host TEXT NOT NULL,
      host_info TEXT,
      total INTEGER NOT NULL CHECK (total >= 0),
      joined INTEGER NOT NULL DEFAULT 0 CHECK (joined >= 0),
      note TEXT NOT NULL DEFAULT '',
      approval BOOLEAN NOT NULL DEFAULT FALSE,
      owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)
  await pool.query(`ALTER TABLE activities ADD COLUMN IF NOT EXISTS note TEXT NOT NULL DEFAULT ''`)
  await pool.query(`ALTER TABLE activities ADD COLUMN IF NOT EXISTS approval BOOLEAN NOT NULL DEFAULT FALSE`)
  await pool.query(`ALTER TABLE activities ADD COLUMN IF NOT EXISTS owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL`)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS activity_participants (
      id SERIAL PRIMARY KEY,
      activity_id INTEGER NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
      display_name TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(activity_id, display_name)
    )
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS messages (
      id SERIAL PRIMARY KEY,
      activity_id INTEGER NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
      sender TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)
}

app.use(cors())
app.use(express.json())

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', service: 'kickmate-api' })
})

app.post('/api/auth/register', asyncHandler(async (request, response) => {
  const name = typeof request.body.name === 'string' ? request.body.name.trim() : ''
  const studentId = typeof request.body.studentId === 'string' ? request.body.studentId.trim() : ''
  const email = typeof request.body.email === 'string' ? request.body.email.trim().toLowerCase() : ''
  const password = typeof request.body.password === 'string' ? request.body.password : ''
  const errors = []

  if (name.length < 2 || name.length > 50) errors.push('ชื่อต้องมีความยาว 2-50 ตัวอักษร')
  if (!studentIdPattern.test(studentId)) errors.push('รหัสนักศึกษาต้องมี 4-20 ตัว และใช้ตัวอักษร ตัวเลข หรือขีดกลาง')
  if (!isAllowedEmail(email)) errors.push('กรุณาใช้อีเมล @gmail.com หรือ @loeitech.ac.th')
  if (password.length < 8 || password.length > 72) errors.push('รหัสผ่านต้องมีความยาว 8-72 ตัวอักษร')
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) errors.push('รหัสผ่านต้องมีตัวอักษรและตัวเลขอย่างน้อยอย่างละ 1 ตัว')
  if (/\s/.test(password)) errors.push('รหัสผ่านต้องไม่มีช่องว่าง')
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

app.post('/api/auth/login', asyncHandler(async (request, response) => {
  const identifier = typeof request.body.identifier === 'string' ? request.body.identifier.trim().toLowerCase() : ''
  const password = typeof request.body.password === 'string' ? request.body.password : ''
  if (!identifier || !password) return response.status(400).json({ error: 'กรุณากรอกอีเมล/รหัสนักศึกษา และรหัสผ่าน' })
  if (identifier.includes('@') && !isAllowedEmail(identifier)) {
    return response.status(400).json({ error: 'กรุณาใช้อีเมล @gmail.com หรือ @loeitech.ac.th' })
  }
  if (!identifier.includes('@') && !studentIdPattern.test(identifier)) {
    return response.status(400).json({ error: 'รูปแบบรหัสนักศึกษาไม่ถูกต้อง' })
  }
  if (password.length < 8 || password.length > 72) {
    return response.status(400).json({ error: 'รหัสผ่านต้องมีความยาว 8-72 ตัวอักษร' })
  }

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

app.get('/api/auth/me', requireAuth, (request, response) => {
  response.json({ user: publicUser(request.user) })
})

app.post('/api/activities', requireAuth, asyncHandler(async (request, response) => {
  const { activity, errors } = validateActivityPayload(request.body)
  if (errors.length) {
    return response.status(400).json({ errors })
  }

  const result = await pool.query(
    `INSERT INTO activities (title, description, sport, place, date, time, level, host, host_info, total, joined, note, approval, owner_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
     RETURNING *`,
    [
      activity.title,
      activity.description,
      activity.sport,
      activity.place,
      activity.date,
      activity.time,
      activity.level,
      request.user.name,
      `รหัสนักศึกษา ${request.user.student_id}`,
      activity.total,
      activity.joined ?? 0,
      activity.note || '',
      activity.approval ?? false,
      request.user.id,
    ],
  )

  if ((activity.joined ?? 0) > 0) {
    await pool.query(
      'INSERT INTO activity_participants (activity_id, display_name) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [result.rows[0].id, request.user.name],
    )
  }

  response.status(201).json(result.rows[0])
}))

app.get('/api/activities', asyncHandler(async (_request, response) => {
  const result = await pool.query('SELECT * FROM activities ORDER BY created_at DESC')
  response.json(result.rows)
}))

app.get('/api/activities/:id', asyncHandler(async (request, response) => {
  const id = Number(request.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    return response.status(400).json({ error: 'Invalid activity id' })
  }

  const result = await pool.query('SELECT * FROM activities WHERE id = $1', [id])
  if (!result.rows.length) {
    return response.status(404).json({ error: 'Activity not found' })
  }

  response.json(result.rows[0])
}))

app.put('/api/activities/:id', requireAuth, asyncHandler(async (request, response) => {
  const id = Number(request.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    return response.status(400).json({ error: 'Invalid activity id' })
  }

  const { activity, errors } = validateActivityPayload(request.body, { update: true })
  if (errors.length) {
    return response.status(400).json({ errors })
  }
  delete activity.host
  delete activity.host_info
  delete activity.joined

  const fields = []
  const values = []
  let index = 1

  for (const [key, value] of Object.entries(activity)) {
    fields.push(`${key} = $${index}`)
    values.push(value)
    index += 1
  }

  if (!fields.length) {
    return response.status(400).json({ error: 'No valid fields provided to update' })
  }

  values.push(id, request.user.id)
  const result = await pool.query(
    `UPDATE activities SET ${fields.join(', ')} WHERE id = $${index} AND (owner_id = $${index + 1} OR owner_id IS NULL) RETURNING *`,
    values,
  )

  if (!result.rows.length) {
    return response.status(403).json({ error: 'แก้ไขได้เฉพาะกิจกรรมที่คุณสร้าง' })
  }

  response.json(result.rows[0])
}))

app.delete('/api/activities/:id', requireAuth, asyncHandler(async (request, response) => {
  const id = Number(request.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    return response.status(400).json({ error: 'Invalid activity id' })
  }

  const result = await pool.query('DELETE FROM activities WHERE id = $1 AND (owner_id = $2 OR owner_id IS NULL) RETURNING *', [id, request.user.id])
  if (!result.rows.length) {
    return response.status(403).json({ error: 'ลบได้เฉพาะกิจกรรมที่คุณสร้าง' })
  }

  response.status(204).send()
}))

app.get('/api/activities/:id/participants', asyncHandler(async (request, response) => {
  const id = Number(request.params.id)
  if (!Number.isInteger(id) || id <= 0) return response.status(400).json({ error: 'Invalid activity id' })
  const activity = await pool.query('SELECT id FROM activities WHERE id = $1', [id])
  if (!activity.rows.length) return response.status(404).json({ error: 'Activity not found' })
  const result = await pool.query('SELECT id, display_name, created_at FROM activity_participants WHERE activity_id = $1 ORDER BY created_at', [id])
  response.json(result.rows)
}))

app.post('/api/activities/:id/participants', requireAuth, asyncHandler(async (request, response) => {
  const id = Number(request.params.id)
  const displayName = request.user.name
  if (!Number.isInteger(id) || id <= 0) return response.status(400).json({ error: 'Invalid activity id' })

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const activity = await client.query('SELECT * FROM activities WHERE id = $1 FOR UPDATE', [id])
    if (!activity.rows.length) { await client.query('ROLLBACK'); return response.status(404).json({ error: 'Activity not found' }) }
    const existing = await client.query('SELECT id FROM activity_participants WHERE activity_id = $1 AND display_name = $2', [id, displayName])
    if (existing.rows.length) { await client.query('ROLLBACK'); return response.status(409).json({ error: 'เข้าร่วมกิจกรรมนี้แล้ว' }) }
    const count = await client.query('SELECT COUNT(*)::int AS count FROM activity_participants WHERE activity_id = $1', [id])
    if (count.rows[0].count >= activity.rows[0].total) { await client.query('ROLLBACK'); return response.status(409).json({ error: 'สมาชิกกิจกรรมครบแล้ว' }) }
    const participant = await client.query('INSERT INTO activity_participants (activity_id, display_name) VALUES ($1, $2) RETURNING *', [id, displayName])
    const updated = await client.query('UPDATE activities SET joined = (SELECT COUNT(*) FROM activity_participants WHERE activity_id = $1) WHERE id = $1 RETURNING *', [id])
    await client.query('COMMIT')
    response.status(201).json({ participant: participant.rows[0], activity: updated.rows[0] })
  } catch (error) { await client.query('ROLLBACK'); throw error } finally { client.release() }
}))

app.delete('/api/activities/:id/participants/me', requireAuth, asyncHandler(async (request, response) => {
  const id = Number(request.params.id)
  const displayName = request.user.name
  if (!Number.isInteger(id) || id <= 0) return response.status(400).json({ error: 'Invalid activity id' })
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const deleted = await client.query('DELETE FROM activity_participants WHERE activity_id = $1 AND display_name = $2 RETURNING id', [id, displayName])
    if (!deleted.rows.length) { await client.query('ROLLBACK'); return response.status(404).json({ error: 'Participant not found' }) }
    const updated = await client.query('UPDATE activities SET joined = (SELECT COUNT(*) FROM activity_participants WHERE activity_id = $1) WHERE id = $1 RETURNING *', [id])
    await client.query('COMMIT')
    response.json(updated.rows[0])
  } catch (error) { await client.query('ROLLBACK'); throw error } finally { client.release() }
}))

app.get('/api/conversations', requireAuth, asyncHandler(async (_request, response) => {
  const result = await pool.query(`
    SELECT a.id, a.title AS activity, a.host AS name, a.host_info, a.sport,
      m.body AS last_message, m.created_at AS last_message_at
    FROM activities a
    LEFT JOIN LATERAL (
      SELECT body, created_at FROM messages WHERE activity_id = a.id ORDER BY created_at DESC LIMIT 1
    ) m ON TRUE
    ORDER BY COALESCE(m.created_at, a.created_at) DESC
  `)
  response.json(result.rows)
}))

app.get('/api/activities/:id/messages', requireAuth, asyncHandler(async (request, response) => {
  const id = Number(request.params.id)
  if (!Number.isInteger(id) || id <= 0) return response.status(400).json({ error: 'Invalid activity id' })
  const activity = await pool.query('SELECT id FROM activities WHERE id = $1', [id])
  if (!activity.rows.length) return response.status(404).json({ error: 'Activity not found' })
  const result = await pool.query('SELECT id, sender, body, created_at FROM messages WHERE activity_id = $1 ORDER BY created_at', [id])
  response.json(result.rows)
}))

app.post('/api/activities/:id/messages', requireAuth, asyncHandler(async (request, response) => {
  const id = Number(request.params.id)
  const sender = request.user.name
  const body = typeof request.body.body === 'string' ? request.body.body.trim() : ''
  if (!Number.isInteger(id) || id <= 0) return response.status(400).json({ error: 'Invalid activity id' })
  if (!body) return response.status(400).json({ error: 'body is required' })
  const activity = await pool.query('SELECT id FROM activities WHERE id = $1', [id])
  if (!activity.rows.length) return response.status(404).json({ error: 'Activity not found' })
  const result = await pool.query('INSERT INTO messages (activity_id, sender, body) VALUES ($1, $2, $3) RETURNING *', [id, sender, body])
  response.status(201).json(result.rows[0])
}))

app.use((request, response) => {
  response.status(404).json({ error: 'Not found' })
})

app.use((error, _request, response, _next) => {
  console.error(error)
  response.status(error.status || 500).json({ error: error.message || 'Internal Server Error' })
})

initDb()
  .then(() => {
    app.listen(port, () => console.log(`KickMate API running on port ${port}`))
  })
  .catch((error) => {
    console.error('Database initialization failed:', error)
    process.exit(1)
  })
