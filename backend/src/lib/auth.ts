import { createHmac, timingSafeEqual } from 'node:crypto'
import type { PublicUser } from './types'

const SECRET = process.env.JWT_SECRET ?? 'studentia-dev-secret-change-in-production'
const TOKEN_TTL = '7d'

interface TokenPayload {
  sub: string
  username: string
  iat: number
  exp: number
}

function base64url(data: string | Buffer): string {
  return Buffer.from(data).toString('base64url')
}

function sign(data: string): string {
  return createHmac('sha256', SECRET).update(data).digest('base64url')
}

export function signToken(user: PublicUser): string {
  const now = Math.floor(Date.now() / 1000)
  const payload: TokenPayload = {
    sub: user.id,
    username: user.username,
    iat: now,
    exp: now + 60 * 60 * 24 * 7, // 7 days
  }
  const body = `${base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${base64url(JSON.stringify(payload))}`
  return `${body}.${sign(body)}`
}

export function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.')
  if (parts.length !== 3) return null

  const [headerB64, payloadB64, sig] = parts
  const body = `${headerB64}.${payloadB64}`
  const expected = sign(body)

  const sigBuf = Buffer.from(sig)
  const expBuf = Buffer.from(expected)
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) return null

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString()) as TokenPayload
    if (payload.exp < Math.floor(Date.now() / 1000)) return null
    return payload
  } catch {
    return null
  }
}

export function getTokenFromRequest(req: Request): TokenPayload | null {
  const auth = req.headers.get('authorization')
  if (!auth?.startsWith('Bearer ')) return null
  return verifyToken(auth.slice(7))
}
