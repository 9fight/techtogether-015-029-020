import { pathToFileURL } from 'node:url'
import { port } from './config.js'
import { createApp } from './app.js'
import { initDb } from './db/init.js'

export const app = createApp()

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

export async function startServer() {
  await initDb()
  app.listen(port, () => console.log(`KickMate API running on port ${port}`))
}

if (isMain) {
  startServer().catch((error) => {
    console.error('Database initialization failed:', error)
    process.exit(1)
  })
}
