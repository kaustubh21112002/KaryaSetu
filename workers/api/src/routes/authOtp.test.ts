import { describe, it, expect, vi } from 'vitest'
import { handleOtpCheck, handleOtpExchange, handleOtpStart, maskPhoneLast4, validateIndianE164Phone } from './authOtp'
import { RateLimiterDO } from '../rateLimit'
import type { WorkerEnv } from '../index'

function createMockRateLimiter(maxAllowed: number) {
  let count = 0
  const tickets = new Map<string, { hashedToken: string; phone: string; expiresAt: number }>()
  return {
    tickets,
    idFromName: (name: string) => name as unknown as DurableObjectId,
    get: () =>
      ({
        fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = new URL(typeof input === 'string' ? input : input.toString())
          if (url.pathname === '/ticket/set') {
            const body = JSON.parse(String(init?.body ?? '{}')) as {
              ticket: string
              hashedToken: string
              phone: string
              expiresAt: number
            }
            tickets.set(body.ticket, {
              hashedToken: body.hashedToken,
              phone: body.phone,
              expiresAt: body.expiresAt,
            })
            return new Response(JSON.stringify({ ok: true }), { status: 200 })
          }
          if (url.pathname === '/ticket/consume') {
            const body = JSON.parse(String(init?.body ?? '{}')) as { ticket: string }
            const record = tickets.get(body.ticket)
            tickets.delete(body.ticket)
            if (!record || record.expiresAt <= Date.now()) {
              return new Response(JSON.stringify({ valid: false }), { status: 200 })
            }
            return new Response(
              JSON.stringify({
                valid: true,
                hashedToken: record.hashedToken,
                phone: record.phone,
              }),
              { status: 200 }
            )
          }
          count += 1
          const allowed = count <= maxAllowed
          return new Response(JSON.stringify({ allowed, retryAfterSeconds: 600 }), {
            status: 200,
          })
        },
      }) as unknown as DurableObjectStub,
  }
}

