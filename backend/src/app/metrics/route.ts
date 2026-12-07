import { renderMetrics } from '@/lib/metrics'

/** Prometheus scrape endpoint (diagram: Prometheus → Grafana). */
export async function GET() {
  const body = await renderMetrics()
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}
