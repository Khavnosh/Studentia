/**
 * Supabase Auth (GoTrue) helpers.
 *
 * Uses the same SUPABASE_URL + key as supabase.ts. When configured,
 * register/login use Supabase for password storage and account identity;
 * the app still issues its own JWT for API sessions (simple, offline-friendly).
 */

const AUTH_BASE = '/auth/v1'

export interface SupabaseAuthUser {
  id: string
  email: string
  user_metadata?: Record<string, unknown>
  created_at?: string
}

interface GoTrueError {
  error?: string
  error_description?: string
  message?: string
  code?: string
}

function authHeaders(apiKey: string, extra?: HeadersInit): Headers {
  const h = new Headers(extra)
  h.set('apikey', apiKey)
  if (!h.has('Content-Type')) h.set('Content-Type', 'application/json')
  return h
}

function getAuthConfig(): { url: string; apiKey: string } | null {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_ANON_KEY
  if (!url || !key) return null
  return { url: url.replace(/\/$/, ''), apiKey: key }
}

export function isSupabaseAuthConfigured(): boolean {
  return getAuthConfig() !== null
}

async function authFetch<T>(
  path: string,
  init: RequestInit & { apiKey?: string } = {},
): Promise<T> {
  const config = getAuthConfig()
  if (!config) throw new Error('Supabase Auth is not configured')

  const { apiKey, ...rest } = init
  const res = await fetch(`${config.url}${AUTH_BASE}${path}`, {
    ...rest,
    headers: authHeaders(apiKey ?? config.apiKey, rest.headers),
  })

  const text = await res.text()
  let json: unknown = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = null
  }

  if (!res.ok) {
    const err = (json ?? {}) as GoTrueError
    const detail = err.error_description || err.message || err.error || text.slice(0, 200)
    const error = new Error(detail) as Error & { status?: number; code?: string }
    error.status = res.status
    error.code = err.code ?? err.error
    throw error
  }

  return json as T
}

/**
 * Create a confirmed user via the admin API and attach app metadata (username).
 * Returns the GoTrue user (id is the canonical user id).
 */
export async function supabaseSignUp(input: {
  email: string
  password: string
  username: string
}): Promise<SupabaseAuthUser> {
  const user = await authFetch<SupabaseAuthUser>('/admin/users', {
    method: 'POST',
    body: JSON.stringify({
      email: input.email,
      password: input.password,
      email_confirm: true,
      user_metadata: { username: input.username },
    }),
  })
  return user
}

/** Password grant. Returns access token + user. */
export async function supabaseSignIn(input: {
  email: string
  password: string
}): Promise<{ access_token: string; user: SupabaseAuthUser }> {
  return authFetch(`/token?grant_type=password`, {
    method: 'POST',
    body: JSON.stringify({ email: input.email, password: input.password }),
  })
}

/** Resolve user from a GoTrue access token. */
export async function supabaseGetUser(accessToken: string): Promise<SupabaseAuthUser | null> {
  try {
    return await authFetch<SupabaseAuthUser>('/user', {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
    })
  } catch {
    return null
  }
}

/** Best-effort session revoke. */
export async function supabaseSignOut(accessToken: string): Promise<void> {
  try {
    await authFetch('/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    })
  } catch {
    // ignore — client drops the token either way
  }
}

/** Map GoTrue failures to HTTP-ish messages used by routes. */
export function mapAuthError(err: unknown, action: 'signup' | 'login' = 'login'): {
  status: number
  message: string
} {
  const e = err as Error & { status?: number; code?: string }
  const status = e.status ?? 500
  const msg = e.message || 'Authentication failed'
  const invalidCreds = /invalid login credentials|invalid credentials/i.test(msg)
  const exists = /already|registered|exists/i.test(msg)

  if (action === 'signup') {
    if (exists) return { status: 409, message: 'An account with that email already exists' }
    if (status === 422) return { status: 400, message: msg }
    if (e.code === 'weak_password' || status === 400) return { status: 400, message: msg }
    return { status: status >= 400 && status < 500 ? status : 500, message: msg }
  }

  if (invalidCreds || status === 401) {
    return { status: 401, message: 'Invalid login information' }
  }
  if (status === 400 && /invalid/i.test(msg)) {
    return { status: 401, message: 'Invalid login information' }
  }
  return { status: status >= 400 && status < 500 ? status : 500, message: msg }
}
