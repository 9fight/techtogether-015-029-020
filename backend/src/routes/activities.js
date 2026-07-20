import { Router } from 'express'
import { pool } from '../db/pool.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { requireAuth } from '../middleware/auth.js'
import { createNotification } from '../services/notifications.js'
import { parsePositiveInt, validateActivityPayload, validateReportPayload } from '../utils/validation.js'

const router = Router()

router.post('/', requireAuth, asyncHandler(async (request, response) => {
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
      `INSERT INTO activity_participants (activity_id, user_id, display_name, status)
       VALUES ($1, $2, $3, 'approved') ON CONFLICT DO NOTHING`,
      [result.rows[0].id, request.user.id, request.user.name],
    )
  }

  response.status(201).json(result.rows[0])
}))

router.get('/', asyncHandler(async (_request, response) => {
  const result = await pool.query('SELECT * FROM activities ORDER BY created_at DESC')
  response.json(result.rows)
}))

router.get('/:id', asyncHandler(async (request, response) => {
  const { value: id, error } = parsePositiveInt(request.params.id, 'activity id')
  if (error) return response.status(400).json({ error })

  const result = await pool.query('SELECT * FROM activities WHERE id = $1', [id])
  if (!result.rows.length) {
    return response.status(404).json({ error: 'Activity not found' })
  }

  response.json(result.rows[0])
}))

router.put('/:id', requireAuth, asyncHandler(async (request, response) => {
  const { value: id, error: idError } = parsePositiveInt(request.params.id, 'activity id')
  if (idError) return response.status(400).json({ error: idError })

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

  await pool.query(
    `INSERT INTO notifications (user_id, activity_id, type, title, body)
     SELECT DISTINCT ap.user_id, $1::integer, 'activity_updated', 'กิจกรรมมีการแก้ไข', $2::text
     FROM activity_participants ap
     WHERE ap.activity_id = $1 AND ap.status = 'approved' AND ap.user_id IS NOT NULL AND ap.user_id <> $3`,
    [id, `“${result.rows[0].title}” มีการอัปเดตรายละเอียด กรุณาตรวจสอบข้อมูลล่าสุด`, request.user.id],
  )

  response.json(result.rows[0])
}))

router.delete('/:id', requireAuth, asyncHandler(async (request, response) => {
  const { value: id, error } = parsePositiveInt(request.params.id, 'activity id')
  if (error) return response.status(400).json({ error })

  const result = await pool.query('DELETE FROM activities WHERE id = $1 AND (owner_id = $2 OR owner_id IS NULL) RETURNING *', [id, request.user.id])
  if (!result.rows.length) {
    return response.status(403).json({ error: 'ลบได้เฉพาะกิจกรรมที่คุณสร้าง' })
  }

  response.status(204).send()
}))

router.get('/:id/participants', asyncHandler(async (request, response) => {
  const { value: id, error } = parsePositiveInt(request.params.id, 'activity id')
  if (error) return response.status(400).json({ error })
  const activity = await pool.query('SELECT id FROM activities WHERE id = $1', [id])
  if (!activity.rows.length) return response.status(404).json({ error: 'Activity not found' })
  const result = await pool.query(`SELECT id, display_name, created_at FROM activity_participants WHERE activity_id = $1 AND status = 'approved' ORDER BY created_at`, [id])
  response.json(result.rows)
}))

router.post('/:id/participants', requireAuth, asyncHandler(async (request, response) => {
  const { value: id, error } = parsePositiveInt(request.params.id, 'activity id')
  const displayName = request.user.name
  if (error) return response.status(400).json({ error })

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const activity = await client.query('SELECT * FROM activities WHERE id = $1 FOR UPDATE', [id])
    if (!activity.rows.length) { await client.query('ROLLBACK'); return response.status(404).json({ error: 'Activity not found' }) }
    const existing = await client.query('SELECT id, status FROM activity_participants WHERE activity_id = $1 AND (user_id = $2 OR (user_id IS NULL AND display_name = $3))', [id, request.user.id, displayName])
    if (existing.rows.some(row => row.status !== 'rejected')) { await client.query('ROLLBACK'); return response.status(409).json({ error: existing.rows[0].status === 'pending' ? 'ส่งคำขอเข้าร่วมแล้ว กรุณารอผู้สร้างอนุมัติ' : 'เข้าร่วมกิจกรรมนี้แล้ว' }) }
    if (existing.rows.length) await client.query('DELETE FROM activity_participants WHERE id = $1', [existing.rows[0].id])
    const count = await client.query(`SELECT COUNT(*)::int AS count FROM activity_participants WHERE activity_id = $1 AND status = 'approved'`, [id])
    if (count.rows[0].count >= activity.rows[0].total) { await client.query('ROLLBACK'); return response.status(409).json({ error: 'สมาชิกกิจกรรมครบแล้ว' }) }
    const status = activity.rows[0].approval && Number(activity.rows[0].owner_id) !== Number(request.user.id) ? 'pending' : 'approved'
    const participant = await client.query('INSERT INTO activity_participants (activity_id, user_id, display_name, status) VALUES ($1, $2, $3, $4) RETURNING *', [id, request.user.id, displayName, status])
    const updated = status === 'approved'
      ? await client.query(`UPDATE activities SET joined = (SELECT COUNT(*) FROM activity_participants WHERE activity_id = $1 AND status = 'approved') WHERE id = $1 RETURNING *`, [id])
      : activity
    if (activity.rows[0].owner_id && Number(activity.rows[0].owner_id) !== Number(request.user.id)) {
      await createNotification(client, {
        userId: activity.rows[0].owner_id,
        activityId: id,
        type: status === 'pending' ? 'join_request' : 'member_joined',
        title: status === 'pending' ? 'มีคำขอเข้าร่วมใหม่' : 'มีสมาชิกใหม่',
        body: `${request.user.name}${status === 'pending' ? ' ขอเข้าร่วม' : ' เข้าร่วม'} “${activity.rows[0].title}”`,
      })
    }
    await client.query('COMMIT')
    response.status(201).json({ participant: participant.rows[0], activity: updated.rows[0], status })
  } catch (error) { await client.query('ROLLBACK'); throw error } finally { client.release() }
}))

