import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import request from 'supertest'
import { app } from '../src/index.js'
import { initDb } from '../src/db/init.js'
import { pool } from '../src/db/pool.js'

const testUser = {
  name: 'Test User',
  studentId: 'TEST-020',
  email: 'test020@gmail.com',
  password: 'testpass1',
}

const sampleActivity = {
  title: 'Test Activity',
  description: 'Integration test activity',
  sport: 'ฟุตบอล',
  place: 'Test Court',
  date: '2026-07-20',
  time: '18:00',
  level: 'เล่นสนุก',
  total: 10,
}

let authToken = ''
let createdActivityId = null

before(async () => {
  await initDb()
  await pool.query('DELETE FROM users WHERE email = $1 OR student_id = $2', [testUser.email, testUser.studentId])

  const register = await request(app)
    .post('/api/auth/register')
    .send(testUser)

  assert.equal(register.status, 201)
  authToken = register.body.token
})

after(async () => {
  if (createdActivityId) {
    await pool.query('DELETE FROM activities WHERE id = $1', [createdActivityId])
  }
  await pool.query('DELETE FROM users WHERE email = $1 OR student_id = $2', [testUser.email, testUser.studentId])
  await pool.end()
})

describe('Activities API', () => {
  it('GET /api/activities returns a list', async () => {
    const response = await request(app).get('/api/activities')
    assert.equal(response.status, 200)
    assert.ok(Array.isArray(response.body))
  })

  it('POST /api/activities creates an activity when authenticated', async () => {
    const response = await request(app)
      .post('/api/activities')
      .set('Authorization', `Bearer ${authToken}`)
      .send(sampleActivity)

    assert.equal(response.status, 201)
    assert.equal(response.body.title, sampleActivity.title)
    assert.equal(response.body.sport, sampleActivity.sport)
    createdActivityId = response.body.id
  })

  it('POST /api/activities rejects unauthenticated requests', async () => {
    const response = await request(app)
      .post('/api/activities')
      .send(sampleActivity)

    assert.equal(response.status, 401)
  })

  it('GET /api/activities/:id returns a single activity', async () => {
    const response = await request(app).get(`/api/activities/${createdActivityId}`)
    assert.equal(response.status, 200)
    assert.equal(response.body.id, createdActivityId)
  })

  it('GET /api/activities/:id returns 404 for missing activity', async () => {
    const response = await request(app).get('/api/activities/999999')
    assert.equal(response.status, 404)
  })

  it('PUT /api/activities/:id updates owned activity', async () => {
    const response = await request(app)
      .put(`/api/activities/${createdActivityId}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ title: 'Updated Activity Title' })

    assert.equal(response.status, 200)
    assert.equal(response.body.title, 'Updated Activity Title')
  })

  it('DELETE /api/activities/:id removes owned activity', async () => {
    const response = await request(app)
      .delete(`/api/activities/${createdActivityId}`)
      .set('Authorization', `Bearer ${authToken}`)

    assert.equal(response.status, 204)
    createdActivityId = null
  })
})
