/**
 * Minimal Supabase REST client (no SDK) — same style as gemini.ts.
 *
 * Env:
 *   SUPABASE_URL                 e.g. https://xyz.supabase.co
 *   SUPABASE_SERVICE_ROLE_KEY    backend-only service role key
 *
 * When either is missing, callers fall back to the in-memory store so the
 * app still runs standalone.
 */

const REST_BASE = '/rest/v1'

export interface SupabaseConfig {
  url: string
  serviceRoleKey: string
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceRoleKey) return null
  return { url: url.replace(/\/$/, ''), serviceRoleKey }
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null
}

function headers(config: SupabaseConfig, extra?: HeadersInit): Headers {
  const h = new Headers(extra)
  h.set('apikey', config.serviceRoleKey)
  h.set('Authorization', `Bearer ${config.serviceRoleKey}`)
  if (!h.has('Content-Type')) h.set('Content-Type', 'application/json')
  return h
}

async function rest<T>(
  path: string,
  init: RequestInit & { search?: string } = {},
): Promise<T> {
  const config = getSupabaseConfig()
  if (!config) throw new Error('Supabase is not configured')

  const { search, ...restInit } = init
  const url = `${config.url}${REST_BASE}${path}${search ?? ''}`
  const res = await fetch(url, {
    ...restInit,
    headers: headers(config, restInit.headers),
  })

  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`Supabase ${init.method ?? 'GET'} ${path} failed (${res.status}): ${detail.slice(0, 200)}`)
  }

  if (res.status === 204) return undefined as T
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export function supabaseGet<T>(path: string, search?: string): Promise<T> {
  return rest<T>(path, { method: 'GET', search })
}

export function supabasePost<T>(
  path: string,
  body: unknown,
  options: { prefer?: string } = {},
): Promise<T> {
  return rest<T>(path, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: options.prefer ? { Prefer: options.prefer } : undefined,
  })
}

export function supabasePatch<T>(
  path: string,
  body: unknown,
  search?: string,
  options: { prefer?: string } = {},
): Promise<T> {
  return rest<T>(path, {
    method: 'PATCH',
    body: JSON.stringify(body),
    search,
    headers: options.prefer ? { Prefer: options.prefer } : undefined,
  })
}

export function supabaseDelete(path: string, search?: string): Promise<void> {
  return rest<void>(path, { method: 'DELETE', search })
}

/** Call a Postgres function exposed as PostgREST RPC. */
export function supabaseRpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  return supabasePost<T>(`/rpc/${fn}`, args)
}
