export const port = process.env.PORT || 3000
export const databaseUrl = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/kickmate'
export const jwtSecret = process.env.JWT_SECRET || 'kickmate-development-secret-change-in-production'
export const jwtExpiresInSeconds = Number(process.env.JWT_EXPIRES_IN_SECONDS) || 60 * 60 * 24 * 7

export const allowedEmailDomains = new Set(['gmail.com', 'loeitech.ac.th'])
export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const studentIdPattern = /^[A-Za-z0-9-]{4,20}$/