router.delete('/:id/participants/me', requireAuth, asyncHandler(async (request, response) => {
  const { value: id, error } = parsePositiveInt(request.params.id, 'activity id')
  const displayName = request.user.name
  if (error) return response.status(400).json({ error })
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const deleted = await client.query('DELETE FROM activity_participants WHERE activity_id = $1 AND (user_id = $2 OR (user_id IS NULL AND display_name = $3)) RETURNING id, status', [id, request.user.id, displayName])
    if (!deleted.rows.length) { await client.query('ROLLBACK'); return response.status(404).json({ error: 'Participant not found' }) }
    const updated = await client.query(`UPDATE activities SET joined = (SELECT COUNT(*) FROM activity_participants WHERE activity_id = $1 AND status = 'approved') WHERE id = $1 RETURNING *`, [id])
    await client.query('COMMIT')
    response.json(updated.rows[0])
  } catch (error) { await client.query('ROLLBACK'); throw error } finally { client.release() }
}))

router.get('/:id/membership', requireAuth, asyncHandler(async (request, response) => {
  const { value: id, error } = parsePositiveInt(request.params.id, 'activity id')
  if (error) return response.status(400).json({ error })
  const result = await pool.query(
    'SELECT id, status, created_at FROM activity_participants WHERE activity_id = $1 AND user_id = $2',
    [id, request.user.id],
  )
  response.json({ membership: result.rows[0] || null })
}))

router.patch('/:id/join-requests/:requestId', requireAuth, asyncHandler(async (request, response) => {
  const { value: activityId, error: activityError } = parsePositiveInt(request.params.id, 'activity id')
  const { value: requestId, error: requestError } = parsePositiveInt(request.params.requestId, 'request id')
  const action = request.body.action
  if (activityError || requestError || !['approve', 'reject'].includes(action)) {
    return response.status(400).json({ error: 'ข้อมูลคำขอไม่ถูกต้อง' })
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const activity = await client.query('SELECT * FROM activities WHERE id = $1 AND owner_id = $2 FOR UPDATE', [activityId, request.user.id])
    if (!activity.rows.length) { await client.query('ROLLBACK'); return response.status(403).json({ error: 'อนุมัติสมาชิกได้เฉพาะกิจกรรมที่คุณสร้าง' }) }
    const membership = await client.query(`SELECT * FROM activity_participants WHERE id = $1 AND activity_id = $2 AND status = 'pending' FOR UPDATE`, [requestId, activityId])
    if (!membership.rows.length) { await client.query('ROLLBACK'); return response.status(404).json({ error: 'ไม่พบคำขอที่รออนุมัติ' }) }
    if (action === 'approve') {
      const count = await client.query(`SELECT COUNT(*)::int AS count FROM activity_participants WHERE activity_id = $1 AND status = 'approved'`, [activityId])
      if (count.rows[0].count >= activity.rows[0].total) { await client.query('ROLLBACK'); return response.status(409).json({ error: 'สมาชิกกิจกรรมครบแล้ว' }) }
    }
    const status = action === 'approve' ? 'approved' : 'rejected'
    const updatedMembership = await client.query('UPDATE activity_participants SET status = $1 WHERE id = $2 RETURNING *', [status, requestId])
    const updatedActivity = await client.query(`UPDATE activities SET joined = (SELECT COUNT(*) FROM activity_participants WHERE activity_id = $1 AND status = 'approved') WHERE id = $1 RETURNING *`, [activityId])
    await createNotification(client, {
      userId: membership.rows[0].user_id,
      activityId,
      type: status === 'approved' ? 'request_approved' : 'request_rejected',
      title: status === 'approved' ? 'คำขอได้รับการอนุมัติ' : 'คำขอไม่ได้รับการอนุมัติ',
      body: `${status === 'approved' ? 'คุณเข้าร่วม' : 'ผู้สร้างปฏิเสธคำขอเข้าร่วม'} “${activity.rows[0].title}”`,
    })
    await client.query('COMMIT')
    response.json({ membership: updatedMembership.rows[0], activity: updatedActivity.rows[0] })
  } catch (error) { await client.query('ROLLBACK'); throw error } finally { client.release() }
}))

router.post('/:id/reports', requireAuth, asyncHandler(async (request, response) => {
  const { value: activityId, error: idError } = parsePositiveInt(request.params.id, 'activity id')
  const { reason, detail, error } = validateReportPayload(request.body || {})
  if (idError) return response.status(400).json({ error: idError })
  if (error) return response.status(400).json({ error })
  const activity = await pool.query('SELECT id FROM activities WHERE id = $1', [activityId])
  if (!activity.rows.length) return response.status(404).json({ error: 'Activity not found' })
  const result = await pool.query(
    `INSERT INTO activity_reports (activity_id, reporter_id, reason, detail) VALUES ($1, $2, $3, $4) RETURNING id, activity_id, reason, detail, status, created_at`,
    [activityId, request.user.id, reason, detail],
  )
  response.status(201).json(result.rows[0])
}))

export default router
