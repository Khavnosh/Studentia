import { findUserByUsername, findUserByEmail, findUserById, createUser } from '@/lib/db'
import { verifyPassword } from '@/lib/password'
import { signToken } from '@/lib/auth'
import { toPublicUser, type User } from '@/lib/types'
import { corsJson, corsError, handlePreflight } from '@/lib/cors'
import {
  isSupabaseAuthConfigured,
  mapAuthError,
  supabaseSignIn,
} from '@/lib/supabaseAuth'
import { authEventsTotal, instrument } from '@/lib/metrics'

export async function OPTIONS() {
  return handlePreflight()
}

export const POST = instrument('/api/auth/login', 'POST', async (req: Request) => {
  const body = await req.json().catch(() => null)
  if (!body?.username || !body?.password) {
    return corsError('Username and password are required', 400)
  }

  const { username, password } = body as { username: string; password: string }

  // ── Supabase Auth ───────────────────────────────────────────────
  if (isSupabaseAuthConfigured()) {
    // Username is an app concept; GoTrue signs in with email.
    const profile =
      (await findUserByUsername(username)) ?? (await findUserByEmail(username))
    const email = profile?.email ?? (username.includes('@') ? username : null)
    if (!email) {
      authEventsTotal.inc({ event: 'login', result: 'invalid' })
      return corsError('Invalid login information', 401)
    }

    try {
      const auth = await supabaseSignIn({ email, password })
      let user = await findUserById(auth.user.id)
      if (!user) {
        // First login after enabling Supabase Auth — create the profile row.
        user = await createUser({
          id: auth.user.id,
          username: profile?.username ?? username,
          email,
          passwordHash: '',
          createdAt: auth.user.created_at ?? new Date().toISOString(),
        })
      }
      const publicUser = toPublicUser(user)
      authEventsTotal.inc({ event: 'login', result: 'ok' })
      return corsJson({ user: publicUser, token: signToken(publicUser) })
    } catch (err) {
      const mapped = mapAuthError(err, 'login')
      authEventsTotal.inc({ event: 'login', result: 'invalid' })
      return corsError(mapped.message, mapped.status)
    }
  }

  // ── Local fallback ──────────────────────────────────────────────
  const user = await findUserByUsername(username)
  if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
    authEventsTotal.inc({ event: 'login', result: 'invalid' })
    return corsError('Invalid login information', 401)
  }

  const publicUser = toPublicUser(user)
  authEventsTotal.inc({ event: 'login', result: 'ok' })
  return corsJson({ user: publicUser, token: signToken(publicUser) })
})
