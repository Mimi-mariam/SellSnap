import { type NextRequest } from 'next/server'

const store = new Map<string, { count: number; resetAt: number }>()

type RateLimitConfig = {
  maxRequests: number
  windowMs: number
}

const DEFAULTS = {
  orders: { maxRequests: 10, windowMs: 60_000 },
  verify: { maxRequests: 30, windowMs: 60_000 },
  webhook: { maxRequests: 60, windowMs: 60_000 },
}

function getKey(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for')
  const ip = forwarded?.split(',')[0]?.trim() || '127.0.0.1'
  return ip
}

export async function rateLimit(req: NextRequest, config: RateLimitConfig) {
  const key = getKey(req)
  const now = Date.now()
  const entry = store.get(key)

  if (!entry || now > entry.resetAt) {
    store.set(key, { count: 1, resetAt: now + config.windowMs })
    return { allowed: true, remaining: config.maxRequests - 1 }
  }

  if (entry.count >= config.maxRequests) {
    return { allowed: false, remaining: 0 }
  }

  entry.count++
  return { allowed: true, remaining: config.maxRequests - entry.count }
}

export { DEFAULTS }
