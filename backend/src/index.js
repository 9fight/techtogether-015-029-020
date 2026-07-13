import cors from 'cors'
import express from 'express'
import pg from 'pg'

const { Pool } = pg
const app = express()
const port = process.env.PORT || 3000
const databaseUrl = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/kickmate'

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

async function initDb() {
  await pool.query(`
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
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)
  await pool.query(`ALTER TABLE activities ADD COLUMN IF NOT EXISTS note TEXT NOT NULL DEFAULT ''`)
  await pool.query(`ALTER TABLE activities ADD COLUMN IF NOT EXISTS approval BOOLEAN NOT NULL DEFAULT FALSE`)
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

app.post('/api/activities', asyncHandler(async (request, response) => {
  const { activity, errors } = validateActivityPayload(request.body)
  if (errors.length) {
    return response.status(400).json({ errors })
  }

  const result = await pool.query(
    `INSERT INTO activities (title, description, sport, place, date, time, level, host, host_info, total, joined, note, approval)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
     RETURNING *`,
    [
      activity.title,
      activity.description,
      activity.sport,
      activity.place,
      activity.date,
      activity.time,
      activity.level,
      activity.host,
      activity.host_info || '',
      activity.total,
      activity.joined ?? 0,
      activity.note || '',
      activity.approval ?? false,
    ],
  )

  if ((activity.joined ?? 0) > 0) {
    await pool.query(
      'INSERT INTO activity_participants (activity_id, display_name) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [result.rows[0].id, activity.host],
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

app.put('/api/activities/:id', asyncHandler(async (request, response) => {
  const id = Number(request.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    return response.status(400).json({ error: 'Invalid activity id' })
  }

  const { activity, errors } = validateActivityPayload(request.body, { update: true })
  if (errors.length) {
    return response.status(400).json({ errors })
  }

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

  values.push(id)
  const result = await pool.query(
    `UPDATE activities SET ${fields.join(', ')} WHERE id = $${index} RETURNING *`,
    values,
  )

  if (!result.rows.length) {
    return response.status(404).json({ error: 'Activity not found' })
  }

  response.json(result.rows[0])
}))

app.delete('/api/activities/:id', asyncHandler(async (request, response) => {
  const id = Number(request.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    return response.status(400).json({ error: 'Invalid activity id' })
  }

  const result = await pool.query('DELETE FROM activities WHERE id = $1 RETURNING *', [id])
  if (!result.rows.length) {
    return response.status(404).json({ error: 'Activity not found' })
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

app.post('/api/activities/:id/participants', asyncHandler(async (request, response) => {
  const id = Number(request.params.id)
  const displayName = typeof request.body.display_name === 'string' ? request.body.display_name.trim() : ''
  if (!Number.isInteger(id) || id <= 0) return response.status(400).json({ error: 'Invalid activity id' })
  if (!displayName) return response.status(400).json({ error: 'display_name is required' })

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

app.delete('/api/activities/:id/participants/:name', asyncHandler(async (request, response) => {
  const id = Number(request.params.id)
  const displayName = decodeURIComponent(request.params.name)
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

app.get('/api/conversations', asyncHandler(async (_request, response) => {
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

app.get('/api/activities/:id/messages', asyncHandler(async (request, response) => {
  const id = Number(request.params.id)
  if (!Number.isInteger(id) || id <= 0) return response.status(400).json({ error: 'Invalid activity id' })
  const activity = await pool.query('SELECT id FROM activities WHERE id = $1', [id])
  if (!activity.rows.length) return response.status(404).json({ error: 'Activity not found' })
  const result = await pool.query('SELECT id, sender, body, created_at FROM messages WHERE activity_id = $1 ORDER BY created_at', [id])
  response.json(result.rows)
}))

app.post('/api/activities/:id/messages', asyncHandler(async (request, response) => {
  const id = Number(request.params.id)
  const sender = typeof request.body.sender === 'string' ? request.body.sender.trim() : ''
  const body = typeof request.body.body === 'string' ? request.body.body.trim() : ''
  if (!Number.isInteger(id) || id <= 0) return response.status(400).json({ error: 'Invalid activity id' })
  if (!sender || !body) return response.status(400).json({ error: 'sender and body are required' })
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
