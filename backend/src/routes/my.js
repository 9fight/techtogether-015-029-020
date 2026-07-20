import { Router } from 'express'
import { pool } from '../db/pool.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

router.get('/activities', requireAuth, asyncHandler(async (request, response) => {
  const created = await pool.query('SELECT * FROM activities WHERE owner_id = $1 ORDER BY created_at DESC', [request.user.id])
  const joined = await pool.query(`
    SELECT a.*, ap.status AS membership_status, ap.created_at AS membership_created_at
    FROM activity_participants ap
    JOIN activities a ON a.id = ap.activity_id
    WHERE ap.user_id = $1 AND a.owner_id IS DISTINCT FROM $1
    ORDER BY ap.created_at DESC
  `, [request.user.id])
  response.json({ created: created.rows, joined: joined.rows })
}))

router.get('/join-requests', requireAuth, asyncHandler(async (request, response) => {
  const result = await pool.query(`
    SELECT ap.id, ap.activity_id, ap.user_id, ap.display_name, ap.status, ap.created_at,
      a.title AS activity_title, a.sport
    FROM activity_participants ap
    JOIN activities a ON a.id = ap.activity_id
    WHERE a.owner_id = $1 AND ap.status = 'pending'
    ORDER BY ap.created_at
  `, [request.user.id])
  response.json(result.rows)
}))

export default router
