import { findUserByUsername, createUser } from '@/lib/db'
import { hashPassword } from '@/lib/password'
import { signToken } from '@/lib/auth'
import { toPublicUser, type User } from '@/lib/types'
import { corsJson, corsError, handlePreflight } from '@/lib/cors'

export async function OPTIONS() {
  return handlePreflight()
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  if (!body?.username || !body?.password || !body?.email) {
    return corsError('Username, password and email are required', 400)
  }

  const { username, password, email } = body as {
    username: string
    password: string
    email: string
  }

  if (username.length < 3) return corsError('Username must be at least 3 characters', 400)
  if (password.length < 6) return corsError('Password must be at least 6 characters', 400)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return corsError('Invalid email address', 400)

  if (await findUserByUsername(username)) {
    return corsError('Username already taken', 409)
  }

  const user: User = {
    id: crypto.randomUUID(),
    username,
    email,
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString(),
  }
  await createUser(user)

  const publicUser = toPublicUser(user)
  return corsJson({ user: publicUser, token: signToken(publicUser) }, 201)
}
