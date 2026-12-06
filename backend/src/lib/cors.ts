import { NextResponse } from 'next/server'

const ALLOWED_ORIGIN = process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173'

export function corsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Credentials': 'true',
  }
}

export function corsJson<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: corsHeaders() })
}

export function corsError(message: string, status: number): NextResponse {
  return NextResponse.json({ message }, { status, headers: corsHeaders() })
}

export function handlePreflight(): NextResponse {
  return new NextResponse(null, { status: 204, headers: corsHeaders() })
}
