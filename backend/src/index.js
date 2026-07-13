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
  ]

  for (const field of stringFields) {
    if (Object.prototype.hasOwnProperty.call(payload, field)) {
      const value = payload[field]
      if (value === undefined || value === null || typeof value !== 'string' || !value.trim()) {
        if (field !== 'host_info') {
          errors.push(`${field} is required and must be a non-empty string`)
        } else {
          activity.host_info = ''
        }
      } else {
        activity[field] = value.trim()
      }
    } else if (!isUpdate && field !== 'host_info') {
      errors.push(`${field} is required`)
    }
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
    `INSERT INTO activities (title, description, sport, place, date, time, level, host, host_info, total, joined)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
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
    ],
  )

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
