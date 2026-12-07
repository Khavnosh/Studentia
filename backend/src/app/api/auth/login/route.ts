import { findUserByUsername } from '@/lib/db'
import { verifyPassword } from '@/lib/password'
import { signToken } from '@/lib/auth'
import { toPublicUser } from '@/lib/types'
import { corsJson, corsError, handlePreflight } from '@/lib/cors'

export async function OPTIONS() {
  return handlePreflight()
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  if (!body?.username || !body?.password) {
    return corsError('Username and password are required', 400)
  }

  const { username, password } = body as { username: string; password: string }
  const user = await findUserByUsername(username)

  if (!user || !verifyPassword(password, user.passwordHash)) {
    return corsError('Invalid login information', 401)
  }

  const publicUser = toPublicUser(user)
  return corsJson({ user: publicUser, token: signToken(publicUser) })
}
