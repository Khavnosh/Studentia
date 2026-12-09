import { Registry, Counter, Histogram, Gauge, collectDefaultMetrics } from '@prometheus-io/client'
import { pushTimeseries } from 'prometheus-remote-write'
import { after } from 'next/server'

/** App metrics registry — used for local Prometheus scrape and Grafana Cloud push. */
const registry = new Registry()
collectDefaultMetrics({ register: registry })

export const httpRequestsTotal = new Counter({
  name: 'studentia_http_requests_total',
  help: 'HTTP API requests by route, method, and status',
  labelNames: ['route', 'method', 'status'] as const,
  registers: [registry],
})

export const httpRequestDuration = new Histogram({
  name: 'studentia_http_request_duration_seconds',
  help: 'HTTP API request duration in seconds',
  labelNames: ['route', 'method'] as const,
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [registry],
})

export const authEventsTotal = new Counter({
  name: 'studentia_auth_events_total',
  help: 'Auth events (register, login, logout)',
  labelNames: ['event', 'result'] as const,
  registers: [registry],
})

export const notesEventsTotal = new Counter({
  name: 'studentia_notes_events_total',
  help: 'Note lifecycle events',
  labelNames: ['event'] as const,
  registers: [registry],
})

export const chatRequestsTotal = new Counter({
  name: 'studentia_chat_requests_total',
  help: 'Chat / RAG requests by source (groq|gemini|simulated)',
  labelNames: ['source'] as const,
  registers: [registry],
})

export const chatRetrievedNotes = new Histogram({
  name: 'studentia_chat_retrieved_notes',
  help: 'Number of notes retrieved per chat request',
  buckets: [0, 1, 2, 3, 5, 10],
  registers: [registry],
})

export const buildInfo = new Gauge({
  name: 'studentia_build_info',
  help: 'Static build / app info',
  labelNames: ['app', 'runtime'] as const,
  registers: [registry],
})

buildInfo.set({ app: 'studentia-backend', runtime: process.version }, 1)

/** Prometheus text exposition for GET /metrics (local Docker scrape). */
export async function renderMetrics(): Promise<string> {
  return registry.metrics()
}

// --- Grafana Cloud push (remote_write) ---

function grafanaCloudConfig() {
  const url = process.env.GRAFANA_CLOUD_URL
  const user = process.env.GRAFANA_CLOUD_USER_ID
  const apiKey = process.env.GRAFANA_CLOUD_API_KEY
  if (!url || !user || !apiKey) return null
  return { url, user, apiKey }
}

/**
 * Push the current registry state to Grafana Cloud via Prometheus remote_write.
 * Fire-and-forget — never blocks or throws to the caller.
 */
export async function pushToGrafanaCloud(): Promise<void> {
  const cfg = grafanaCloudConfig()
  if (!cfg) return

  try {
    const json = await registry.getMetricsAsJSON()
    const timeseries: Array<{
      labels: { [key: string]: string; __name__: string }
      samples: Array<{ value: number; timestamp: number }>
    }> = []

    for (const metric of json) {
      for (const v of metric.values) {
        const name = (v as { metricName?: string }).metricName ?? metric.name
        const labels: { [key: string]: string; __name__: string } = { __name__: name }
        for (const [k, val] of Object.entries(v.labels ?? {})) {
          labels[k] = String(val)
        }
        timeseries.push({
          labels,
          samples: [{ value: v.value, timestamp: Date.now() }],
        })
      }
    }

    await pushTimeseries(timeseries, {
      url: cfg.url,
      auth: { username: cfg.user, password: cfg.apiKey },
      fetch: fetch as unknown as (url: string, init?: unknown) => Promise<{ status: number; statusText: string; text(): Promise<string> }>,
    })
  } catch {
    // Never break the request because metrics push failed.
  }
}

// --- Instrumentation wrapper ---

/** Wrap a Next.js route handler and record HTTP metrics. */
export function instrument(
  route: string,
  method: string,
  handler: (req: Request, ctx?: unknown) => Promise<Response>,
) {
  return async (req: Request, ctx?: unknown): Promise<Response> => {
    const end = httpRequestDuration.startTimer({ route, method })
    let status = 500
    try {
      const res = await handler(req, ctx)
      status = res.status
      return res
    } finally {
      end()
      httpRequestsTotal.inc({ route, method, status: String(status) })
      // after() keeps the serverless function alive past the response so the
      // push actually completes; a bare fire-and-forget gets frozen on Vercel.
      after(() => pushToGrafanaCloud())
    }
  }
}
