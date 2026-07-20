import { Router } from 'express'
import { pool } from '../db/pool.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { requireAuth } from '../middleware/auth.js'
import { parsePositiveInt } from '../utils/validation.js'

const router = Router()

router.get('/', requireAuth, asyncHandler(async (request, response) => {
  const result = await pool.query(`
    SELECT n.*, a.title AS activity_title
    FROM notifications n LEFT JOIN activities a ON a.id = n.activity_id
    WHERE n.user_id = $1 ORDER BY n.created_at DESC LIMIT 100
  `, [request.user.id])
  response.json(result.rows)
}))

router.patch('/:id/read', requireAuth, asyncHandler(async (request, response) => {
  const { value: id, error } = parsePositiveInt(request.params.id, 'notification id')
  if (error) return response.status(400).json({ error })
  const result = await pool.query('UPDATE notifications SET read_at = COALESCE(read_at, NOW()) WHERE id = $1 AND user_id = $2 RETURNING *', [id, request.user.id])
  if (!result.rows.length) return response.status(404).json({ error: 'Notification not found' })
  response.json(result.rows[0])
}))

router.post('/read-all', requireAuth, asyncHandler(async (request, response) => {
  await pool.query('UPDATE notifications SET read_at = COALESCE(read_at, NOW()) WHERE user_id = $1', [request.user.id])
  response.status(204).send()
}))

export default router
