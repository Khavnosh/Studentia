import { findUserByUsername, findUserByEmail, createUser } from '@/lib/db'
import { hashPassword } from '@/lib/password'
import { signToken } from '@/lib/auth'
import { toPublicUser, type User } from '@/lib/types'
import { corsJson, corsError, handlePreflight } from '@/lib/cors'
import {
  isSupabaseAuthConfigured,
  mapAuthError,
  supabaseSignUp,
} from '@/lib/supabaseAuth'
import { authEventsTotal, instrument } from '@/lib/metrics'

export async function OPTIONS() {
  return handlePreflight()
}

export const POST = instrument('/api/auth/register', 'POST', async (req: Request) => {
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
    authEventsTotal.inc({ event: 'register', result: 'conflict' })
    return corsError('Username already taken', 409)
  }
  if (await findUserByEmail(email)) {
    authEventsTotal.inc({ event: 'register', result: 'conflict' })
    return corsError('An account with that email already exists', 409)
  }

  // ── Supabase Auth (diagram: Supabase Auth → PostgreSQL) ─────────
  if (isSupabaseAuthConfigured()) {
    try {
      const authUser = await supabaseSignUp({ email, password, username })
      const user: User = {
        id: authUser.id,
        username,
        email,
        // Password lives in Supabase Auth only; hash kept empty for local tooling.
        passwordHash: '',
        createdAt: authUser.created_at ?? new Date().toISOString(),
      }
      await createUser(user)
      const publicUser = toPublicUser(user)
      authEventsTotal.inc({ event: 'register', result: 'ok' })
      return corsJson({ user: publicUser, token: signToken(publicUser) }, 201)
    } catch (err) {
      const mapped = mapAuthError(err, 'signup')
      authEventsTotal.inc({ event: 'register', result: 'error' })
      return corsError(mapped.message, mapped.status)
    }
  }

  // ── Local fallback (no Supabase) ────────────────────────────────
  const user: User = {
    id: crypto.randomUUID(),
    username,
    email,
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString(),
  }
  await createUser(user)

  const publicUser = toPublicUser(user)
  authEventsTotal.inc({ event: 'register', result: 'ok' })
  return corsJson({ user: publicUser, token: signToken(publicUser) }, 201)
})
