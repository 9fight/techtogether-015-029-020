export async function createNotification(client, { userId, activityId = null, type, title, body }) {
  if (!userId) return
  await client.query(
    `INSERT INTO notifications (user_id, activity_id, type, title, body)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, activityId, type, title, body],
  )
}
