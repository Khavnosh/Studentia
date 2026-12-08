import { findUserById } from '@/lib/db'
import { getTokenFromRequest } from '@/lib/auth'
import { toPublicUser } from '@/lib/types'
import { corsJson, corsError, handlePreflight } from '@/lib/cors'
import { instrument } from '@/lib/metrics'

export async function OPTIONS() {
  return handlePreflight()
}

export const GET = instrument('/api/auth/me', 'GET', async (req: Request) => {
  const payload = getTokenFromRequest(req)
  if (!payload) return corsError('Unauthorized', 401)

  const user = await findUserById(payload.sub)
  if (!user) return corsError('User not found', 404)

  return corsJson(toPublicUser(user))
})
