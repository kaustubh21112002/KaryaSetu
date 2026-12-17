export interface RateLimiterNamespace {
  idFromName(name: string): unknown
  get(id: unknown): {
    fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>
  }
}

export interface DurableObjectStorageLike {
  get<T = unknown>(key: string): Promise<T | undefined>
  put<T = unknown>(key: string, value: T): Promise<void>
  delete?(key: string): Promise<boolean>
  list?<T = unknown>(): Promise<Map<string, T>>
  setAlarm?(scheduledTime: number): Promise<void>
}

export interface DurableObjectStateLike {
  storage: DurableObjectStorageLike
}

export interface RateLimitResult {
  allowed: boolean
  retryAfterSeconds: number
  unavailable?: boolean
}

interface BucketRecord {
  count: number
  expiresAt: number
}

const WINDOW_SECONDS = 60

function createFallbackStorage(): DurableObjectStorageLike {
  const map = new Map<string, unknown>()
  return {
    async get<T>(key: string) {
      return map.get(key) as T | undefined
    },
    async put<T>(key: string, value: T) {
      map.set(key, value)
    },
    async delete(key: string) {
      return map.delete(key)
    },
    async list<T>() {
      return new Map(map) as Map<string, T>
    },
  }
}

/**
 * Single-threaded Cloudflare Durable Object for atomic, persistent per-bucket rate limiting.
 */
export class RateLimiterDO {
  private storage: DurableObjectStorageLike
  private queue: Promise<void> = Promise.resolve()

  constructor(ctx?: DurableObjectStateLike) {
    this.storage = ctx?.storage ?? createFallbackStorage()
  }

  private serialize<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.queue.then(fn, fn)
    this.queue = next.then(
      () => undefined,
      () => undefined
    )
    return next
  }

  async fetch(request: Request): Promise<Response> {
    return this.serialize(async () => {
      try {
        const url = new URL(request.url)
        if (url.pathname === '/ticket/set') {
          const { ticket, hashedToken, phone, expiresAt } = (await request.json()) as {
            ticket: string
            hashedToken: string
            phone: string
            expiresAt: number
          }
          await this.storage.put(`ticket:${ticket}`, { hashedToken, phone, expiresAt })
          return Response.json({ ok: true })
        }

        if (url.pathname === '/ticket/consume') {
          const { ticket } = (await request.json()) as { ticket: string }
          const record = await this.storage.get<{
            hashedToken: string
            phone: string
            expiresAt: number
          }>(`ticket:${ticket}`)
          await this.storage.delete(`ticket:${ticket}`)
          if (!record || record.expiresAt <= Date.now()) {
            return Response.json({ valid: false })
          }
          return Response.json({
            valid: true,
            hashedToken: record.hashedToken,
            phone: record.phone,
          })
        }

        const { key, limit } = (await request.json()) as { key: string; limit: number }
        const now = Date.now()
        const existing = await this.storage.get<BucketRecord>(key)

        if (!existing || existing.expiresAt <= now) {
          const expiresAt = now + WINDOW_SECONDS * 1000
          await this.storage.put<BucketRecord>(key, { count: 1, expiresAt })
          if (this.storage.setAlarm) {
            await this.storage.setAlarm(expiresAt)
          }
          return Response.json({ allowed: true, retryAfterSeconds: 0 })
        }

        if (existing.count >= limit) {
          const retryAfterSeconds = Math.max(1, Math.ceil((existing.expiresAt - now) / 1000))
          return Response.json({ allowed: false, retryAfterSeconds })
        }

        await this.storage.put<BucketRecord>(key, {
          count: existing.count + 1,
          expiresAt: existing.expiresAt,
        })
        return Response.json({ allowed: true, retryAfterSeconds: 0 })
      } catch {
        return Response.json({ error: 'RATE_LIMIT_STORAGE_ERROR' }, { status: 500 })
      }
    })
  }

  async alarm(): Promise<void> {
    return this.serialize(async () => {
      if (!this.storage.list || !this.storage.delete) return
      const now = Date.now()
      const entries = await this.storage.list<BucketRecord>()
      for (const [key, record] of entries.entries()) {
        if (record.expiresAt <= now) {
          await this.storage.delete(key)
        }
      }
    })
  }
}

export async function checkLayeredRateLimit(
  namespace: RateLimiterNamespace | undefined,
  params: { apiKeyId: string; workspaceId: string; ip: string; enforceStrict?: boolean }
): Promise<RateLimitResult> {
  if (!namespace) {
    if (params.enforceStrict) {
      return { allowed: false, retryAfterSeconds: WINDOW_SECONDS, unavailable: true }
    }
    return { allowed: true, retryAfterSeconds: 0 }
  }

  const checks: Array<[string, number]> = [
    [`rl:key:${params.apiKeyId}`, 120],
    [`rl:ws:${params.workspaceId}`, 600],
    [`rl:ip:${params.ip}`, 240],
    ['rl:global', 5000],
  ]

  try {
    for (const [key, limit] of checks) {
      const id = namespace.idFromName(key)
      const stub = namespace.get(id)
      const res = await stub.fetch('https://rate-limiter.internal/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, limit }),
      })
      if (!res.ok) {
        return { allowed: false, retryAfterSeconds: WINDOW_SECONDS, unavailable: true }
      }
      const data = (await res.json()) as { allowed: boolean; retryAfterSeconds: number }
      if (!data.allowed) {
        return { allowed: false, retryAfterSeconds: data.retryAfterSeconds }
      }
    }
    return { allowed: true, retryAfterSeconds: 0 }
  } catch {
    return { allowed: false, retryAfterSeconds: WINDOW_SECONDS, unavailable: true }
  }
}
