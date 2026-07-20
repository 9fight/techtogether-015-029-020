import { Router } from 'express'
import { pool } from '../db/pool.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { requireAuth } from '../middleware/auth.js'
import { parsePositiveInt, validateMessagePayload } from '../utils/validation.js'

const router = Router()

router.get('/conversations', requireAuth, asyncHandler(async (_request, response) => {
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

router.get('/message-attachments/:id', requireAuth, asyncHandler(async (request, response) => {
  const { value: id, error } = parsePositiveInt(request.params.id, 'attachment id')
  if (error) return response.status(400).json({ error })
  const result = await pool.query('SELECT filename, mime_type, data, size FROM message_attachments WHERE id = $1', [id])
  if (!result.rows.length) return response.status(404).json({ error: 'Attachment not found' })
  const file = result.rows[0]
  response.setHeader('Content-Type', file.mime_type)
  response.setHeader('Content-Length', file.size)
  response.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(file.filename)}`)
  response.send(file.data)
}))

export default router

export const activityMessagesRouter = Router({ mergeParams: true })

activityMessagesRouter.get('/', requireAuth, asyncHandler(async (request, response) => {
  const { value: id, error } = parsePositiveInt(request.params.id, 'activity id')
  if (error) return response.status(400).json({ error })
  const activity = await pool.query('SELECT id FROM activities WHERE id = $1', [id])
  if (!activity.rows.length) return response.status(404).json({ error: 'Activity not found' })
  const result = await pool.query(`
    SELECT m.id, m.sender, m.body, m.created_at,
      ma.id AS attachment_id, ma.filename AS attachment_name, ma.mime_type AS attachment_type, ma.size AS attachment_size
    FROM messages m
    LEFT JOIN message_attachments ma ON ma.message_id = m.id
    WHERE m.activity_id = $1 ORDER BY m.created_at
  `, [id])
  response.json(result.rows)
}))

activityMessagesRouter.post('/', requireAuth, asyncHandler(async (request, response) => {
  const { value: id, error: idError } = parsePositiveInt(request.params.id, 'activity id')
  const sender = request.user.name
  const { body, attachment, error } = validateMessagePayload(request.body || {})
  if (idError) return response.status(400).json({ error: idError })
  if (error) return response.status(400).json({ error })

  const activity = await pool.query('SELECT id FROM activities WHERE id = $1', [id])
  if (!activity.rows.length) return response.status(404).json({ error: 'Activity not found' })

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await client.query('INSERT INTO messages (activity_id, sender, body) VALUES ($1, $2, $3) RETURNING *', [id, sender, body])
    let savedAttachment = null
    if (attachment) {
      const saved = await client.query(
        `INSERT INTO message_attachments (message_id, filename, mime_type, data, size)
         VALUES ($1, $2, $3, $4, $5) RETURNING id, filename, mime_type, size`,
        [result.rows[0].id, attachment.name, attachment.type, attachment.buffer, attachment.buffer.length],
      )
      savedAttachment = saved.rows[0]
    }
    await client.query('COMMIT')
    response.status(201).json({
      ...result.rows[0],
      attachment_id: savedAttachment?.id || null,
      attachment_name: savedAttachment?.filename || null,
      attachment_type: savedAttachment?.mime_type || null,
      attachment_size: savedAttachment?.size || null,
    })
  } catch (error) { await client.query('ROLLBACK'); throw error } finally { client.release() }
}))
