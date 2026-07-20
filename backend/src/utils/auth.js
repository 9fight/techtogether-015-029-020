import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { jwtExpiresInSeconds, jwtSecret } from '../config.js'

const scrypt = promisify(scryptCallback)

export function publicUser(user) {
  return { id: user.id, name: user.name, studentId: user.student_id, email: user.email }
}

export function createToken(user) {
  const now = Math.floor(Date.now() / 1000)
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url')
  const unsignedToken = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: String(user.id), email: user.email, iat: now, exp: now + jwtExpiresInSeconds })}`
  const signature = createHmac('sha256', jwtSecret).update(unsignedToken).digest('base64url')
  return `${unsignedToken}.${signature}`
}

export function verifyToken(token) {
  const [header, payload, signature] = token.split('.')
  if (!header || !payload || !signature) throw new Error('Invalid token')
  const expected = createHmac('sha256', jwtSecret).update(`${header}.${payload}`).digest()
  const received = Buffer.from(signature, 'base64url')
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) throw new Error('Invalid token')
  const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
  if (!decoded.sub || decoded.exp <= Math.floor(Date.now() / 1000)) throw new Error('Expired token')
  return decoded
}

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const derivedKey = await scrypt(password, salt, 64)
  return `${salt}:${derivedKey.toString('hex')}`
}

export async function verifyPassword(password, storedHash) {
  const [salt, key] = (storedHash || '').split(':')
  if (!salt || !key) return false
  const storedKey = Buffer.from(key, 'hex')
  const derivedKey = await scrypt(password, salt, storedKey.length)
  return timingSafeEqual(storedKey, derivedKey)
}
