import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  checkLayeredRateLimit,
  RateLimiterDO,
  type DurableObjectStorageLike,
} from './rateLimit'

function createPersistentStorageDouble(): {
  storage: DurableObjectStorageLike
  backingMap: Map<string, unknown>
} {
  const backingMap = new Map<string, unknown>()
  const storage: DurableObjectStorageLike = {
    async get<T>(key: string) {
      return backingMap.get(key) as T | undefined
    },
    async put<T>(key: string, value: T) {
      backingMap.set(key, value)
    },
    async delete(key: string) {
      return backingMap.delete(key)
    },
    async list<T>() {
      return new Map(backingMap) as Map<string, T>
    },
    setAlarm: vi.fn().mockResolvedValue(undefined),
  }
  return { storage, backingMap }
}

async function checkDO(doInstance: RateLimiterDO, key: string, limit: number) {
  const res = await doInstance.fetch(
    new Request('https://rate-limiter.internal/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, limit }),
    })
  )
  return { status: res.status, body: (await res.json()) as { allowed: boolean; retryAfterSeconds: number } }
}

describe('RateLimiterDO (persistent ctx.storage)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-12T00:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('allows first request, requests within limit, and blocks when exceeding limit', async () => {
    const { storage } = createPersistentStorageDouble()
    const doInstance = new RateLimiterDO({ storage })

    expect((await checkDO(doInstance, 'rl:key:1', 2)).body.allowed).toBe(true)
    expect((await checkDO(doInstance, 'rl:key:1', 2)).body.allowed).toBe(true)
    const third = await checkDO(doInstance, 'rl:key:1', 2)
    expect(third.body.allowed).toBe(false)
    expect(third.body.retryAfterSeconds).toBe(60)
  })

  it('resets window after 60 seconds and cleans up expired keys on alarm()', async () => {
    const { storage, backingMap } = createPersistentStorageDouble()
    const doInstance = new RateLimiterDO({ storage })

    expect((await checkDO(doInstance, 'rl:key:1', 1)).body.allowed).toBe(true)
    expect((await checkDO(doInstance, 'rl:key:1', 1)).body.allowed).toBe(false)

    vi.advanceTimersByTime(60_001)
    await doInstance.alarm()
    expect(backingMap.size).toBe(0)

    expect((await checkDO(doInstance, 'rl:key:1', 1)).body.allowed).toBe(true)
  })

  it('persists counters across RateLimiterDO instance recreation', async () => {
    const { storage } = createPersistentStorageDouble()
    const firstInstance = new RateLimiterDO({ storage })

    expect((await checkDO(firstInstance, 'rl:key:1', 2)).body.allowed).toBe(true)

    // Simulate eviction / restart with same persistent storage
    const recreatedInstance = new RateLimiterDO({ storage })
    expect((await checkDO(recreatedInstance, 'rl:key:1', 2)).body.allowed).toBe(true)
    expect((await checkDO(recreatedInstance, 'rl:key:1', 2)).body.allowed).toBe(false)
  })

  it('keeps independent counters for different clients', async () => {
    const { storage } = createPersistentStorageDouble()
    const doInstance = new RateLimiterDO({ storage })

    expect((await checkDO(doInstance, 'rl:key:A', 1)).body.allowed).toBe(true)
    expect((await checkDO(doInstance, 'rl:key:A', 1)).body.allowed).toBe(false)
    expect((await checkDO(doInstance, 'rl:key:B', 1)).body.allowed).toBe(true)
  })

  it('returns 500 on storage read/write failure and fails closed (unavailable: true) in production', async () => {
    const failingReadStorage: DurableObjectStorageLike = {
      get: vi.fn().mockRejectedValue(new Error('storage read failed')),
      put: vi.fn(),
    }
    const readFailDO = new RateLimiterDO({ storage: failingReadStorage })
    const readRes = await checkDO(readFailDO, 'rl:key:1', 10)
    expect(readRes.status).toBe(500)

    const failingWriteStorage: DurableObjectStorageLike = {
      get: vi.fn().mockResolvedValue(undefined),
      put: vi.fn().mockRejectedValue(new Error('storage write failed')),
    }
    const writeFailDO = new RateLimiterDO({ storage: failingWriteStorage })
    const writeRes = await checkDO(writeFailDO, 'rl:key:1', 10)
    expect(writeRes.status).toBe(500)

    const strictMissing = await checkLayeredRateLimit(undefined, {
      apiKeyId: 'k1',
      workspaceId: 'ws1',
      ip: '1.2.3.4',
      enforceStrict: true,
    })
    expect(strictMissing.allowed).toBe(false)
    expect(strictMissing.unavailable).toBe(true)
  })

  it('enforces limit under simultaneous requests and preserves active windows during alarm()', async () => {
    const { storage, backingMap } = createPersistentStorageDouble()
    const doInstance = new RateLimiterDO({ storage })

    // Fire 5 simultaneous requests with limit = 3
    const results = await Promise.all([
      checkDO(doInstance, 'rl:key:burst', 3),
      checkDO(doInstance, 'rl:key:burst', 3),
      checkDO(doInstance, 'rl:key:burst', 3),
      checkDO(doInstance, 'rl:key:burst', 3),
      checkDO(doInstance, 'rl:key:burst', 3),
    ])

    const allowedCount = results.filter((r) => r.body.allowed).length
    const blockedCount = results.filter((r) => !r.body.allowed).length
    expect(allowedCount).toBe(3)
    expect(blockedCount).toBe(2)

    // alarm() while window is still active must NOT delete the active counter
    await doInstance.alarm()
    expect(backingMap.has('rl:key:burst')).toBe(true)
  })
})
