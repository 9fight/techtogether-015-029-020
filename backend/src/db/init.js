import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { pool } from './pool.js'

const schemaPath = join(dirname(fileURLToPath(import.meta.url)), '../../db/schema.sql')

export async function initDb() {
  const schema = await readFile(schemaPath, 'utf8')
  await pool.query(schema)
}
