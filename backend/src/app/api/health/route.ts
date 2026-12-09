import { isSupabaseConfigured, supabaseGet } from '@/lib/supabase'
import { isGeminiConfigured } from '@/lib/gemini'
import { isGroqConfigured } from '@/lib/groq'

/**
 * Liveness/readiness probe for deploy platforms and uptime monitors.
 * Public (no auth) and not wrapped in `instrument()` so polling does not
 * skew HTTP request metrics.
 */
export async function GET() {
  let database: { status: 'ok' | 'error'; mode: 'supabase' | 'memory'; detail?: string }

  if (isSupabaseConfigured()) {
    try {
      await supabaseGet('/users', '?select=id&limit=1')
      database = { status: 'ok', mode: 'supabase' }
    } catch (err) {
      database = {
        status: 'error',
        mode: 'supabase',
        detail: err instanceof Error ? err.message : 'unknown error',
      }
    }
  } else {
    database = { status: 'ok', mode: 'memory' }
  }

  const ok = database.status === 'ok'

  return new Response(
    JSON.stringify({
      status: ok ? 'ok' : 'degraded',
      uptime: process.uptime(),
      database,
      embedding: isGeminiConfigured() ? 'gemini' : 'simulated',
      generation: isGroqConfigured() ? 'groq' : isGeminiConfigured() ? 'gemini' : 'simulated',
    }),
    {
      status: ok ? 200 : 503,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    },
  )
}
