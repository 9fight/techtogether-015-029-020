import cors from 'cors'
import express from 'express'
import { errorHandler, notFoundHandler } from './middleware/errors.js'
import activitiesRouter from './routes/activities.js'
import authRouter from './routes/auth.js'
import messagesRouter, { activityMessagesRouter } from './routes/messages.js'
import myRouter from './routes/my.js'
import notificationsRouter from './routes/notifications.js'

export function createApp() {
  const app = express()

  app.use(cors())
  app.use(express.json({ limit: '7mb' }))

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok', service: 'kickmate-api' })
  })

  app.use('/api/auth', authRouter)
  app.use('/api/activities', activitiesRouter)
  app.use('/api/activities/:id/messages', activityMessagesRouter)
  app.use('/api/my', myRouter)
  app.use('/api/notifications', notificationsRouter)
  app.use('/api', messagesRouter)

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
