import { Registry, Counter, Histogram, Gauge, collectDefaultMetrics } from '@prometheus-io/client'

/** App metrics for Prometheus scrape at GET /metrics. */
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
  help: 'Chat / RAG requests by source (gemini|simulated)',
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

export async function renderMetrics(): Promise<string> {
  return registry.metrics()
}

/** Time an API handler and record HTTP metrics. */
export async function withMetrics<T>(
  route: string,
  method: string,
  fn: () => Promise<T>,
): Promise<{ result: T; status: number }> {
  const end = httpRequestDuration.startTimer({ route, method })
  let status = 200
  try {
    const result = await fn()
    return { result, status }
  } catch (err) {
    status = 500
    throw err
  } finally {
    end()
    httpRequestsTotal.inc({ route, method, status: String(status) })
  }
}
