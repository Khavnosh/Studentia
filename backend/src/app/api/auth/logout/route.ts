import { corsJson, handlePreflight } from '@/lib/cors'
import { getTokenFromRequest } from '@/lib/auth'
import { isSupabaseAuthConfigured, supabaseSignOut } from '@/lib/supabaseAuth'
import { authEventsTotal, instrument } from '@/lib/metrics'

export async function OPTIONS() {
  return handlePreflight()
}

export const POST = instrument('/api/auth/logout', 'POST', async (req: Request) => {
  // App JWT is stateless — the client discards it.
  // If a Supabase session token was passed (x-supabase-token), revoke it too.
  if (isSupabaseAuthConfigured()) {
    const supaToken = req.headers.get('x-supabase-token')
    if (supaToken) await supabaseSignOut(supaToken)
  }

  getTokenFromRequest(req)
  authEventsTotal.inc({ event: 'logout', result: 'ok' })
  return corsJson({ ok: true })
})