describe('Phone OTP validation & Twilio Verify endpoints', () => {
  it('validates Indian E.164 phone numbers and masks to last 4 digits', () => {
    expect(validateIndianE164Phone('+919876543210')).toBe(true)
    expect(validateIndianE164Phone('+915876543210')).toBe(false)
    expect(validateIndianE164Phone('9876543210')).toBe(false)
    expect(maskPhoneLast4('+919876543210')).toBe('***3210')
  })

  it('rejects invalid phone numbers before calling Twilio', async () => {
    const fetchMock = vi.fn()
    const env: WorkerEnv = {
      TWILIO_ACCOUNT_SID: 'AC123',
      TWILIO_AUTH_TOKEN: 'tok',
      TWILIO_VERIFY_SERVICE_SID: 'VA123',
    }
    const req = new Request('https://api.test/v1/auth/otp/start', {
      method: 'POST',
      body: JSON.stringify({ phone: '+911234567890' }),
    })

    const res = await handleOtpStart(req, env, 'req-1', fetchMock as unknown as typeof fetch)
    expect(res.status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('enforces 3 OTP starts per phone per 10 minutes and calls Twilio when allowed', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 201 }))
    const env: WorkerEnv = {
      TWILIO_ACCOUNT_SID: 'AC123',
      TWILIO_AUTH_TOKEN: 'tok',
      TWILIO_VERIFY_SERVICE_SID: 'VA123',
      RATE_LIMITER: createMockRateLimiter(3) as unknown as WorkerEnv['RATE_LIMITER'],
    }

    for (let i = 0; i < 3; i++) {
      const req = new Request('https://api.test/v1/auth/otp/start', {
        method: 'POST',
        body: JSON.stringify({ phone: '+919876543210' }),
      })
      const res = await handleOtpStart(req, env, `req-${i}`, fetchMock as unknown as typeof fetch)
      expect(res.status).toBe(200)
    }

    const blockedReq = new Request('https://api.test/v1/auth/otp/start', {
      method: 'POST',
      body: JSON.stringify({ phone: '+919876543210' }),
    })
    const blockedRes = await handleOtpStart(blockedReq, env, 'req-4', fetchMock as unknown as typeof fetch)
    expect(blockedRes.status).toBe(429)
  })

  it('check returns no session material on a rejected code', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ status: 'pending' }), { status: 200 }))
    const env: WorkerEnv = {
      TWILIO_ACCOUNT_SID: 'AC123',
      TWILIO_AUTH_TOKEN: 'tok',
      TWILIO_VERIFY_SERVICE_SID: 'VA123',
      SUPABASE_URL: 'https://proj.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'srv-key',
      RATE_LIMITER: createMockRateLimiter(5) as unknown as WorkerEnv['RATE_LIMITER'],
    }

    const req = new Request('https://api.test/v1/auth/otp/check', {
      method: 'POST',
      body: JSON.stringify({ phone: '+919876543210', code: '000000' }),
    })
    const res = await handleOtpCheck(
      req,
      env,
      vi.fn(),
      'req-reject',
      fetchMock as unknown as typeof fetch
    )
    expect(res.status).toBe(401)
    const raw = await res.text()
    expect(raw).not.toContain('ticket')
    expect(raw).not.toContain('access_token')
  })

  it('check never returns hashed_token and exchange returns access_token/refresh_token once', async () => {
    const limiter = createMockRateLimiter(5)
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ status: 'approved' }), { status: 200 }))
    const mockClientFactory = vi.fn().mockReturnValue({
      auth: {
        admin: {
          generateLink: vi.fn().mockResolvedValue({
            data: { properties: { hashed_token: 'secret-hashed-token-123' } },
            error: null,
          }),
        },
        verifyOtp: vi.fn().mockResolvedValue({
          data: { session: { access_token: 'acc-123', refresh_token: 'ref-123' } },
          error: null,
        }),
      },
    })
    const env: WorkerEnv = {
      TWILIO_ACCOUNT_SID: 'AC123',
      TWILIO_AUTH_TOKEN: 'secret-twilio-token',
      TWILIO_VERIFY_SERVICE_SID: 'VA123',
      SUPABASE_URL: 'https://proj.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'secret-service-role-key',
      RATE_LIMITER: limiter as unknown as WorkerEnv['RATE_LIMITER'],
    }

    const checkReq = new Request('https://api.test/v1/auth/otp/check', {
      method: 'POST',
      body: JSON.stringify({ phone: '+919876543210', code: '123456' }),
    })
    const checkRes = await handleOtpCheck(
      checkReq,
      env,
      mockClientFactory,
      'req-check',
      fetchMock as unknown as typeof fetch
    )
    expect(checkRes.status).toBe(200)
    const checkRaw = await checkRes.text()
    expect(checkRaw).not.toContain('secret-hashed-token-123')
    expect(checkRaw).not.toContain('hashed_token')
    expect(checkRaw).not.toContain('secret-twilio-token')
    expect(checkRaw).not.toContain('secret-service-role-key')

    const { data } = JSON.parse(checkRaw) as { data: { ticket: string } }
    expect(data.ticket).toMatch(/^[a-f0-9]{64}$/)

    const exReq1 = new Request('https://api.test/v1/auth/otp/exchange', {
      method: 'POST',
      body: JSON.stringify({ ticket: data.ticket, phone: '+919876543210' }),
    })
    const exRes1 = await handleOtpExchange(exReq1, env, mockClientFactory, 'req-ex-1')
    expect(exRes1.status).toBe(200)
    const exRaw1 = await exRes1.text()
    expect(exRaw1).not.toContain('hashed_token')
    const exJson1 = JSON.parse(exRaw1) as { data: { access_token: string; refresh_token: string } }
    expect(exJson1.data.access_token).toBe('acc-123')
    expect(exJson1.data.refresh_token).toBe('ref-123')

    // Reused ticket must be rejected
    const exReq2 = new Request('https://api.test/v1/auth/otp/exchange', {
      method: 'POST',
      body: JSON.stringify({ ticket: data.ticket, phone: '+919876543210' }),
    })
    const exRes2 = await handleOtpExchange(exReq2, env, mockClientFactory, 'req-ex-2')
    expect(exRes2.status).toBe(401)
  })

  it('exchange rejects an expired ticket', async () => {
    const limiter = createMockRateLimiter(5)
    const expiredTicket = 'a'.repeat(64)
    limiter.tickets.set(expiredTicket, {
      hashedToken: 'tok-expired',
      phone: '+919876543210',
      expiresAt: Date.now() - 1000,
    })
    const env: WorkerEnv = {
      SUPABASE_URL: 'https://proj.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'srv-key',
      RATE_LIMITER: limiter as unknown as WorkerEnv['RATE_LIMITER'],
    }
    const req = new Request('https://api.test/v1/auth/otp/exchange', {
      method: 'POST',
      body: JSON.stringify({ ticket: expiredTicket, phone: '+919876543210' }),
    })
    const res = await handleOtpExchange(req, env, vi.fn(), 'req-exp')
    expect(res.status).toBe(401)
  })

  it('exchange rejects a valid ticket presented with a different phone', async () => {
    const limiter = createMockRateLimiter(5)
    const validTicket = 'b'.repeat(64)
    limiter.tickets.set(validTicket, {
      hashedToken: 'tok-valid',
      phone: '+919876543210',
      expiresAt: Date.now() + 60_000,
    })
    const env: WorkerEnv = {
      SUPABASE_URL: 'https://proj.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'srv-key',
      RATE_LIMITER: limiter as unknown as WorkerEnv['RATE_LIMITER'],
    }
    const req = new Request('https://api.test/v1/auth/otp/exchange', {
      method: 'POST',
      body: JSON.stringify({ ticket: validTicket, phone: '+919999999999' }),
    })
    const res = await handleOtpExchange(req, env, vi.fn(), 'req-mismatch')
    expect(res.status).toBe(401)
  })

  it('handles createUser already-exists error and retries generateLink', async () => {
    const limiter = createMockRateLimiter(5)
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ status: 'approved' }), { status: 200 }))
    const generateLink = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: { message: 'User not found' } })
      .mockResolvedValueOnce({
        data: { properties: { hashed_token: 'tok-retry' } },
        error: null,
      })
    const mockClientFactory = vi.fn().mockReturnValue({
      auth: {
        admin: {
          generateLink,
          createUser: vi.fn().mockResolvedValue({
            data: null,
            error: { message: 'User already registered' },
          }),
        },
      },
    })
    const env: WorkerEnv = {
      TWILIO_ACCOUNT_SID: 'AC123',
      TWILIO_AUTH_TOKEN: 'tok',
      TWILIO_VERIFY_SERVICE_SID: 'VA123',
      SUPABASE_URL: 'https://proj.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'srv-key',
      RATE_LIMITER: limiter as unknown as WorkerEnv['RATE_LIMITER'],
    }
    const req = new Request('https://api.test/v1/auth/otp/check', {
      method: 'POST',
      body: JSON.stringify({ phone: '+919876543210', code: '123456' }),
    })
    const res = await handleOtpCheck(
      req,
      env,
      mockClientFactory,
      'req-existing',
      fetchMock as unknown as typeof fetch
    )
    expect(res.status).toBe(200)
    expect(generateLink).toHaveBeenCalledTimes(2)
  })

  it('RateLimiterDO rejects a ticket older than 60 seconds using fake timers', async () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
      const store = new Map<string, unknown>()
      const state = {
        storage: {
          get: async <T,>(k: string) => store.get(k) as T | undefined,
          put: async (k: string, v: unknown) => {
            store.set(k, v)
          },
          delete: async (k: string) => store.delete(k),
        },
      } as unknown as DurableObjectState
      const limiter = new RateLimiterDO(state, {})
      const ticket = 'c'.repeat(64)
      await limiter.fetch(
        new Request('https://rate-limiter/ticket/set', {
          method: 'POST',
          body: JSON.stringify({
            ticket,
            hashedToken: 'tok-ttl',
            phone: '+919876543210',
            expiresAt: Date.now() + 60_000,
          }),
        })
      )

      vi.advanceTimersByTime(61_000)

      const consumeRes = await limiter.fetch(
        new Request('https://rate-limiter/ticket/consume', {
          method: 'POST',
          body: JSON.stringify({ ticket }),
        })
      )
      const json = (await consumeRes.json()) as { valid: boolean }
      expect(json.valid).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it('upserts phone_consents with server granted_at (ignoring client grantedAt) and writes profiles.phone', async () => {
    const limiter = createMockRateLimiter(5)
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ status: 'approved' }), { status: 200 }))
    const upsertMock = vi.fn().mockResolvedValue({ error: null })
    const updateEq = vi.fn().mockResolvedValue({ error: null })
    const fromMock = vi.fn((table: string) => {
      if (table === 'phone_consents') return { upsert: upsertMock }
      return { update: vi.fn().mockReturnValue({ eq: updateEq }) }
    })
    const mockClientFactory = vi.fn().mockReturnValue({
      auth: {
        admin: {
          generateLink: vi.fn().mockResolvedValue({
            data: { user: { id: 'user-1' }, properties: { hashed_token: 'tok-1' } },
            error: null,
          }),
        },
      },
      from: fromMock,
    })
    const env: WorkerEnv = {
      TWILIO_ACCOUNT_SID: 'AC123',
      TWILIO_AUTH_TOKEN: 'tok',
      TWILIO_VERIFY_SERVICE_SID: 'VA123',
      SUPABASE_URL: 'https://proj.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'srv-key',
      CONSENT_HASH_KEY: 'test-hmac-secret',
      RATE_LIMITER: limiter as unknown as WorkerEnv['RATE_LIMITER'],
    }
    const req = new Request('https://api.test/v1/auth/otp/check', {
      method: 'POST',
      body: JSON.stringify({
        phone: '+919876543210',
        code: '123456',
        consent: { granted: true, textVersion: 'v1', grantedAt: '1999-01-01T00:00:00.000Z' },
      }),
    })
    const res = await handleOtpCheck(req, env, mockClientFactory, 'req-c1', fetchMock as unknown as typeof fetch)
    expect(res.status).toBe(200)
    expect(upsertMock).toHaveBeenCalled()
    const upsertArg = upsertMock.mock.calls[0][0] as { granted_at: string; withdrawn_at: string | null }
    expect(upsertArg.granted_at).not.toBe('1999-01-01T00:00:00.000Z')
    expect(upsertArg.withdrawn_at).toBeNull()
    expect(fromMock).toHaveBeenCalledWith('profiles')
    expect(updateEq).toHaveBeenCalledWith('id', 'user-1')
  })

  it('records withdrawal without changing granted_at and sets profiles.phone to null', async () => {
    const limiter = createMockRateLimiter(5)
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ status: 'approved' }), { status: 200 }))
    const upsertMock = vi.fn().mockResolvedValue({ error: null })
    const profileUpdateMock = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) })
    const fromMock = vi.fn((table: string) => {
      if (table === 'phone_consents') return { upsert: upsertMock }
      return { update: profileUpdateMock }
    })
    const mockClientFactory = vi.fn().mockReturnValue({
      auth: {
        admin: {
          generateLink: vi.fn().mockResolvedValue({
            data: { user: { id: 'user-1' }, properties: { hashed_token: 'tok-1' } },
            error: null,
          }),
        },
      },
      from: fromMock,
    })
    const env: WorkerEnv = {
      TWILIO_ACCOUNT_SID: 'AC123',
      TWILIO_AUTH_TOKEN: 'tok',
      TWILIO_VERIFY_SERVICE_SID: 'VA123',
      SUPABASE_URL: 'https://proj.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'srv-key',
      CONSENT_HASH_KEY: 'test-hmac-secret',
      RATE_LIMITER: limiter as unknown as WorkerEnv['RATE_LIMITER'],
    }
    const req = new Request('https://api.test/v1/auth/otp/check', {
      method: 'POST',
      body: JSON.stringify({
        phone: '+919876543210',
        code: '123456',
        consent: { granted: false, textVersion: 'v1' },
      }),
    })
    const res = await handleOtpCheck(req, env, mockClientFactory, 'req-w1', fetchMock as unknown as typeof fetch)
    expect(res.status).toBe(200)
    const upsertArg = upsertMock.mock.calls[0][0] as { granted_at?: string; withdrawn_at: string | null }
    expect(upsertArg.granted_at).toBeUndefined()
    expect(upsertArg.withdrawn_at).toBeTruthy()
    expect(profileUpdateMock).toHaveBeenCalledWith({ phone: null })
  })

  it('returns 500 CONSENT_WRITE_FAILED and skips profile update when upsert errors', async () => {
    const limiter = createMockRateLimiter(5)
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ status: 'approved' }), { status: 200 }))
    const upsertMock = vi.fn().mockResolvedValue({ error: { message: 'db error' } })
    const profileUpdateMock = vi.fn()
    const fromMock = vi.fn((table: string) => {
      if (table === 'phone_consents') return { upsert: upsertMock }
      return { update: profileUpdateMock }
    })
    const mockClientFactory = vi.fn().mockReturnValue({
      auth: {
        admin: {
          generateLink: vi.fn().mockResolvedValue({
            data: { user: { id: 'user-1' }, properties: { hashed_token: 'tok-1' } },
            error: null,
          }),
        },
      },
      from: fromMock,
    })
    const env: WorkerEnv = {
      TWILIO_ACCOUNT_SID: 'AC123',
      TWILIO_AUTH_TOKEN: 'tok',
      TWILIO_VERIFY_SERVICE_SID: 'VA123',
      SUPABASE_URL: 'https://proj.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'srv-key',
      CONSENT_HASH_KEY: 'test-hmac-secret',
      RATE_LIMITER: limiter as unknown as WorkerEnv['RATE_LIMITER'],
    }
    const req = new Request('https://api.test/v1/auth/otp/check', {
      method: 'POST',
      body: JSON.stringify({
        phone: '+919876543210',
        code: '123456',
        consent: { granted: true, textVersion: 'v1' },
      }),
    })
    const res = await handleOtpCheck(req, env, mockClientFactory, 'req-err', fetchMock as unknown as typeof fetch)
    expect(res.status).toBe(500)
    const json = (await res.json()) as { error?: { code?: string } }
    expect(json.error?.code).toBe('CONSENT_WRITE_FAILED')
    expect(profileUpdateMock).not.toHaveBeenCalled()
  })

  it('does not write phone to profiles or phone_consents when consent is missing', async () => {
    const limiter = createMockRateLimiter(5)
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ status: 'approved' }), { status: 200 }))
    const fromMock = vi.fn()
    const mockClientFactory = vi.fn().mockReturnValue({
      auth: {
        admin: {
          generateLink: vi.fn().mockResolvedValue({
            data: { user: { id: 'user-1' }, properties: { hashed_token: 'tok-1' } },
            error: null,
          }),
        },
      },
      from: fromMock,
    })
    const env: WorkerEnv = {
      TWILIO_ACCOUNT_SID: 'AC123',
      TWILIO_AUTH_TOKEN: 'tok',
      TWILIO_VERIFY_SERVICE_SID: 'VA123',
      SUPABASE_URL: 'https://proj.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'srv-key',
      RATE_LIMITER: limiter as unknown as WorkerEnv['RATE_LIMITER'],
    }
    const req = new Request('https://api.test/v1/auth/otp/check', {
      method: 'POST',
      body: JSON.stringify({ phone: '+919876543210', code: '123456' }),
    })
    const res = await handleOtpCheck(req, env, mockClientFactory, 'req-c2', fetchMock as unknown as typeof fetch)
    expect(res.status).toBe(200)
    expect(fromMock).not.toHaveBeenCalled()
  })

  it('returns 500 PROFILE_WRITE_FAILED when profiles update errors', async () => {
    const limiter = createMockRateLimiter(5)
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ status: 'approved' }), { status: 200 }))
    const upsertMock = vi.fn().mockResolvedValue({ error: null })
    const profileUpdateMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: { message: 'boom' } }),
    })
    const fromMock = vi.fn((table: string) => {
      if (table === 'phone_consents') return { upsert: upsertMock }
      return { update: profileUpdateMock }
    })
    const mockClientFactory = vi.fn().mockReturnValue({
      auth: {
        admin: {
          generateLink: vi.fn().mockResolvedValue({
            data: { user: { id: 'user-1' }, properties: { hashed_token: 'tok-1' } },
            error: null,
          }),
        },
      },
      from: fromMock,
    })
    const env: WorkerEnv = {
      TWILIO_ACCOUNT_SID: 'AC123',
      TWILIO_AUTH_TOKEN: 'tok',
      TWILIO_VERIFY_SERVICE_SID: 'VA123',
      SUPABASE_URL: 'https://proj.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'srv-key',
      CONSENT_HASH_KEY: 'test-hmac-secret',
      RATE_LIMITER: limiter as unknown as WorkerEnv['RATE_LIMITER'],
    }
    const req = new Request('https://api.test/v1/auth/otp/check', {
      method: 'POST',
      body: JSON.stringify({
        phone: '+919876543210',
        code: '123456',
        consent: { granted: true, textVersion: 'v1' },
      }),
    })
    const res = await handleOtpCheck(req, env, mockClientFactory, 'req-prof-err', fetchMock as unknown as typeof fetch)
    expect(res.status).toBe(500)
    const json = (await res.json()) as { error?: { code?: string } }
    expect(json.error?.code).toBe('PROFILE_WRITE_FAILED')
  })
})
