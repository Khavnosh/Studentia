import { corsJson, handlePreflight } from '@/lib/cors'

export async function OPTIONS() {
  return handlePreflight()
}

export async function POST() {
  // JWT is stateless — the client discards the token.
  // When Supabase Auth is added, revoke the session here.
  return corsJson({ ok: true })
}
